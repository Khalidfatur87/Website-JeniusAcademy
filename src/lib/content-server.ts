import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { Course, L10n, Lesson, Level, QuizQuestion } from "./content";
import type { DiscountType, Plan } from "./plans";
import type { TryoutInfo } from "./tryout";

/**
 * Membaca konten publik dari Supabase (hanya di server).
 * Memakai client tanpa sesi login supaya halaman tetap bisa dibangun statis
 * dan di-cache (ISR); RLS hanya mengembalikan kelas yang sudah terbit.
 * Tanpa kunci Supabase (mis. build di CI), semua fungsi mengembalikan data kosong.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const publicClient = () =>
  url && key
    ? createSupabaseClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

// ---- baris database → tipe aplikasi ---------------------------------------

export type LevelRow = {
  id: string;
  name: L10n;
  tagline: L10n;
  price: number;
  original_price: number | null;
  featured: boolean;
  subjects: L10n[];
  color: string;
  position: number;
};

/** Kolom pelajaran yang publik (video & catatan hanya lewat RPC lesson_content). */
export type LessonRow = {
  id: string;
  title: L10n;
  minutes: number;
  free_preview: boolean;
  position: number;
};

/** Kolom soal yang publik (kunci jawaban & pembahasan tidak bisa dibaca langsung). */
export type QuestionRow = {
  id: string;
  prompt: L10n;
  options: L10n[];
  position: number;
};

export const LEVEL_COLUMNS =
  "id, name, tagline, price, original_price, featured, subjects, color, position";

export const toLevel = (r: LevelRow): Level => ({
  id: r.id,
  name: r.name,
  tagline: r.tagline,
  price: r.price,
  originalPrice: r.original_price ?? undefined,
  featured: r.featured,
  subjects: r.subjects ?? [],
  color: r.color,
});

export const toLesson = (r: LessonRow): Lesson => ({
  id: r.id,
  title: r.title,
  minutes: r.minutes,
  freePreview: r.free_preview,
});

export const toQuestion = (r: QuestionRow): QuizQuestion => ({
  id: r.id,
  prompt: r.prompt,
  options: r.options,
});

/** Sertifikat untuk halaman verifikasi publik (null jika kode tidak ditemukan). */
export type Certificate = {
  code: string;
  recipientName: string;
  courseSlug: string;
  courseTitle: L10n;
  score: number | null;
  total: number | null;
  issuedAt: string;
};

export const getCertificate = cache(async (code: string): Promise<Certificate | null> => {
  const sb = publicClient();
  if (!sb || !/^[A-Za-z0-9]{6,32}$/.test(code)) return null;
  const { data, error } = await sb.rpc("get_certificate", { p_code: code });
  if (error) throw new Error(`certificate: ${error.message}`);
  const r = (data as {
    code: string;
    recipient_name: string;
    course_slug: string;
    course_title: L10n;
    score: number | null;
    total: number | null;
    issued_at: string;
  }[])[0];
  return r
    ? {
        code: r.code,
        recipientName: r.recipient_name,
        courseSlug: r.course_slug,
        courseTitle: r.course_title,
        score: r.score,
        total: r.total,
        issuedAt: r.issued_at,
      }
    : null;
});

export const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

/** Jenjang pengganti bila jenjang kelas tidak ditemukan (seharusnya tidak terjadi: ada FK). */
const fallbackLevel = (id: string): Level => ({
  id,
  name: { id, en: id },
  tagline: { id: "", en: "" },
  price: 0,
  subjects: [],
  color: "#2B93A8",
});

type CourseRow = {
  slug: string;
  level_id: string;
  title: L10n;
  summary: L10n;
  teacher_name: string;
  teacher_id: string | null;
  lessons: LessonRow[];
  quiz_questions: { id: string }[];
};

const COURSE_COLUMNS =
  "slug, level_id, title, summary, teacher_name, teacher_id, lessons(id, title, minutes, free_preview, position), quiz_questions(id)";
// Catatan: agregat `(count)` tidak bisa dipakai karena lessons / quiz_questions
// hanya memberi izin baca per kolom (kolom rahasia disembunyikan), jadi id dihitung di sini.

// ---- kueri ----------------------------------------------------------------

export const getLevels = cache(async (): Promise<Level[]> => {
  const sb = publicClient();
  if (!sb) return [];
  const { data, error } = await sb.from("levels").select(LEVEL_COLUMNS).order("position");
  if (error) throw new Error(`levels: ${error.message}`);
  return (data as LevelRow[]).map(toLevel);
});

export type PlanRow = {
  id: string;
  level_id: string;
  name: L10n;
  months: number;
  price: number;
  discount_type: DiscountType;
  discount_value: number;
  discount_starts_at: string | null;
  discount_ends_at: string | null;
  featured: boolean;
  active: boolean;
  position: number;
};

export const PLAN_COLUMNS =
  "id, level_id, name, months, price, discount_type, discount_value, discount_starts_at, discount_ends_at, featured, active, position";

