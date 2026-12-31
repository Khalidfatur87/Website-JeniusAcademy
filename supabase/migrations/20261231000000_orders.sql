-- ---------------------------------------------------------------
-- Pembayaran online (Midtrans): pesanan paket langganan.
--
-- - Siswa hanya bisa MEMBACA pesanannya sendiri. Pesanan dibuat & diubah
--   server saja (kunci rahasia / service_role), jadi harga dan status
--   tidak bisa dipalsukan dari browser.
-- - settle_order: menandai lunas + membuka akses dalam satu transaksi, dan
--   aman dipanggil berulang (Midtrans bisa mengirim notifikasi yang sama
--   lebih dari sekali): akses hanya ditambah satu kali per pesanan.
-- Idempoten (aman dijalankan ulang). Jangan ubah file ini setelah diterapkan:
-- perubahan berikutnya ditulis sebagai migration baru.
-- ---------------------------------------------------------------

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  -- Riwayat tetap ada walau akun / jenjang / paketnya dihapus.
  user_id uuid references auth.users on delete set null,
  level_id text references public.levels (id) on update cascade on delete set null,
  plan_id uuid references public.plans (id) on delete set null,
  -- Salinan paket saat dipesan: perubahan harga di CMS tidak mengubah pesanan lama.
  months int not null check (months between 1 and 36),
  amount int not null check (amount > 0),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'expired', 'failed', 'refunded')),
  -- true = uang uji coba (Midtrans Sandbox)
  sandbox boolean not null default true,
  payment_type text not null default '' check (char_length(payment_type) <= 40),
  redirect_url text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create index if not exists orders_user_created_idx on public.orders (user_id, created_at desc);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
grant select, insert, update on public.orders to service_role;

drop policy if exists "baca pesanan sendiri" on public.orders;
create policy "baca pesanan sendiri" on public.orders
  for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_super_admin()));

-- Menandai pesanan lunas dan membuka / memperpanjang akses jenjangnya.
-- true = baru saja dilunasi; false = sudah pernah diproses (tidak ada perubahan).
create or replace function public.settle_order(p_order uuid, p_payment_type text default '')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
begin
  -- Kunci baris: dua notifikasi bersamaan diproses bergantian.
  select * into o from public.orders where id = p_order for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if o.status in ('paid', 'refunded') then
    return false;
  end if;

  update public.orders
  set status = 'paid', paid_at = now(), payment_type = left(coalesce(p_payment_type, ''), 40)
  where id = p_order;

  -- Akun / jenjang sudah dihapus: pembayaran tetap tercatat, tidak ada akses yang dibuka.
  if o.user_id is null or o.level_id is null then
    return true;
  end if;

  insert into public.subscriptions as s (user_id, level_id, expires_at, note)
  values (
    o.user_id, o.level_id, now() + make_interval(months => o.months),
    case when o.sandbox then 'Midtrans (uji coba)' else 'Midtrans' end
  )
  on conflict (user_id, level_id) do update
  set expires_at = case
        when s.expires_at is null then null -- tanpa batas tetap tanpa batas
        else greatest(s.expires_at, now()) + make_interval(months => o.months)
      end,
      note = excluded.note;
  return true;
end;
$$;

revoke execute on function public.settle_order(uuid, text) from public, anon, authenticated;
grant execute on function public.settle_order(uuid, text) to service_role;
