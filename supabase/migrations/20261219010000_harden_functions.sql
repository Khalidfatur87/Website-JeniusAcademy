-- ---------------------------------------------------------------
-- Pengetatan hak akses fungsi (temuan Security Advisor Supabase).
--
-- 1) Cabut EXECUTE dari pengunjung (anon) untuk fungsi yang tidak perlu
--    dipanggil langsung tanpa login. Fungsi ini hanya dipakai di dalam fungsi
--    SECURITY DEFINER lain (berjalan dengan hak pemilik) dan tidak dipakai di
--    aturan RLS untuk anon, sehingga tidak ada fitur yang terpengaruh.
--    Sengaja TIDAK dicabut (dipakai RLS anon / dipanggil tamu): can_edit_course,
--    can_view_course, has_lesson_access, is_super_admin, get_certificate,
--    lesson_content, live_access, submit_quiz (kuis tamu), tryout_leaderboard.
-- 2) handle_new_user adalah fungsi trigger auth.users: tidak boleh dipanggil
--    lewat API sama sekali (trigger tetap berjalan; EXECUTE tidak dicek saat trigger).
-- 3) Kunci search_path fungsi kecil yang belum punya (hanya memakai fungsi bawaan).
-- Idempoten (aman dijalankan ulang).
-- ---------------------------------------------------------------

-- 1) helper akses: hanya pengguna login (dan pemilik / service_role)
revoke execute on function public.my_role() from public, anon;
revoke execute on function public.has_course_access(text) from public, anon;
revoke execute on function public.has_level_access(text) from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.has_course_access(text) to authenticated;
grant execute on function public.has_level_access(text) to authenticated;

-- 2) fungsi trigger pendaftaran
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 3) search_path tetap
alter function public.certificate_min_percent() set search_path = '';
alter function public.leitner_days(integer) set search_path = '';
alter function public.tryout_grace_seconds() set search_path = '';
alter function public.week_start() set search_path = '';
