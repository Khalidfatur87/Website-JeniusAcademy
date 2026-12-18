import type { L10n } from "./content";

/**
 * PAKET LANGGANAN per jenjang (tabel `plans`, dikelola super admin).
 * Semua perhitungan harga ada di sini sebagai fungsi murni (tanpa I/O).
 */
export type DiscountType = "none" | "percent" | "amount";

export type Plan = {
  id: string;
  levelId: string;
  name: L10n;
  /** Durasi akses dalam bulan. */
  months: number;
  /** Harga normal untuk seluruh durasi (Rupiah). */
  price: number;
  discountType: DiscountType;
  /** Persen (1–100) atau nominal Rupiah, sesuai discountType. */
  discountValue: number;
  /** Periode promo (ISO); null = tanpa batas di sisi itu. */
  discountStartsAt: string | null;
  discountEndsAt: string | null;
  featured: boolean;
  active: boolean;
  position: number;
};

export type DiscountStatus = "none" | "active" | "scheduled" | "ended";

/** Status diskon pada waktu `now`. */
export function discountStatus(p: Plan, now: Date = new Date()): DiscountStatus {
  if (p.discountType === "none" || p.discountValue <= 0) return "none";
  const t = now.getTime();
  if (p.discountStartsAt && t < new Date(p.discountStartsAt).getTime()) return "scheduled";
  if (p.discountEndsAt && t >= new Date(p.discountEndsAt).getTime()) return "ended";
  return "active";
}

export const isDiscountActive = (p: Plan, now: Date = new Date()) =>
  discountStatus(p, now) === "active";

/** Harga yang dibayar untuk seluruh durasi (Rupiah, dibulatkan). */
export function finalPrice(p: Plan, now: Date = new Date()): number {
  if (!isDiscountActive(p, now)) return p.price;
  if (p.discountType === "percent") {
    return Math.max(0, Math.round((p.price * (100 - Math.min(p.discountValue, 100))) / 100));
  }
  return Math.max(0, p.price - p.discountValue);
}

/** Persentase hemat untuk label "Hemat X%" (null bila tidak ada diskon aktif). */
export function savingPercent(p: Plan, now: Date = new Date()): number | null {
  if (!isDiscountActive(p, now) || p.price <= 0) return null;
  const pct = Math.round(((p.price - finalPrice(p, now)) / p.price) * 100);
  return pct > 0 ? pct : null;
}

/** Harga rata-rata per bulan setelah diskon (Rupiah, dibulatkan). */
export const monthlyPrice = (p: Plan, now: Date = new Date()) =>
  Math.round(finalPrice(p, now) / Math.max(1, p.months));

/** Paket aktif milik satu jenjang, urut posisi lalu durasi. */
export function plansForLevel(plans: Plan[], levelId: string): Plan[] {
  return plans
    .filter((p) => p.active && p.levelId === levelId)
    .sort((a, b) => a.position - b.position || a.months - b.months);
}

/** Harga per bulan termurah di antara paket (null bila tidak ada paket). */
export function cheapestMonthly(plans: Plan[], now: Date = new Date()): number | null {
  if (!plans.length) return null;
  return Math.min(...plans.map((p) => monthlyPrice(p, now)));
}

/**
 * Harga "mulai dari" per bulan untuk satu jenjang: paket aktif termurah,
 * atau harga jenjang (levels.price) bila jenjang belum punya paket.
 */
export function levelFromPrice(
  level: { id: string; price: number },
  plans: Plan[],
  now: Date = new Date(),
): number {
  return cheapestMonthly(plansForLevel(plans, level.id), now) ?? level.price;
}
