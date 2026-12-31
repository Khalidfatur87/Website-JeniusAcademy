import { midtransConfig, syncOrder, UUID_RE, type OrderRow } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClientForRequest } from "@/lib/supabase/server";

/**
 * Status pesanan milik pengguna yang login (halaman hasil pembayaran).
 * Selama belum lunas, status dicek ke Midtrans, jadi akses tetap terbuka walau
 * notifikasi Midtrans terlambat atau tidak sampai.
 */
export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { orderId?: unknown } | null;
  const id = body?.orderId;
  if (typeof id !== "string" || !UUID_RE.test(id)) return Response.json({ error: "invalid" }, { status: 400 });

  const { sb, token } = await createClientForRequest(req);
  const { data: auth } = await sb.auth.getClaims(token);
  const userId = auth?.claims?.sub;
  if (!userId) return Response.json({ error: "notSignedIn" }, { status: 401 });

  // Filter user_id: super admin pun hanya memeriksa pesanannya sendiri di sini.
  const { data } = await sb
    .from("orders")
    .select("id, amount, status, sandbox, level_id, redirect_url")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return Response.json({ error: "notFound" }, { status: 404 });

  const order = data as OrderRow & { level_id: string | null; redirect_url: string | null };
  let status = order.status;
  const config = midtransConfig();
  const admin = createAdminClient();
  if (status !== "paid" && config && admin) {
    try {
      status = await syncOrder(admin, config, order);
    } catch (e) {
      console.error("payment status:", (e as Error).message);
    }
  }
  return Response.json({
    status,
    levelId: order.level_id,
    payUrl: status === "pending" ? order.redirect_url : null,
  });
}
