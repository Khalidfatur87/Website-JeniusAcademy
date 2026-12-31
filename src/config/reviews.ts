/**
 * ULASAN AWAL / SEED REVIEWS
 * ------------------------------------------------------------------
 * Isi hanya dengan testimoni asli (dengan izin penulisnya). Selama kosong,
 * bagian testimoni di beranda disembunyikan.
 * Ulasan yang dikirim lewat formulir tersimpan di tabel `reviews`
 * dan tampil setelah disetujui super admin (CMS → Ulasan).
 */
import type { L10n } from "@/lib/content";

export type Review = {
  id: string;
  name: string;
  /** Id jenjang (tabel levels). */
  levelId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  date: string; // ISO
  text: L10n;
};

export const seedReviews: Review[] = [];
