import { midtransConfig, syncOrder, UUID_RE, type OrderRow } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Notifikasi (webhook) dari Midtrans. Isinya hanya dipakai sebagai "ada kabar untuk
 * pesanan X": status sebenarnya ditanyakan ke Midtrans oleh syncOrder, jadi
 * notifikasi palsu tidak bisa membuka akses.
 * Jawaban 200 = selesai; 503 = Midtrans mengirim ulang nanti.
 */
export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { order_id?: unknown } | null;
  const id = body?.order_id;
  // Termasuk notifikasi percobaan dari dashboard Midtrans: bukan pesanan kita.
  if (typeof id !== "string" || !UUID_RE.test(id)) return Response.json({ ignored: true });

  const config = midtransConfig();
  const admin = createAdminClient();
  if (!config || !admin) return Response.json({ error: "notConfigured" }, { status: 503 });

  try {
    const { data, error } = await admin
      .from("orders")
      .select("id, amount, status, sandbox")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return Response.json({ ignored: true });
    await syncOrder(admin, config, data as OrderRow);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("payment notification:", (e as Error).message);
    return Response.json({ error: "generic" }, { status: 503 });
  }
}
