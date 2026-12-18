-- Paket langganan per jenjang: durasi, harga, diskon (persen / nominal), periode promo.
-- Dikelola super admin di CMS → Paket & diskon. levels.price tetap dipakai sebagai
-- harga dasar per bulan sekaligus penanda gratis (0) untuk hak akses.
-- Idempoten (aman dijalankan ulang). Jangan ubah file ini setelah diterapkan:
-- perubahan berikutnya ditulis sebagai migration baru.

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  level_id text not null references public.levels (id) on update cascade on delete cascade,
  name jsonb not null default '{}'::jsonb,
  months int not null check (months between 1 and 36),
  price int not null check (price >= 0),
  discount_type text not null default 'none'
    check (discount_type in ('none', 'percent', 'amount')),
  discount_value int not null default 0 check (discount_value >= 0),
  discount_starts_at timestamptz,
  discount_ends_at timestamptz,
  featured boolean not null default false,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  constraint plans_discount_valid check (
    (discount_type = 'none' and discount_value = 0)
    or (discount_type = 'percent' and discount_value between 1 and 100)
    or (discount_type = 'amount' and discount_value between 1 and price)
  ),
  constraint plans_discount_period check (
    discount_starts_at is null or discount_ends_at is null
    or discount_starts_at < discount_ends_at
  )
);

create index if not exists plans_level_position_idx on public.plans (level_id, position);

alter table public.plans enable row level security;

-- Pengunjung hanya melihat paket aktif; super admin melihat semuanya.
drop policy if exists "paket aktif dibaca semua" on public.plans;
create policy "paket aktif dibaca semua" on public.plans
  for select to anon, authenticated
  using (active or (select public.is_super_admin()));

drop policy if exists "super admin kelola paket" on public.plans;
create policy "super admin kelola paket" on public.plans
  for all to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

grant select on public.plans to anon, authenticated;
grant insert, update, delete on public.plans to authenticated;

-- Paket awal: satu paket bulanan untuk setiap jenjang berbayar, dari harga lama.
-- Harga coret lama menjadi diskon nominal. Dilewati jika jenjang sudah punya paket.
insert into public.plans (level_id, name, months, price, discount_type, discount_value, position)
select
  l.id,
  '{"id": "Bulanan", "en": "Monthly"}'::jsonb,
  1,
  greatest(l.price, coalesce(l.original_price, 0)),
  case when coalesce(l.original_price, 0) > l.price then 'amount' else 'none' end,
  case when coalesce(l.original_price, 0) > l.price then l.original_price - l.price else 0 end,
  0
from public.levels l
where l.price > 0
  and not exists (select 1 from public.plans p where p.level_id = l.id);
