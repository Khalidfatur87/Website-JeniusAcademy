import { describe, expect, it, vi } from "vitest";
import { createAsyncCache } from "./async-cache";

const flush = () => new Promise((r) => setTimeout(r, 0));

describe("createAsyncCache", () => {
  it("memakai hasil yang tersimpan selama masih berlaku", async () => {
    let t = 0;
    const cache = createAsyncCache<string>({ ttlMs: 1000, now: () => t });
    const load = vi.fn(async () => "isi");

    expect(await cache.get("a", load)).toBe("isi");
    t = 999;
    expect(await cache.get("a", load)).toBe("isi");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("mengambil ulang setelah kedaluwarsa", async () => {
    let t = 0;
    const cache = createAsyncCache<number>({ ttlMs: 1000, now: () => t });
    let n = 0;
    const load = vi.fn(async () => ++n);

    await cache.get("a", load);
    t = 1000;
    expect(cache.peek("a")).toBeUndefined();
    expect(await cache.get("a", load)).toBe(2);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("menggabungkan permintaan yang sedang berjalan", async () => {
    const cache = createAsyncCache<string>({ ttlMs: 1000 });
    const load = vi.fn(async () => "x");
    await Promise.all([cache.get("a", load), cache.get("a", load)]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("tidak menyimpan galat", async () => {
    const cache = createAsyncCache<string>({ ttlMs: 1000 });
    await expect(cache.get("a", () => Promise.reject(new Error("gagal")))).rejects.toThrow();
    await flush();
    expect(await cache.get("a", async () => "ok")).toBe("ok");
  });

  it("tidak menyimpan hasil yang ditolak `keep`", async () => {
    const cache = createAsyncCache<{ access: boolean }>({ ttlMs: 1000, keep: (v) => v.access });
    const load = vi.fn(async () => ({ access: false }));
    await cache.get("a", load);
    await flush();
    await cache.get("a", load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("peek hanya mengembalikan nilai yang sudah selesai dimuat", async () => {
    const cache = createAsyncCache<string>({ ttlMs: 1000 });
    const p = cache.get("a", async () => "isi");
    expect(cache.peek("a")).toBeUndefined();
    await p;
    await flush();
    expect(cache.peek("a")).toBe("isi");
  });

  it("clear membuang semua isi", async () => {
    const cache = createAsyncCache<string>({ ttlMs: 1000 });
    await cache.get("a", async () => "isi");
    await flush();
    cache.clear();
    expect(cache.peek("a")).toBeUndefined();
  });
});
