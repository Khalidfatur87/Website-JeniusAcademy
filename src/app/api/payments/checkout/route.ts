import { locales, siteConfig } from "@/config/site";
import { tr, type L10n } from "@/lib/content";
import { PLAN_COLUMNS, toPlan, type PlanRow } from "@/lib/content-server";
import { createSnap } from "@/lib/midtrans";
import { midtransConfig, UUID_RE } from "@/lib/payments";
import { finalPrice } from "@/lib/plans";
import { routes } from "@/lib/routes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClientForRequest } from "@/lib/supabase/server";

/**
 * Membuat pesanan lalu mengembalikan alamat halaman bayar Midtrans.
 * Browser hanya mengirim ID paket; harga dihitung di sini dari database.
 */
export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_ORDERS_PER_HOUR = 10;
/** Pesanan yang belum dibayar dipakai lagi selama halaman bayarnya masih berlaku (24 jam). */
const REUSE_MS = 20 * 3600_000;

type CheckoutError =
  | "invalid"
  | "notSignedIn"
  | "notConfigured"
  | "alreadyForever"
  | "rateLimited"
  | "generic";
const fail = (error: CheckoutError, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { planId?: unknown; locale?: unknown } | null;
  const planId = body?.planId;
  const locale = locales.find((l) => l === body?.locale);
  if (typeof planId !== "string" || !UUID_RE.test(planId) || !locale) return fail("invalid", 400);

  const config = midtransConfig();
  const admin = createAdminClient();
  if (!config || !admin) return fail("notConfigured", 503);

  const { sb, token } = await createClientForRequest(req);
  const { data: auth } = await sb.auth.getClaims(token);
  const userId = auth?.claims?.sub;
  if (!userId) return fail("notSignedIn", 401);

  // Dibaca sebagai pengguna: RLS hanya mengembalikan paket aktif (super admin melihat semua → difilter).
  const { data: row } = await sb.from("plans").select(PLAN_COLUMNS).eq("id", planId).eq("active", true).maybeSingle();
  if (!row) return fail("invalid", 404);
  const plan = toPlan(row as PlanRow);
  const amount = finalPrice(plan);
  if (amount <= 0) return fail("invalid", 400);

  const now = Date.now();
  const [levelRes, subRes, recentRes] = await Promise.all([
    admin.from("levels").select("name").eq("id", plan.levelId).maybeSingle(),
    admin.from("subscriptions").select("expires_at").eq("user_id", userId).eq("level_id", plan.levelId).maybeSingle(),
    admin
      .from("orders")
      .select("plan_id, months, amount, status, sandbox, redirect_url, created_at")
      .eq("user_id", userId)
      .gte("created_at", new Date(now - REUSE_MS).toISOString())
      .order("created_at", { ascending: false }),
  ]);
  if (levelRes.error || subRes.error || recentRes.error || !levelRes.data) return fail("generic", 500);
  if (subRes.data && subRes.data.expires_at === null) return fail("alreadyForever", 409);

  const open = recentRes.data.find(
    (o) =>
      o.status === "pending" &&
      o.redirect_url &&
      o.plan_id === plan.id &&
      o.months === plan.months &&
      o.amount === amount &&
      o.sandbox === config.sandbox,
  );
  if (open) return Response.json({ url: open.redirect_url });

  const lastHour = recentRes.data.filter((o) => new Date(o.created_at).getTime() > now - 3600_000);
  if (lastHour.length >= MAX_ORDERS_PER_HOUR) return fail("rateLimited", 429);

  const { data: order, error } = await admin
    .from("orders")
    .insert({
      user_id: userId,
      level_id: plan.levelId,
      plan_id: plan.id,
      months: plan.months,
      amount,
      sandbox: config.sandbox,
    })
    .select("id")
    .single();
  if (error) {
    console.error("checkout:", error.message);
    return fail("generic", 500);
  }

  const { origin, hostname } = new URL(req.url);
  const email = typeof auth.claims.email === "string" ? auth.claims.email : "";
  try {
    const url = await createSnap(config, {
      id: order.id,
      amount,
      itemId: plan.id,
      itemName: `${siteConfig.name} ${tr(levelRes.data.name as L10n, locale)} ${tr(plan.name, locale)}`,
      customer: { name: email.split("@")[0], email },
      finishUrl: `${origin}/${locale}${routes.checkoutStatus(order.id)}`,
      // Midtrans tidak bisa menjangkau localhost; di sana status dicek dari halaman hasil.
      notificationUrl: hostname === "localhost" ? null : `${origin}/api/payments/notification`,
    });
    const { error: saveError } = await admin.from("orders").update({ redirect_url: url }).eq("id", order.id);
    if (saveError) console.error("checkout:", saveError.message);
    return Response.json({ url });
  } catch (e) {
    console.error("checkout:", (e as Error).message);
    await admin.from("orders").update({ status: "failed" }).eq("id", order.id);
    return fail("generic", 502);
  }
}
