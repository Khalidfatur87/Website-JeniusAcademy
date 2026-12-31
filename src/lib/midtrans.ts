/**
 * MIDTRANS (Snap, halaman bayar milik Midtrans) — HANYA server.
 * Env: MIDTRANS_SERVER_KEY (rahasia: jangan diberi awalan NEXT_PUBLIC_).
 * Izin kunci yang dibutuhkan: Snap Checkout = Write, Core API = Read.
 *
 * Status bayar tidak pernah dipercaya dari browser maupun isi notifikasi: server
 * selalu menanyakannya langsung ke Midtrans (fetchStatus).
 */

export type MidtransConfig = { serverKey: string; sandbox: boolean };

/** "pending" = belum ada keputusan; pesanan tidak diubah. */
export type PaymentStatus = "pending" | "paid" | "expired" | "failed" | "refunded";

const snapUrl = (c: MidtransConfig) =>
  `https://app.${c.sandbox ? "sandbox." : ""}midtrans.com/snap/v1/transactions`;
const apiUrl = (c: MidtransConfig) => `https://api.${c.sandbox ? "sandbox." : ""}midtrans.com/v2`;

const headers = (c: MidtransConfig) => ({
  accept: "application/json",
  "content-type": "application/json",
  authorization: `Basic ${Buffer.from(`${c.serverKey}:`).toString("base64")}`,
});

export type SnapOrder = {
  id: string;
  amount: number;
  itemId: string;
  itemName: string;
  customer: { name: string; email: string };
  finishUrl: string;
  /** Alamat notifikasi; null = pakai pengaturan di dashboard Midtrans (mis. di localhost). */
  notificationUrl: string | null;
};

/** Membuat transaksi Snap → alamat halaman bayar. */
export async function createSnap(
  c: MidtransConfig,
  o: SnapOrder,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  const res = await fetcher(snapUrl(c), {
    method: "POST",
    headers: {
      ...headers(c),
      ...(o.notificationUrl ? { "X-Override-Notification": o.notificationUrl } : {}),
    },
    body: JSON.stringify({
      transaction_details: { order_id: o.id, gross_amount: o.amount },
      // Midtrans membatasi nama item 50 karakter.
      item_details: [{ id: o.itemId, name: o.itemName.slice(0, 50), price: o.amount, quantity: 1 }],
      customer_details: { first_name: o.customer.name.slice(0, 50), email: o.customer.email },
      credit_card: { secure: true },
      callbacks: { finish: o.finishUrl },
      expiry: { unit: "hour", duration: 24 },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { redirect_url?: string } | null;
  if (!res.ok || !body?.redirect_url) throw new Error(`midtrans snap ${res.status}`);
  return body.redirect_url;
}

export type MidtransStatus = {
  status_code?: string;
  order_id?: string;
  gross_amount?: string;
  currency?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
};

/** Status transaksi; null = belum ada (siswa belum memilih metode bayar). */
export async function fetchStatus(
  c: MidtransConfig,
  orderId: string,
  fetcher: typeof fetch = fetch,
): Promise<MidtransStatus | null> {
  const res = await fetcher(`${apiUrl(c)}/${encodeURIComponent(orderId)}/status`, {
    headers: headers(c),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as MidtransStatus | null;
  // "Tidak ditemukan" bisa berupa HTTP 404 atau HTTP 200 dengan status_code "404".
  if (res.status === 404 || body?.status_code === "404") return null;
  if (!res.ok || !body?.transaction_status) throw new Error(`midtrans status ${res.status}`);
  return body;
}

/** Menerjemahkan status Midtrans, setelah memastikan ID, jumlah, dan mata uangnya cocok. */
export function paymentStatus(s: MidtransStatus, order: { id: string; amount: number }): PaymentStatus {
  if (s.order_id !== order.id) return "pending";
  switch (s.transaction_status) {
    case "capture":
    case "settlement":
      if (Number(s.gross_amount) !== order.amount || (s.currency ?? "IDR") !== "IDR") return "pending";
      // Kartu yang masih diperiksa sistem anti-penipuan belum dianggap lunas.
      return !s.fraud_status || s.fraud_status === "accept" ? "paid" : "pending";
    case "expire":
      return "expired";
    case "deny":
    case "cancel":
    case "failure":
      return "failed";
    case "refund":
    case "chargeback":
      return "refunded";
    default:
      return "pending";
  }
}
