# JeniusAcademy

Platform belajar online untuk siswa **SD, SMP, SMA, dan persiapan UTBK**: video pelajaran, latihan soal, try-out, dan pelacak progres dalam satu tempat. Tersedia dalam bahasa Indonesia dan Inggris.

**Demo:** https://jenius-academy-one.vercel.app

![Tampilan beranda JeniusAcademy](docs/preview.webp)

## Daftar isi

- [Fungsi aplikasi](#fungsi-aplikasi)
- [Teknologi](#teknologi)
- [Cara menjalankan](#cara-menjalankan)
- [Dokumentasi lanjutan](#dokumentasi-lanjutan)

## Fungsi aplikasi

**Untuk siswa**

- Katalog kelas per jenjang dan mata pelajaran, dengan video, catatan, dan file materi.
- Kuis per kelas yang dinilai di server, lalu **sertifikat** dengan halaman verifikasi publik setelah kelas tuntas.
- **Try-out UTBK** dengan timer per subtes, pembahasan, dan peringkat.
- **Tutor AI** untuk bertanya tentang pelajaran dan meminta penjelasan soal yang salah.
- **Latihan pintar** yang mengulang soal yang pernah salah dengan jeda bertahap.
- Dasbor progres, streak harian, target mingguan, XP, lencana, dan papan peringkat.
- Diskusi di setiap pelajaran, kelas live (Zoom/Meet) beserta rekamannya, dan mode sekolah (gabung kelas dengan kode, tugas dan tenggat).
- **Langganan dengan pembayaran online** (Midtrans); akses kelas terbuka otomatis setelah lunas. Demo memakai mode uji coba, jadi tidak ada uang asli yang ditagih.
- Bisa dipasang sebagai aplikasi (PWA), dengan halaman offline dan pengingat belajar.

**Untuk orang tua:** memantau progres anak lewat kode tautan dan menerima laporan email mingguan.

**Untuk guru dan admin:** CMS di `/admin` untuk mengelola kelas, pelajaran, kuis, try-out, kelas live, langganan, pengguna, dan moderasi ulasan, plus statistik per kelas.

Aplikasi Android (Flutter) untuk siswa ada di repo terpisah, [jenius-academy-mobile](https://github.com/Khalidfatur87/jenius-academy-mobile), dan memakai backend Supabase yang sama.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router), React 19, TypeScript |
| Tampilan | Tailwind CSS 4, mode gelap bawaan, Three.js (`@react-three/fiber`, `drei`) untuk aksen 3D |
| Multibahasa | `next-intl` (ID/EN) |
| Backend | [Supabase](https://supabase.com): Auth, PostgreSQL (RLS + fungsi RPC), Storage |
| Tutor AI | Claude API (`@anthropic-ai/sdk`) |
| Pembayaran | [Midtrans](https://midtrans.com) Snap (mode Sandbox) |
| Notifikasi | Web Push (`web-push`), Firebase Cloud Messaging (mobile), email via Resend |
| Pengujian | Vitest, ESLint, `tsc` |
| Hosting & CI | Vercel (region Singapura, cron terjadwal), GitHub Actions |

## Cara menjalankan

**Prasyarat:** Node.js ≥ 20.9 dan sebuah project Supabase (paket Free cukup).

1. Clone repo dan pasang dependensi:
   ```bash
   git clone https://github.com/Khalidfatur87/Website-JeniusAcademy.git
   cd Website-JeniusAcademy
   npm install
   ```
2. Buat file `.env.local` berisi Project URL dan Publishable key dari Supabase:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
   ```
3. Terapkan skema database dari `supabase/migrations/` (lihat [Migrasi database](#migrasi-database)).
4. Jalankan server pengembangan:
   ```bash
   npm run dev      # http://localhost:3000 (otomatis redirect ke /id)
   ```

Perintah lain:

```bash
npm run build && npm start   # build dan jalankan versi produksi
npm run lint
npm run typecheck
npm test                     # Vitest: validasi CMS, akses, streak, try-out, tutor AI, gamifikasi, pembayaran, live/.ics, email orang tua, terjemahan ID/EN, dll.
```

Fitur opsional (pembayaran, Tutor AI, email, push, CAPTCHA) butuh variabel lingkungan tambahan; tanpa itu fiturnya dimatikan dengan aman. Lihat [Variabel lingkungan tambahan](#variabel-lingkungan-tambahan-opsional).

---

## Dokumentasi lanjutan

Situs statis versi lama (HTML/CSS/JS) masih ada di riwayat git, commit `2614882`.

## Yang bisa dikonfigurasi (tanpa menyentuh komponen)

| Ingin mengubah… | Edit file |
|---|---|
| Nama, **logo**, warna brand, kontak (termasuk **nomor WhatsApp** untuk tombol mengambang & ajakan berlangganan), sosial media, statistik, batas nilai sertifikat, saklar fitur (3D, mode gelap, form ulasan, tombol WhatsApp), bahasa yang tersedia | [`src/config/site.ts`](src/config/site.ts) |
| Jenjang, **harga**, mata pelajaran, kelas, pelajaran, pengajar, video YouTube, soal kuis | **CMS** di `/admin` (lihat **CMS & role**) |
| Ulasan awal | [`src/config/reviews.ts`](src/config/reviews.ts) |
| Semua teks antarmuka | [`messages/id.json`](messages/id.json), [`messages/en.json`](messages/en.json) |

- **Logo:** taruh file di `public/brand/`, isi `siteConfig.logo.src`. Kosong = wordmark teks.
- **Warna brand:** `siteConfig.colors` → diterapkan ke seluruh situs lewat CSS variable. Token lain (netral, mode gelap) ada di `src/app/globals.css`.
- **Bahasa baru:** tambah kode di `locales`/`localeLabels` pada `site.ts`, buat `messages/<kode>.json` (salin `en.json`), dan tambahkan teks `<kode>` di `reviews.ts`. CMS otomatis menampilkan kolom isian untuk bahasa baru.
- **Kontak, statistik, dan ulasan awal sengaja kosong**: bagiannya di situs disembunyikan sampai diisi dengan data asli.
- Pengajar, video, dan harga bawaan adalah contoh dan harus diganti sebelum rilis.

## Backend (Supabase)

Akun, progres belajar, dan ulasan memakai **Supabase** (paket Free cukup).

1. Buat project di supabase.com, lalu salin Project URL dan Publishable key ke `.env` / `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
   ```
2. Terapkan skema database: lihat **Migrasi database** di bawah (tabel + RLS + trigger profil ada di `supabase/migrations/`).
3. Authentication → URL Configuration: isi **Site URL** dan tambahkan `http://localhost:3000/**` (serta URL produksi) ke **Redirect URLs**.
4. (Opsional) Login Google: aktifkan provider Google di Authentication → Providers. Tombolnya tampil karena `features.googleLogin: true` di `src/config/site.ts`; ubah ke `false` jika provider belum diaktifkan.

Perilaku: tamu menyimpan progres di `localStorage`; setelah login progres masuk ke akun (progres lokal digabung sekali). Ulasan baru berstatus **menunggu persetujuan** — setujui di CMS → Ulasan.
Kode: `src/lib/auth.ts`, `progress.ts`, `user-reviews.ts`, `src/lib/supabase/`, `src/proxy.ts` (bahasa + refresh sesi), `src/app/[locale]/auth/callback`.

Storage (dibuat otomatis oleh migration `*_learning_features.sql`): bucket publik `avatars` (foto profil, maks. 2 MB) dan bucket privat `materials` (file materi pelajaran, maks. 20 MB).

## Langganan & akses berbayar

Jenjang dengan harga > 0 (CMS → Jenjang & harga) adalah jenjang berbayar. Paketnya diatur di CMS → Paket & diskon.

### Pembayaran online (Midtrans)

Alur: siswa menekan **Berlangganan** → pilih paket di `/checkout/<jenjang>` → server menghitung harga dan membuat pesanan (tabel `orders`) → halaman bayar Midtrans → Midtrans memberi tahu `/api/payments/notification` → server **menanyakan status langsung ke Midtrans** → akses terbuka (`settle_order`). Halaman hasil juga memeriksa status, jadi akses tetap terbuka walau notifikasi terlambat.

| Pengaturan | Isi |
|---|---|
| `payments.mode` di `src/config/site.ts` | `sandbox` (uji coba, uang simulasi), `production` (uang asli), `off` (manual) |
| env `MIDTRANS_SERVER_KEY` | server key dari lingkungan yang sama dengan `mode`; izin Snap Checkout = Write, Core API = Read. **Rahasia** |
| env `SUPABASE_SECRET_KEY` | dipakai server untuk mencatat pesanan |

- Mode `sandbox` membuka akses sungguhan dengan uang simulasi, jadi hanya untuk uji coba / portofolio. Tampilannya diberi label "Mode uji coba".
- Mencoba bayar: pilih Virtual Account BCA di halaman bayar, salin nomornya, lalu **Inquire** → **Pay** di [simulator BCA](https://simulator.sandbox.midtrans.com/bca/va/index). Simulator bank lain ada di [dokumentasi Midtrans](https://docs.midtrans.com/docs/testing-payment-on-sandbox). Pakai akun siswa, karena super admin selalu bisa membuka semua kelas.
- Beralih ke uang asli: aktifkan akun Production di Midtrans, ganti `MIDTRANS_SERVER_KEY` dengan kunci Production, ubah `payments.mode` ke `production`, lalu deploy ulang.
- Alamat notifikasi dikirim di setiap pesanan, jadi tidak perlu diisi di dashboard Midtrans.
- Pengembalian dana mengubah status pesanan menjadi `refunded`, tetapi akses siswa dicabut manual di CMS → Langganan.
- Di localhost, Midtrans tidak bisa mengirim notifikasi; status dicek dari halaman hasil.
- Kode: `src/lib/midtrans.ts`, `src/lib/payments.ts`, `src/app/api/payments/`, `src/components/checkout/`.

### Manual

Super admin bisa memberi akses kapan saja di **CMS → Langganan**: pilih pengguna, jenjang, dan durasi (1/3/6/12 bulan atau tanpa batas). Memberi akses lagi saat masih aktif = memperpanjang dari tanggal berakhir. Dengan `payments.mode: "off"`, tombol **Berlangganan** membuka WhatsApp (jika `contact.whatsapp` diisi), atau email, atau bagian kontak.

Aturan akses (dijaga di database, fungsi `has_course_access` / `has_lesson_access`):

| Siapa | Bisa membuka |
|---|---|
| Siapa pun, termasuk tamu | semua kelas di jenjang **gratis**; pelajaran bertanda **Pratinjau gratis** di kelas berbayar |
| Pelanggan aktif jenjang itu | semua pelajaran, materi, kuis, dan diskusi kelas di jenjang tersebut |
| Guru pemilik kelas / super admin | kelasnya / semua kelas |

Video, catatan, dan file materi **tidak ada di HTML halaman**: dimuat lewat RPC `lesson_content` hanya jika berhak. Pelajaran pertama setiap kelas otomatis dijadikan pratinjau gratis saat migration diterapkan; ubah di editor pelajaran.

## CMS & role

Konten (jenjang & harga, kelas, pelajaran, soal kuis) disimpan di Supabase dan dikelola di **`/admin`**. Tautan "CMS" muncul di navbar untuk guru dan super admin.

| Role | Bisa |
|---|---|
| `student` (bawaan setiap pendaftar) | belajar, kuis, kirim ulasan |
| `teacher` | membuat & mengedit **kelas miliknya sendiri** (data kelas, pelajaran, materi, kuis, terbit/draf), menjawab diskusi, melihat progres, nilai, dan statistik siswa di kelasnya |
| `super_admin` | semua kelas (termasuk menunjuk guru pemilik), jenjang & harga, langganan, mengubah role pengguna, moderasi ulasan |

- **Super admin pertama** diatur sekali lewat SQL Editor Supabase (setelah akunnya mendaftar):
  ```sql
  update public.profiles set role = 'super_admin'
  where id = (select id from auth.users where email = 'email@anda.com');
  ```
  Setelah itu role lain diatur dari CMS → Pengguna. Super admin tidak bisa menurunkan role-nya sendiri, jadi selalu tersisa minimal satu.
- Izin dijaga di database (RLS + fungsi `can_edit_course`, `set_user_role`, `admin_list_users`, `course_student_report` di migration `*_cms_roles.sql`), bukan hanya di tampilan.
- Halaman publik dibangun statis dan diperbarui otomatis saat CMS menyimpan (paling lambat 5 menit). Kelas draf dan kelas tanpa pelajaran tidak tampil.
- `slug` kelas dan ID pelajaran tidak bisa diubah setelah dibuat karena dipakai progres siswa.
- Editor pelajaran: catatan/ringkasan, file materi (unggah langsung ke Storage), centang **Pratinjau gratis**, dan urutan pelajaran/soal bisa diubah dengan **drag-and-drop** (pegangan ⋮⋮, di layar lebar) atau tombol ↑/↓.
- **Statistik** (`/admin/stats`): siswa, tuntas, rata-rata kuis, sertifikat per kelas, dan jumlah siswa per pelajaran untuk melihat di mana siswa berhenti. Super admin juga melihat ringkasan situs.
- **Diskusi** (`/admin/discussions`) dan **Langganan** (`/admin/subscriptions`, super admin).
- Kode: `src/app/[locale]/admin/`, `src/components/admin/`, `src/lib/cms/` (validasi murni + tes, server action, kueri), `src/lib/content-server.ts` (baca konten publik).

## Kuis, sertifikat & dasbor

- **Kuis** per kelas: soal pilihan ganda dikelola di CMS. Kunci jawaban **tidak** dikirim ke browser; jawaban dinilai di server (RPC `submit_quiz`), yang juga mencatat skor ke `quiz_attempts`. Siswa tidak bisa menulis skornya sendiri. Kunci & pembahasan tampil setelah jawaban diserahkan, jadi siswa tetap bisa mengulang kuis dengan jawaban yang sudah ia lihat.
- Tamu bisa mengerjakan kuis kelas gratis; skornya hanya disimpan di perangkat dan **tidak** dipindahkan ke akun saat login (skor dari browser tidak bisa dipercaya).
- **Sertifikat**: muncul di halaman kelas setelah semua pelajaran selesai dan skor kuis terbaik ≥ 70% (jika kelas punya kuis). Syarat diperiksa di database (`claim_certificate`); batasnya di fungsi `certificate_min_percent()` — samakan dengan `siteConfig.certificate.minQuizPercent`. Halaman verifikasi publik: `/certificates/<kode>`; tombol **Cetak / simpan PDF** memakai dialog cetak browser.
- **Dasbor** di `/dashboard`: streak harian, target pelajaran per minggu, pelajaran selesai, kelas berjalan/tuntas, rata-rata skor kuis, langganan, sertifikat, riwayat kuis. Perhitungan ada di `src/lib/dashboard.ts` dan `src/lib/activity.ts` (fungsi murni, dites).
- **Profil** di `/profile`: nama, foto, target mingguan, daftar sertifikat, ubah kata sandi.
- **Diskusi** di setiap pelajaran: siswa yang berhak bisa bertanya dan membalas; jawaban guru diberi label. Pertanyaan yang belum dijawab guru muncul di CMS → Diskusi.

## Fitur lanjutan

| Fitur | Untuk siswa | Di CMS | Kode |
|---|---|---|---|
| **Try-out UTBK** | `/tryouts`: subtes berurutan dengan timer masing-masing, simpan otomatis, hasil per subtes vs rata-rata peserta, pembahasan, peringkat | Try-out (buat, jadwal buka/tutup, subtes & soal; isi terkunci setelah ada peserta) | `src/components/tryout/`, `src/lib/tryout*.ts` |
| **Tutor AI** | Panel "Tanya AI" di pelajaran; tombol "Jelaskan dengan AI" di soal kuis yang salah | — | `src/app/api/tutor/route.ts`, `src/lib/tutor*.ts` |
| **Orang tua** | Siswa membuat kode di Profil → orang tua memasukkannya di `/parent` dan melihat ringkasan (streak, pelajaran, kuis, progres kelas); email mingguan | — | `src/components/parent/`, `src/app/api/cron/weekly-parent-report` |
| **Latihan pintar** | Soal kuis yang salah muncul lagi di `/practice` (1 → 2 → 4 → 7 → 14 hari) sampai dikuasai | — | `src/components/practice/` |
| **Gamifikasi** | XP, level, 10 lencana di dasbor; `/leaderboard` mingguan/sepanjang waktu, per jenjang; bisa disembunyikan di Profil | — | `src/lib/gamification.ts` (aturan XP juga di fungsi `xp_table`) |
| **Kelas live** | `/live`: jadwal, tambah ke kalender (.ics), tombol masuk 15 menit sebelum mulai (hanya yang berhak), rekaman | Kelas live (link Zoom/Meet, rekaman YouTube, "Jadikan pelajaran") | `src/components/live/`, `src/lib/live.ts` |
| **Mode sekolah** | `/classes`: gabung dengan kode, daftar tugas & tenggat | Kelas sekolah (kode gabung, tugas, laporan murid × tugas); super admin bisa memberi **akses berbayar dari sekolah** untuk seluruh kelas | `src/components/admin/Classroom*.tsx`, `src/components/classes/` |
| **Aplikasi (PWA)** | Bisa dipasang di layar utama, halaman offline, pengingat belajar harian (push) | — | `src/app/manifest.ts`, `public/sw.js`, `src/components/pwa/` |

Semua aturan akses dijaga di database (migration `*_advanced_features.sql`): soal try-out & kunci tidak bisa dibaca langsung, batas waktu dihitung server (+2 menit toleransi), link live & rekaman hanya lewat fungsi `live_access`, kuota AI dihitung di tabel `ai_usage`.

### Variabel lingkungan tambahan (opsional)

Isi di Vercel → Settings → Environment Variables (Production). Tanpa variabel ini fiturnya tetap tampil tetapi bagian terkait dimatikan dengan aman.

| Variabel | Untuk | Catatan |
|---|---|---|
| `ANTHROPIC_API_KEY` | Tutor AI | Dari console.anthropic.com. Batas pertanyaan per siswa per hari di `siteConfig.ai.dailyLimit` (bawaan 20). |
| `TUTOR_AI_MODEL` | Tutor AI | ID model yang dipakai, lihat daftar model di console.anthropic.com. Kosong = Tutor AI mati. |
| `MIDTRANS_SERVER_KEY` | Pembayaran online | Lihat [Pembayaran online](#pembayaran-online-midtrans). **Rahasia.** Butuh juga `SUPABASE_SECRET_KEY`. |
| `SUPABASE_SECRET_KEY` | Pembayaran & tugas terjadwal (email & push) | Kunci **secret** Supabase (Project Settings → API Keys). Hanya dipakai di server; jangan diberi awalan `NEXT_PUBLIC_`. |
| `CRON_SECRET` | Tugas terjadwal | String acak; Vercel mengirimkannya otomatis ke route cron. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Email mingguan orang tua (Minggu 18.00 WIB) | Akun resend.com dengan domain terverifikasi, mis. `EMAIL_FROM="JeniusAcademy <laporan@domain-anda.com>"`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Pengingat push harian (19.00 WIB) | Buat pasangan kunci: `npx web-push generate-vapid-keys`; `VAPID_SUBJECT="mailto:admin@domain-anda.com"`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | CAPTCHA login, daftar & lupa kata sandi | Site key Cloudflare Turnstile (gratis). **Urutan aktivasi:** isi variabel ini & deploy dulu, baru aktifkan CAPTCHA di Supabase (Authentication → Attack Protection → Turnstile + secret key). Jika urutannya terbalik, semua login gagal. |
| `FIREBASE_SERVICE_ACCOUNT` | Pengingat push harian ke **aplikasi mobile** (19.00 WIB) | Isi lengkap file JSON dari Firebase Console → Project settings → Service accounts → *Generate new private key*. **Rahasia.** Butuh juga `CRON_SECRET` & `SUPABASE_SECRET_KEY`. |

Jadwal cron ada di `vercel.json`.

### Batas percobaan & anti-spam

Browser memanggil Supabase langsung (publishable key bersifat publik), jadi batasnya dipasang di database (migration `*_rate_limits.sql`):

- Kode gabung kelas & kode tautan orang tua: maks. 10 kode **salah** per jam per akun.
- Komentar diskusi: maks. 5 per menit & 60 per jam per akun (guru/pengelola kelas tidak dibatasi).
- Ulasan: maks. 3 per 24 jam per akun.
- Tutor AI: kuota harian per siswa (`siteConfig.ai.dailyLimit`).
- Login/daftar/email: rate limit bawaan Supabase Auth (atur di dashboard: Authentication → Rate Limits) + CAPTCHA opsional di atas.

## Migrasi database

Skema database ada di `supabase/migrations/` (file SQL berversi, satu perubahan = satu file baru). **Jangan ubah tabel lewat dashboard** dan jangan mengedit migration yang sudah diterapkan — tulis migration baru:

```bash
npx supabase@3.1.0 migration new nama_perubahan   # membuat supabase/migrations/<waktu>_nama_perubahan.sql
```

**Menerapkan manual** (sekali, atau untuk lingkungan lain):

```bash
npx supabase@3.1.0 login
npx supabase@3.1.0 link --project-ref <PROJECT_REF>     # minta password database
npx supabase@3.1.0 db push --remote --dry-run            # lihat yang akan diterapkan
npx supabase@3.1.0 db push --remote
```

**Otomatis lewat CI:** job `migrate` di `.github/workflows/ci.yml` menjalankan `db push` setiap push ke `main` setelah lint/typecheck/test/build lolos. Aktifkan dengan mengisi di GitHub → Settings → Secrets and variables → Actions:

| Jenis | Nama | Isi |
|---|---|---|
| Variable | `SUPABASE_PROJECT_REF` | ID project (bagian `xxxx` dari `xxxx.supabase.co`) — **mengaktifkan job** |
| Secret | `SUPABASE_ACCESS_TOKEN` | token dari supabase.com/dashboard/account/tokens |
| Secret | `SUPABASE_DB_PASSWORD` | password database project |

Catatan: migration `20261115000000_learning_features.sql` **tidak** kompatibel ke belakang: kolom video/catatan pelajaran dan kunci jawaban kuis tidak lagi bisa dibaca langsung, sehingga aplikasi versi sebelumnya gagal memuat kelas. Terapkan bersamaan dengan deploy aplikasi yang menyertainya (halaman yang sudah di-cache tetap tampil selama jeda).

Migration berjalan terpisah dari deploy aplikasi, jadi tulis perubahan yang **kompatibel ke belakang** (tambah kolom/tabel dulu, hapus yang lama di rilis berikutnya). Migration yang sudah diterapkan tidak bisa di-undo otomatis; paket Free tidak punya backup otomatis, jadi ekspor data sebelum perubahan destruktif.

## SEO

- `sitemap.xml`, `robots.txt`, canonical + hreflang per halaman, JSON-LD (`EducationalOrganization`, `Course`), dan gambar OG dinamis (`/[locale]/opengraph-image`).
- **Set domain produksi** lewat env `NEXT_PUBLIC_SITE_URL=https://domain-anda.com` (default `https://example.com`), kalau tidak, sitemap/canonical menunjuk ke domain contoh.
- Halaman login/daftar/reset dan CMS diberi `noindex`; `/admin` juga dikecualikan di `robots.txt`.

## CI

`.github/workflows/ci.yml` menjalankan lint, typecheck, test, dan build di setiap push/PR.

## Struktur

```
src/app/[locale]/        halaman tipis: hanya merakit komponen + metadata
src/components/
  ui/                    primitif: Icon, Logo, TiltCard, FormField, FilterPills, SectionHeading, ProgressBar, PageHeader
  layout/                Navbar, NavLinkList, AuthActions, Footer, ThemeToggle, LocaleSwitcher, nav-links.ts
  home/                  satu file per section beranda (Hero, Benefits, Levels, Faq, Contact, ...)
  course/                CourseCard, CourseCatalog, CourseHero, CourseMeta, CourseProgress, LessonList, LessonControls
  pricing/               PricingCard
  checkout/              CheckoutForm, OrderStatus, SandboxNotice
  review/                ReviewCard, ReviewsBoard, ReviewForm
  admin/                 CMS: CourseForm, LessonsEditor, QuizEditor, LevelsEditor, UsersTable, ReviewsModeration
  auth/                  AuthShell, AuthForm, PasswordField, PasswordStrength, GoogleButton
  three/                 Hero3D (loader + fallback), HeroScene (Three.js), SceneFallback
src/config/              konfigurasi situs + ulasan awal (konten kelas ada di database)
src/i18n/                routing, navigasi, request config next-intl
src/lib/                 routes, content (tipe), content-server, cms/, course-utils, validation (murni), hooks, theme, store localStorage, format
src/app/api/             route server: payments/ (Midtrans), tutor/, cron/
src/proxy.ts             deteksi & redirect bahasa
messages/                terjemahan
```

Aturan: path internal selalu lewat `routes` (`src/lib/routes.ts`); validasi dan format ada di `src/lib/` sebagai fungsi murni, komponen hanya menampilkan.
