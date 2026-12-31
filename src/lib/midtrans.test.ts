import { describe, expect, it } from "vitest";
import { createSnap, fetchStatus, paymentStatus, type MidtransStatus } from "./midtrans";
import { syncOrder, type OrderRow } from "./payments";

const config = { serverKey: "kunci-tes", sandbox: true };
const order: OrderRow = { id: "o-1", amount: 99_000, status: "pending", sandbox: true };
const paid: MidtransStatus = {
  order_id: "o-1",
  gross_amount: "99000.00",
  currency: "IDR",
  transaction_status: "settlement",
  fraud_status: "accept",
  payment_type: "qris",
};
const reply = (json: unknown, status = 200, calls: { url: string; init?: RequestInit }[] = []) =>
  (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Response.json(json, { status });
  }) as typeof fetch;

describe("createSnap", () => {
  const input = {
    id: "o-1",
    amount: 99_000,
    itemId: "p-1",
    itemName: "x".repeat(80),
    customer: { name: "Budi", email: "budi@example.com" },
    finishUrl: "https://situs.test/id/checkout/status/o-1",
    notificationUrl: "https://situs.test/api/payments/notification",
  };

  it("memanggil sandbox dengan Basic auth, jumlah dari server, dan alamat notifikasi", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const url = await createSnap(config, input, reply({ redirect_url: "https://bayar" }, 201, calls));
    expect(url).toBe("https://bayar");
    expect(calls[0].url).toBe("https://app.sandbox.midtrans.com/snap/v1/transactions");
    const h = calls[0].init?.headers as Record<string, string>;
    expect(h.authorization).toBe(`Basic ${Buffer.from("kunci-tes:").toString("base64")}`);
    expect(h["X-Override-Notification"]).toBe(input.notificationUrl);
    const body = JSON.parse(String(calls[0].init?.body));
    expect(body.transaction_details).toEqual({ order_id: "o-1", gross_amount: 99_000 });
    expect(body.item_details[0].name).toHaveLength(50);
    expect(body.callbacks.finish).toBe(input.finishUrl);
  });

  it("localhost: tanpa header notifikasi; galat Midtrans dilempar", async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    await createSnap(config, { ...input, notificationUrl: null }, reply({ redirect_url: "u" }, 201, calls));
    expect(calls[0].init?.headers).not.toHaveProperty("X-Override-Notification");
    await expect(createSnap(config, input, reply({ error_messages: ["x"] }, 401))).rejects.toThrow("401");
  });
});

describe("fetchStatus", () => {
  it("belum ada transaksi → null, baik HTTP 404 maupun status_code 404", async () => {
    expect(await fetchStatus(config, "o-1", reply({ status_code: "404" }, 404))).toBeNull();
    expect(await fetchStatus(config, "o-1", reply({ status_code: "404" }, 200))).toBeNull();
  });
  it("galat lain dilempar supaya dicoba ulang", async () => {
    await expect(fetchStatus(config, "o-1", reply({ status_code: "401" }, 401))).rejects.toThrow("401");
    await expect(fetchStatus(config, "o-1", reply(null, 500))).rejects.toThrow("500");
  });
});

describe("paymentStatus", () => {
  const of = (s: Partial<MidtransStatus>) => paymentStatus({ ...paid, ...s }, order);
  it("lunas hanya jika pesanan, jumlah, dan mata uangnya cocok", () => {
    expect(of({})).toBe("paid");
    expect(of({ transaction_status: "capture" })).toBe("paid");
    expect(of({ gross_amount: "1.00" })).toBe("pending");
    expect(of({ currency: "USD" })).toBe("pending");
    expect(of({ order_id: "lain" })).toBe("pending");
  });
  it("kartu yang masih diperiksa belum lunas", () => {
    expect(of({ transaction_status: "capture", fraud_status: "challenge" })).toBe("pending");
  });
  it("status lain", () => {
    expect(of({ transaction_status: "pending" })).toBe("pending");
    expect(of({ transaction_status: "expire" })).toBe("expired");
    expect(of({ transaction_status: "deny" })).toBe("failed");
    expect(of({ transaction_status: "refund" })).toBe("refunded");
  });
});

describe("syncOrder", () => {
  /** Admin palsu: mencatat perubahan yang diminta. */
  function fakeAdmin() {
    const log: unknown[] = [];
    const chain = { eq: () => chain, then: (ok: (v: unknown) => void) => ok({ error: null }) };
    const sb = {
      rpc: async (name: string, args: unknown) => (log.push([name, args]), { error: null }),
      from: () => ({ update: (v: unknown) => (log.push(["update", v]), chain) }),
    };
    return { log, sb: sb as unknown as Parameters<typeof syncOrder>[0] };
  }

  it("lunas → settle_order dengan metode bayar", async () => {
    const { sb, log } = fakeAdmin();
    expect(await syncOrder(sb, config, order, reply(paid))).toBe("paid");
    expect(log).toEqual([["settle_order", { p_order: "o-1", p_payment_type: "qris" }]]);
  });

  it("jumlah tidak cocok atau belum dibayar → tidak ada perubahan", async () => {
    const { sb, log } = fakeAdmin();
    expect(await syncOrder(sb, config, order, reply({ ...paid, gross_amount: "1000.00" }))).toBe("pending");
    expect(await syncOrder(sb, config, order, reply({ status_code: "404" }, 404))).toBe("pending");
    expect(log).toEqual([]);
  });

  it("pesanan sandbox tidak pernah dicek memakai mode asli", async () => {
    const { sb, log } = fakeAdmin();
    const calls: { url: string }[] = [];
    const live = { ...config, sandbox: false };
    expect(await syncOrder(sb, live, order, reply(paid, 200, calls))).toBe("pending");
    expect(calls).toEqual([]);
    expect(log).toEqual([]);
  });

  it("yang sudah lunas: dibatalkan bank → dikembalikan; kedaluwarsa diabaikan", async () => {
    const done: OrderRow = { ...order, status: "paid" };
    const a = fakeAdmin();
    expect(await syncOrder(a.sb, config, done, reply({ ...paid, transaction_status: "cancel" }))).toBe("refunded");
    expect(a.log).toEqual([["update", { status: "refunded" }]]);
    const b = fakeAdmin();
    expect(await syncOrder(b.sb, config, done, reply({ ...paid, transaction_status: "expire" }))).toBe("paid");
    expect(b.log).toEqual([]);
  });

  it("kedaluwarsa lalu ternyata dibayar → tetap dilunasi", async () => {
    const { sb, log } = fakeAdmin();
    expect(await syncOrder(sb, config, { ...order, status: "expired" }, reply(paid))).toBe("paid");
    expect(log).toHaveLength(1);
  });
});
