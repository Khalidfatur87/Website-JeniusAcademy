-- ---------------------------------------------------------------
-- Batas percobaan & anti-spam (rate limit di database).
--
-- Browser memanggil Supabase langsung dengan publishable key (publik), jadi
-- pembatasan harus ada di database, bukan di Next.js.
--   1) Kode gabung kelas & kode tautan orang tua: maks. 10 percobaan GAGAL
--      per jam per akun (mencegah tebak kode / brute force).
--   2) Komentar diskusi: maks. 5 per menit dan 60 per jam per akun
--      (guru / pengelola kelas tidak dibatasi).
--   3) Ulasan: maks. 3 per 24 jam per akun.
-- Pelanggaran → exception 'rate_limited' (errcode P0001).
--
-- Catatan: exception membatalkan seluruh transaksi, termasuk catatan percobaan.
-- Karena itu kode yang salah kini DIKEMBALIKAN sebagai nilai (bukan exception)
-- supaya catatan percobaan gagal tetap tersimpan:
--   join_classroom      → {"error": "invalid_code"}
--   redeem_parent_code  → null
-- Idempoten (aman dijalankan ulang).
-- ---------------------------------------------------------------

-- ---- catatan percobaan gagal ---------------------------------------------------

create table if not exists public.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  action text not null check (char_length(action) <= 40),
  created_at timestamptz not null default now()
);

create index if not exists rate_limit_events_lookup_idx
  on public.rate_limit_events (user_id, action, created_at);

-- Hanya diakses lewat fungsi security definer di bawah.
alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from anon, authenticated;

-- Jumlah percobaan gagal pengguna untuk `p_action` dalam `p_window` terakhir.
create or replace function public.rate_limit_failures(p_uid uuid, p_action text, p_window interval)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.rate_limit_events
  where user_id = p_uid and action = p_action and created_at > now() - p_window;
$$;

-- Catat satu percobaan gagal (sekaligus buang catatan lama milik pengguna ini).
create or replace function public.rate_limit_record(p_uid uuid, p_action text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.rate_limit_events
  where user_id = p_uid and created_at < now() - interval '1 day';
  insert into public.rate_limit_events (user_id, action) values (p_uid, p_action);
$$;

revoke execute on function public.rate_limit_failures(uuid, text, interval) from public, anon, authenticated;
revoke execute on function public.rate_limit_record(uuid, text) from public, anon, authenticated;

-- ---- 1) kode gabung kelas ------------------------------------------------------

create or replace function public.join_classroom(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  c record;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if public.rate_limit_failures(v_uid, 'join_classroom', interval '1 hour') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select * into c from public.classrooms where join_code = upper(btrim(p_code)) and not archived;
  if not found then
    perform public.rate_limit_record(v_uid, 'join_classroom');
    return jsonb_build_object('error', 'invalid_code');
  end if;
  if c.teacher_id = v_uid then
    raise exception 'own_class' using errcode = 'P0001';
  end if;
  insert into public.classroom_members (classroom_id, student_id) values (c.id, v_uid) on conflict do nothing;
  return jsonb_build_object('id', c.id, 'name', c.name);
end;
$$;

-- ---- 1) kode tautan orang tua --------------------------------------------------

create or replace function public.redeem_parent_code(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_student uuid;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if public.rate_limit_failures(v_uid, 'redeem_parent_code', interval '1 hour') >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select student_id into v_student from public.parent_link_codes
  where code = upper(btrim(p_code)) and expires_at > now();
  if v_student is null then
    perform public.rate_limit_record(v_uid, 'redeem_parent_code');
    return null; -- kode salah / kedaluwarsa
  end if;
  if v_student = v_uid then
    raise exception 'own_code' using errcode = 'P0001';
  end if;
  insert into public.parent_links (parent_id, student_id) values (v_uid, v_student)
  on conflict do nothing;
  delete from public.parent_link_codes where student_id = v_student;
  return (select coalesce(nullif(btrim(name), ''), '-') from public.profiles where id = v_student);
end;
$$;

-- ---- 2) komentar diskusi -------------------------------------------------------

create index if not exists lesson_comments_user_created_idx
  on public.lesson_comments (user_id, created_at);

create or replace function public.lesson_comments_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.can_edit_course(new.course_slug) then
    return new; -- guru / pengelola kelas membalas tanpa batas
  end if;
  if (select count(*) from public.lesson_comments
      where user_id = new.user_id and created_at > now() - interval '1 minute') >= 5
     or (select count(*) from public.lesson_comments
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.lesson_comments_rate_limit() from public, anon, authenticated;

drop trigger if exists lesson_comments_rate_limit on public.lesson_comments;
create trigger lesson_comments_rate_limit
  before insert on public.lesson_comments
  for each row execute function public.lesson_comments_rate_limit();

-- ---- 3) ulasan -----------------------------------------------------------------

create index if not exists reviews_user_created_idx on public.reviews (user_id, created_at);

create or replace function public.reviews_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and (
    select count(*) from public.reviews
    where user_id = new.user_id and created_at > now() - interval '24 hours'
  ) >= 3 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke execute on function public.reviews_rate_limit() from public, anon, authenticated;

drop trigger if exists reviews_rate_limit on public.reviews;
create trigger reviews_rate_limit
  before insert on public.reviews
  for each row execute function public.reviews_rate_limit();
