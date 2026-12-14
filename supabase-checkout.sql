create table if not exists public.produk (
    id integer primary key,
    nama text not null,
    harga numeric(12, 2) not null check (harga >= 0)
);

alter table public.produk
    add column if not exists nama text;

do $$
declare
    v_source_column text;
begin
    select c.column_name
    into v_source_column
    from information_schema.columns as c
    where c.table_schema = 'public'
      and c.table_name = 'produk'
      and c.column_name in ('nama_produk', 'name', 'product_name')
    order by case c.column_name
        when 'nama_produk' then 1
        when 'name' then 2
        else 3
    end
    limit 1;

    if v_source_column is not null then
        execute format(
            'update public.produk set nama = %I where nama is null',
            v_source_column
        );
    end if;
end;
$$;

insert into public.produk (id, nama, harga) overriding system value values
    (1, 'Chocolate Cake', 85000),
    (2, 'Strawberry Cake', 95000),
    (3, 'Cheese Cake', 75000),
    (4, 'Birthday Cake', 150000),
    (5, 'Cupcake', 45000),
    (6, 'Red Velvet Cake', 100000)
on conflict (id) do update
set nama = coalesce(public.produk.nama, excluded.nama);

do $$
declare
    v_sequence regclass;
    v_max_id bigint;
begin
    v_sequence := pg_get_serial_sequence('public.produk', 'id')::regclass;

    if v_sequence is not null then
        select max(id) into v_max_id from public.produk;

        if v_max_id is null then
            perform setval(v_sequence, 1, false);
        else
            perform setval(v_sequence, v_max_id, true);
        end if;
    end if;
end;
$$;

create table if not exists public.penjualan (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users(id),
    total numeric(12, 2) not null check (total >= 0),
    created_at timestamptz not null default now()
);

create table if not exists public.detail_penjualan (
    id uuid primary key default gen_random_uuid(),
    penjualan_id uuid not null references public.penjualan(id) on delete cascade,
    produk_id integer not null references public.produk(id),
    nama_produk text not null,
    harga numeric(12, 2) not null check (harga >= 0),
    jumlah integer not null check (jumlah > 0),
    subtotal numeric(12, 2) not null check (subtotal >= 0)
);

alter table public.produk enable row level security;
alter table public.penjualan enable row level security;
alter table public.detail_penjualan enable row level security;

drop policy if exists "Authenticated users can read products" on public.produk;
create policy "Authenticated users can read products"
    on public.produk for select to authenticated
    using (true);

drop policy if exists "Users can read their sales" on public.penjualan;
create policy "Users can read their sales"
    on public.penjualan for select to authenticated
    using (user_id = (select auth.uid()));

drop policy if exists "Users can create their sales" on public.penjualan;
create policy "Users can create their sales"
    on public.penjualan for insert to authenticated
    with check (user_id = (select auth.uid()));

drop policy if exists "Users can read their sale details" on public.detail_penjualan;
create policy "Users can read their sale details"
    on public.detail_penjualan for select to authenticated
    using (
        exists (
            select 1
            from public.penjualan
            where penjualan.id = detail_penjualan.penjualan_id
              and penjualan.user_id = (select auth.uid())
        )
    );

drop policy if exists "Users can create details for their sales" on public.detail_penjualan;
create policy "Users can create details for their sales"
    on public.detail_penjualan for insert to authenticated
    with check (
        exists (
            select 1
            from public.penjualan
            where penjualan.id = detail_penjualan.penjualan_id
              and penjualan.user_id = (select auth.uid())
        )
    );

create or replace function public.checkout_penjualan(p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_user_id uuid := auth.uid();
    v_total numeric(12, 2) := 0;
    v_penjualan_id uuid;
    v_item jsonb;
    v_produk_id integer;
    v_jumlah integer;
    v_nama text;
    v_harga numeric(12, 2);
begin
    if v_user_id is null then
        raise exception 'Anda harus login untuk membuat pesanan.';
    end if;

    if jsonb_typeof(p_items) is distinct from 'array' then
        raise exception 'Keranjang pesanan kosong atau tidak valid.';
    end if;

    if jsonb_array_length(p_items) = 0 then
        raise exception 'Keranjang pesanan kosong atau tidak valid.';
    end if;

    for v_item in select value from jsonb_array_elements(p_items)
    loop
        v_produk_id := (v_item ->> 'product_id')::integer;
        v_jumlah := (v_item ->> 'quantity')::integer;

        if v_jumlah <= 0 then
            raise exception 'Jumlah produk harus lebih dari nol.';
        end if;

        select produk.nama, produk.harga
        into v_nama, v_harga
        from public.produk
        where produk.id = v_produk_id;

        if not found or v_nama is null or v_harga is null then
            raise exception 'Produk dengan ID % tidak ditemukan atau datanya belum lengkap.', v_produk_id;
        end if;

        v_total := v_total + (v_harga * v_jumlah);
    end loop;

    insert into public.penjualan (user_id, total)
    values (v_user_id, v_total)
    returning id into v_penjualan_id;

    for v_item in select value from jsonb_array_elements(p_items)
    loop
        v_produk_id := (v_item ->> 'product_id')::integer;
        v_jumlah := (v_item ->> 'quantity')::integer;

        select produk.nama, produk.harga
        into v_nama, v_harga
        from public.produk
        where produk.id = v_produk_id;

        insert into public.detail_penjualan (
            penjualan_id, produk_id, nama_produk, harga, jumlah, subtotal
        )
        values (
            v_penjualan_id, v_produk_id, v_nama, v_harga, v_jumlah, v_harga * v_jumlah
        );
    end loop;

    return v_penjualan_id;
end;
$$;

revoke all on function public.checkout_penjualan(jsonb) from public;
grant execute on function public.checkout_penjualan(jsonb) to authenticated;