export const toPlan = (r: PlanRow): Plan => ({
  id: r.id,
  levelId: r.level_id,
  name: r.name,
  months: r.months,
  price: r.price,
  discountType: r.discount_type,
  discountValue: r.discount_value,
  discountStartsAt: r.discount_starts_at,
  discountEndsAt: r.discount_ends_at,
  featured: r.featured,
  active: r.active,
  position: r.position,
});

/** Paket langganan yang aktif (RLS hanya mengembalikan paket aktif untuk publik). */
export const getPlans = cache(async (): Promise<Plan[]> => {
  const sb = publicClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("plans")
    .select(PLAN_COLUMNS)
    .eq("active", true)
    .order("position")
    .order("months");
  // Tabel belum ada (migration belum diterapkan): halaman paket memakai harga jenjang.
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return [];
    throw new Error(`plans: ${error.message}`);
  }
  return (data as PlanRow[]).map(toPlan);
});

/** Semua kelas yang sudah terbit, beserta pelajaran dan jumlah soal kuis. */
export const getCourses = cache(async (): Promise<Course[]> => {
  const sb = publicClient();
  if (!sb) return [];
  const [levels, { data, error }] = await Promise.all([
    getLevels(),
    sb
      .from("courses")
      .select(COURSE_COLUMNS)
      .eq("published", true)
      .order("position")
      .order("slug"),
  ]);
  if (error) throw new Error(`courses: ${error.message}`);

  const levelMap = new Map(levels.map((l) => [l.id, l]));
  // Urutkan sesuai urutan jenjang, lalu posisi kelas.
  const order = new Map(levels.map((l, i) => [l.id, i]));
  return (data as CourseRow[])
    .map(
      (r): Course => ({
        slug: r.slug,
        levelId: r.level_id,
        level: levelMap.get(r.level_id) ?? fallbackLevel(r.level_id),
        title: r.title,
        summary: r.summary,
        teacher: r.teacher_name,
        teacherId: r.teacher_id,
        lessons: [...(r.lessons ?? [])].sort(byPosition).map(toLesson),
        quizCount: r.quiz_questions?.length ?? 0,
      }),
    )
    .filter((c) => c.lessons.length > 0)
    .sort((a, b) => (order.get(a.levelId) ?? 99) - (order.get(b.levelId) ?? 99));
});

export const getCourse = cache(async (slug: string) =>
  (await getCourses()).find((c) => c.slug === slug),
);

/** Soal kuis tanpa kunci jawaban. */
export const getQuiz = cache(async (slug: string): Promise<QuizQuestion[]> => {
  const sb = publicClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("quiz_questions")
    .select("id, prompt, options, position")
    .eq("course_slug", slug)
    .order("position");
  if (error) throw new Error(`quiz: ${error.message}`);
  return (data as QuestionRow[]).map(toQuestion);
});

// ---- try-out & kelas live (jadwal publik) -----------------------------------

type TryoutRow = {
  slug: string;
  level_id: string;
  title: L10n;
  description: L10n;
  opens_at: string | null;
  closes_at: string | null;
  tryout_sections: { id: string; title: L10n; minutes: number; position: number }[];
};

/** Try-out yang terbit (tanpa soal; soal hanya lewat start_tryout setelah mulai). */
export const getTryouts = cache(async (): Promise<TryoutInfo[]> => {
  const sb = publicClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("tryouts")
    .select("slug, level_id, title, description, opens_at, closes_at, tryout_sections(id, title, minutes, position)")
    .eq("published", true)
    .order("position")
    .order("created_at", { ascending: false });
  // Tabel belum ada (deploy berjalan sebelum migration diterapkan): tampilkan kosong
  // daripada menggagalkan build; halaman diperbarui sendiri lewat ISR.
  if (error) {
    console.error(`tryouts: ${error.message}`);
    return [];
  }
  return (data as TryoutRow[]).map((r) => ({
    slug: r.slug,
    levelId: r.level_id,
    title: r.title,
    description: r.description,
    opensAt: r.opens_at,
    closesAt: r.closes_at,
    sections: [...(r.tryout_sections ?? [])]
      .sort(byPosition)
      .map((s) => ({ id: s.id, title: s.title, minutes: s.minutes })),
  }));
});

export const getTryout = cache(async (slug: string) => (await getTryouts()).find((t) => t.slug === slug));

/** Jadwal kelas live: tanpa link masuk & rekaman (lihat RPC live_access). */
export type LiveSession = {
  id: string;
  levelId: string;
  courseSlug: string | null;
  title: L10n;
  description: L10n;
  startsAt: string;
  minutes: number;
  hostName: string;
};

export const getLiveSessions = cache(async (): Promise<LiveSession[]> => {
  const sb = publicClient();
  if (!sb) return [];
  const { data, error } = await sb
    .from("live_sessions")
    .select("id, level_id, course_slug, title, description, starts_at, minutes, host_name")
    .order("starts_at");
  if (error) {
    console.error(`live: ${error.message}`);
    return [];
  }
  return data.map((r) => ({
    id: r.id,
    levelId: r.level_id,
    courseSlug: r.course_slug,
    title: r.title as L10n,
    description: r.description as L10n,
    startsAt: r.starts_at,
    minutes: r.minutes,
    hostName: r.host_name,
  }));
});
