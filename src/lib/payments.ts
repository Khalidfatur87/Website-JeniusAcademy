import { siteConfig } from "@/config/site";
import { fetchStatus, paymentStatus, type MidtransConfig, type PaymentStatus } from "@/lib/midtrans";
import type { createAdminClient } from "@/lib/supabase/admin";

/** Alur pesanan di server (dipakai route di src/app/api/payments/*). */
type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pengaturan Midtrans, atau null jika pembayaran dimatikan / kunci belum diisi. */
export function midtransConfig(): MidtransConfig | null {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  const { mode } = siteConfig.payments;
  if (!serverKey || mode === "off") return null;
  return { serverKey, sandbox: mode === "sandbox" };
}

export type OrderRow = { id: string; amount: number; status: PaymentStatus; sandbox: boolean };

/**
 * Mencocokkan pesanan dengan Midtrans lalu menyimpan hasilnya.
 * Aman dipanggil berulang. Mengembalikan status terbaru.
 */
export async function syncOrder(
  sb: Admin,
  config: MidtransConfig,
  order: OrderRow,
  fetcher: typeof fetch = fetch,
): Promise<PaymentStatus> {
  // Status akhir, atau pesanan dari lingkungan lain (sandbox vs asli): tidak ada yang dicek.
  if (order.status === "refunded" || order.sandbox !== config.sandbox) return order.status;

  const remote = await fetchStatus(config, order.id, fetcher);
  if (!remote) return order.status;
  let next = paymentStatus(remote, order);
  // Sudah lunas lalu ditolak / dibatalkan bank = uang kembali ke siswa.
  if (order.status === "paid" && next === "failed") next = "refunded";
  if (next === "pending" || next === order.status) return order.status;

  if (next === "paid") {
    const { error } = await sb.rpc("settle_order", {
      p_order: order.id,
      p_payment_type: remote.payment_type ?? "",
    });
    if (error) throw new Error(`settle_order: ${error.message}`);
    return "paid";
  }
  // Lunas hanya boleh berubah menjadi dikembalikan, tidak menjadi kedaluwarsa.
  if (order.status === "paid" && next !== "refunded") return "paid";
  // `eq(status)`: jangan menimpa pesanan yang baru saja dilunasi proses lain.
  const { error } = await sb.from("orders").update({ status: next }).eq("id", order.id).eq("status", order.status);
  if (error) throw new Error(`orders: ${error.message}`);
  return next;
}
