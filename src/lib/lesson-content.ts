"use client";

import { createAsyncCache } from "./async-cache";
import { getClient } from "./auth";
import type { L10n, LessonContent } from "./content";
import { isSupabaseConfigured } from "./supabase/client";

/**
 * Isi pelajaran (video, catatan, materi) lewat RPC `lesson_content`.
 * Database yang memutuskan: tanpa hak akses, hanya `{ access: false }` yang dikirim.
 */
export async function fetchLessonContent(slug: string, lessonId: string): Promise<LessonContent | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await getClient().rpc("lesson_content", { p_slug: slug, p_lesson: lessonId });
  if (error) throw error;
  if (!data) return null;
  const d = data as {
    access: boolean;
    youtube_id?: string;
    notes?: L10n;
    materials?: { id: string; title: string; path: string; size: number }[];
  };
  if (!d.access) return { access: false };
  return {
    access: true,
    youtubeId: d.youtube_id ?? "",
    notes: d.notes ?? ({} as L10n),
    materials: d.materials ?? [],
  };
}

/**
 * Cache isi pelajaran di memori (5 menit, sama dengan `revalidate` halaman kelas),
 * supaya bolak-balik antar pelajaran tidak memuat ulang dari database.
 * - Hanya hasil yang punya akses yang disimpan: setelah berlangganan, pelajaran
 *   yang tadinya terkunci langsung diambil ulang.
 * - Satu cache untuk satu pengguna: dibersihkan saat login / logout / ganti akun.
 * - Tautan unduh materi tidak disimpan (dibuat saat diklik lewat `materialUrl`).
 */
const lessonCache = createAsyncCache<LessonContent | null>({
  ttlMs: 5 * 60 * 1000,
  keep: (c) => c?.access === true,
});
let cacheOwner: string | null | undefined;

function claimCache(userId: string | null) {
  if (cacheOwner !== userId) {
    lessonCache.clear();
    cacheOwner = userId;
  }
}

const lessonKey = (slug: string, lessonId: string) => `${slug}/${lessonId}`;

/** Isi pelajaran, dari cache bila masih berlaku. */
export function loadLessonContent(slug: string, lessonId: string, userId: string | null) {
  claimCache(userId);
  return lessonCache.get(lessonKey(slug, lessonId), () => fetchLessonContent(slug, lessonId));
}

/** Isi pelajaran yang sudah ada di cache (untuk tampil langsung tanpa skeleton). */
export function peekLessonContent(slug: string, lessonId: string, userId: string | null) {
  return cacheOwner === userId ? lessonCache.peek(lessonKey(slug, lessonId)) : undefined;
}

/** Tautan unduh sementara (1 jam) untuk file materi di bucket privat. */
export async function materialUrl(path: string): Promise<string | null> {
  const name = path.split("/").pop() ?? "materi";
  const { data, error } = await getClient()
    .storage.from("materials")
    .createSignedUrl(path, 3600, { download: name });
  return error ? null : data.signedUrl;
}
