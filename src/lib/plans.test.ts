import { describe, expect, it } from "vitest";
import {
  cheapestMonthly,
  discountStatus,
  finalPrice,
  levelFromPrice,
  monthlyPrice,
  plansForLevel,
  savingPercent,
  type Plan,
} from "./plans";

const plan = (patch: Partial<Plan> = {}): Plan => ({
  id: "p",
  levelId: "sma",
  name: { id: "Bulanan", en: "Monthly" },
  months: 1,
  price: 500000,
  discountType: "none",
  discountValue: 0,
  discountStartsAt: null,
  discountEndsAt: null,
  featured: false,
  active: true,
  position: 0,
  ...patch,
});

const NOW = new Date("2026-12-14T12:00:00Z");

describe("discountStatus", () => {
  it("tanpa diskon", () => {
    expect(discountStatus(plan(), NOW)).toBe("none");
    expect(discountStatus(plan({ discountType: "percent", discountValue: 0 }), NOW)).toBe("none");
  });

  it("aktif tanpa periode, atau di dalam periode", () => {
    expect(discountStatus(plan({ discountType: "percent", discountValue: 10 }), NOW)).toBe("active");
    expect(
      discountStatus(
        plan({
          discountType: "percent",
          discountValue: 10,
          discountStartsAt: "2026-12-01T00:00:00Z",
          discountEndsAt: "2026-12-31T00:00:00Z",
        }),
        NOW,
      ),
    ).toBe("active");
  });

  it("terjadwal (belum mulai) dan berakhir (batas akhir eksklusif)", () => {
    const p = { discountType: "amount" as const, discountValue: 1000 };
    expect(discountStatus(plan({ ...p, discountStartsAt: "2026-12-20T00:00:00Z" }), NOW)).toBe("scheduled");
    expect(discountStatus(plan({ ...p, discountEndsAt: "2026-12-14T12:00:00Z" }), NOW)).toBe("ended");
  });
});

describe("finalPrice & savingPercent", () => {
  it("tanpa diskon = harga normal", () => {
    expect(finalPrice(plan(), NOW)).toBe(500000);
    expect(savingPercent(plan(), NOW)).toBeNull();
  });

  it("diskon persen dibulatkan ke Rupiah", () => {
    const p = plan({ price: 499000, discountType: "percent", discountValue: 15 });
    expect(finalPrice(p, NOW)).toBe(424150);
    expect(savingPercent(p, NOW)).toBe(15);
  });

  it("diskon nominal, tidak pernah negatif", () => {
    expect(finalPrice(plan({ discountType: "amount", discountValue: 250000 }), NOW)).toBe(250000);
    expect(finalPrice(plan({ discountType: "amount", discountValue: 900000 }), NOW)).toBe(0);
    expect(savingPercent(plan({ price: 499000, discountType: "amount", discountValue: 250000 }), NOW)).toBe(50);
  });

  it("diskon terjadwal / berakhir tidak memotong harga", () => {
    const base = { discountType: "percent" as const, discountValue: 50 };
    expect(finalPrice(plan({ ...base, discountStartsAt: "2027-01-01T00:00:00Z" }), NOW)).toBe(500000);
    expect(finalPrice(plan({ ...base, discountEndsAt: "2026-12-01T00:00:00Z" }), NOW)).toBe(500000);
  });

  it("persen 100 = gratis", () => {
    expect(finalPrice(plan({ discountType: "percent", discountValue: 100 }), NOW)).toBe(0);
  });
});

describe("monthlyPrice, plansForLevel, cheapestMonthly", () => {
  const monthly = plan({ id: "a", months: 1, price: 300000, position: 0 });
  const yearly = plan({ id: "b", months: 12, price: 3000000, discountType: "percent", discountValue: 20, position: 1 });
  const other = plan({ id: "c", levelId: "utbk", months: 1, price: 100000 });
  const hidden = plan({ id: "d", active: false, price: 1000 });

  it("per bulan = harga akhir / durasi", () => {
    expect(monthlyPrice(yearly, NOW)).toBe(200000);
  });

  it("hanya paket aktif milik jenjang, urut posisi lalu durasi", () => {
    const list = plansForLevel([yearly, other, hidden, monthly], "sma");
    expect(list.map((p) => p.id)).toEqual(["a", "b"]);
  });

  it("termurah per bulan", () => {
    expect(cheapestMonthly([monthly, yearly], NOW)).toBe(200000);
    expect(cheapestMonthly([], NOW)).toBeNull();
  });
});

describe("levelFromPrice", () => {
  const level = { id: "sma", price: 450000 };

  it("paket aktif termurah per bulan milik jenjang itu", () => {
    const yearly = plan({ months: 12, price: 3600000 });
    const otherLevel = plan({ levelId: "utbk", price: 1000 });
    expect(levelFromPrice(level, [plan(), yearly, otherLevel], NOW)).toBe(300000);
  });

  it("tanpa paket (atau paket nonaktif): harga jenjang", () => {
    expect(levelFromPrice(level, [], NOW)).toBe(450000);
    expect(levelFromPrice(level, [plan({ active: false, price: 1000 })], NOW)).toBe(450000);
  });
});
