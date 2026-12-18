/**
 * Cache kecil di memori untuk hasil async (murni, tanpa React/Supabase):
 * - permintaan yang sama selagi berjalan hanya dikirim sekali (dedup),
 * - hasil berlaku selama `ttlMs`,
 * - hasil yang ditolak `keep` dan galat tidak disimpan (permintaan berikutnya mengambil ulang).
 */
export function createAsyncCache<T>({
  ttlMs,
  keep = () => true,
  now = Date.now,
}: {
  ttlMs: number;
  keep?: (value: T) => boolean;
  now?: () => number;
}) {
  type Entry = { at: number; promise: Promise<T>; settled?: { value: T } };
  const entries = new Map<string, Entry>();
  const fresh = (e: Entry) => now() - e.at < ttlMs;

  function get(key: string, load: () => Promise<T>): Promise<T> {
    const hit = entries.get(key);
    if (hit && fresh(hit)) return hit.promise;

    const entry: Entry = { at: now(), promise: load() };
    entries.set(key, entry);
    entry.promise.then(
      (value) => {
        if (entries.get(key) !== entry) return; // sudah diganti / dibersihkan
        if (keep(value)) entry.settled = { value };
        else entries.delete(key);
      },
      () => {
        if (entries.get(key) === entry) entries.delete(key);
      },
    );
    return entry.promise;
  }

  /** Nilai yang sudah selesai dimuat dan masih berlaku, tanpa memicu permintaan. */
  function peek(key: string): T | undefined {
    const e = entries.get(key);
    return e && fresh(e) ? e.settled?.value : undefined;
  }

  return { get, peek, clear: () => entries.clear() };
}
