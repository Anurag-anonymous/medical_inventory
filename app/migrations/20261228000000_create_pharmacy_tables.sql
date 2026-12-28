create table public.products (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  name text not null,
  category text not null,
  company text not null,
  batch text not null,
  expiry text not null,
  mrp numeric(12,2) not null check (mrp >= 0),
  rate numeric(12,2) not null check (rate >= 0),
  gst numeric(5,2) not null check (gst >= 0),
  stock integer not null default 0 check (stock >= 0),
  created_at timestamptz not null default now()
);
create index products_owner_idx on public.products(owner_id, name);
alter table public.products enable row level security;
create policy products_select_own on public.products for select to authenticated using ((select auth.uid()) = owner_id);
create policy products_insert_own on public.products for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy products_update_own on public.products for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy products_delete_own on public.products for delete to authenticated using ((select auth.uid()) = owner_id);
grant select, insert, update, delete on public.products to authenticated;
grant usage, select on sequence public.products_id_seq to authenticated;

create table public.sales (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  invoice_no text not null,
  sold_at timestamptz not null default now(),
  buyer_type text not null check (buyer_type in ('walk-in', 'registered')),
  customer text not null,
  business_name text not null default '',
  buyer_gstin text not null default '',
  buyer_address text not null default '',
  subtotal numeric(12,2) not null check (subtotal >= 0),
  gst numeric(12,2) not null check (gst >= 0),
  total numeric(12,2) not null check (total >= 0),
  item_count integer not null check (item_count > 0),
  unique(owner_id, invoice_no)
);
create index sales_owner_date_idx on public.sales(owner_id, sold_at desc);
alter table public.sales enable row level security;
create policy sales_select_own on public.sales for select to authenticated using ((select auth.uid()) = owner_id);
create policy sales_insert_own on public.sales for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy sales_update_own on public.sales for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy sales_delete_own on public.sales for delete to authenticated using ((select auth.uid()) = owner_id);
grant select, insert, update, delete on public.sales to authenticated;
grant usage, select on sequence public.sales_id_seq to authenticated;

create table public.sale_items (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  sale_id bigint not null references public.sales(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  batch text not null,
  expiry text not null,
  quantity integer not null check (quantity > 0),
  mrp numeric(12,2) not null,
  rate numeric(12,2) not null,
  gst numeric(5,2) not null,
  line_total numeric(12,2) not null
);
create index sale_items_owner_sale_idx on public.sale_items(owner_id, sale_id);
alter table public.sale_items enable row level security;
create policy sale_items_select_own on public.sale_items for select to authenticated using ((select auth.uid()) = owner_id);
create policy sale_items_insert_own on public.sale_items for insert to authenticated with check ((select auth.uid()) = owner_id);
grant select, insert on public.sale_items to authenticated;
grant usage, select on sequence public.sale_items_id_seq to authenticated;

create table public.store_settings (
  id bigint generated always as identity primary key,
  owner_id text not null unique default auth.uid() references auth."user"(id) on delete cascade,
  name text not null,
  gstin text not null default '',
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  terms text not null default ''
);
alter table public.store_settings enable row level security;
create policy store_settings_select_own on public.store_settings for select to authenticated using ((select auth.uid()) = owner_id);
create policy store_settings_insert_own on public.store_settings for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy store_settings_update_own on public.store_settings for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
grant select, insert, update on public.store_settings to authenticated;
grant usage, select on sequence public.store_settings_id_seq to authenticated;

create or replace function public.complete_sale(
  p_buyer_type text,
  p_customer text,
  p_business_name text,
  p_buyer_gstin text,
  p_buyer_address text,
  p_items jsonb
) returns public.sales
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_owner text := auth.uid();
  v_sale public.sales;
  v_item jsonb;
  v_product public.products;
  v_quantity integer;
  v_line_subtotal numeric(12,2);
  v_line_tax numeric(12,2);
  v_line_total numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_gst numeric(12,2) := 0;
  v_count integer := 0;
begin
  if v_owner is null then raise exception 'Sign in is required'; end if;
  if p_buyer_type not in ('walk-in', 'registered') then raise exception 'Invalid buyer type'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Sale must contain items'; end if;

  insert into public.sales(owner_id, invoice_no, buyer_type, customer, business_name, buyer_gstin, buyer_address, subtotal, gst, total, item_count)
  values (v_owner, 'pending-' || gen_random_uuid()::text, p_buyer_type, p_customer, p_business_name, p_buyer_gstin, p_buyer_address, 0, 0, 0, jsonb_array_length(p_items))
  returning * into v_sale;
  update public.sales set invoice_no = 'INV-' || (1000 + v_sale.id)::text where id = v_sale.id returning * into v_sale;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity <= 0 then raise exception 'Quantity must be positive'; end if;
    select * into v_product from public.products where id = (v_item->>'product_id')::bigint and owner_id = v_owner for update;
    if not found then raise exception 'Product was not found'; end if;
    if v_product.stock < v_quantity then raise exception 'Insufficient stock for %', v_product.name; end if;
    v_line_subtotal := round(v_product.rate * v_quantity, 2);
    v_line_tax := round(v_line_subtotal * v_product.gst / 100, 2);
    v_line_total := v_line_subtotal + v_line_tax;
    v_subtotal := v_subtotal + v_line_subtotal;
    v_gst := v_gst + v_line_tax;
    v_count := v_count + 1;
    update public.products set stock = stock - v_quantity where id = v_product.id;
    insert into public.sale_items(owner_id, sale_id, product_id, product_name, batch, expiry, quantity, mrp, rate, gst, line_total)
    values (v_owner, v_sale.id, v_product.id, v_product.name, v_product.batch, v_product.expiry, v_quantity, v_product.mrp, v_product.rate, v_product.gst, v_line_total);
  end loop;

  if v_count <> v_sale.item_count then raise exception 'Invalid item count'; end if;
  update public.sales set subtotal = v_subtotal, gst = v_gst, total = v_subtotal + v_gst where id = v_sale.id returning * into v_sale;
  return v_sale;
end;
$$;
grant execute on function public.complete_sale(text, text, text, text, text, jsonb) to authenticated;
