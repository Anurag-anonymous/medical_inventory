alter table public.sales
  add column if not exists discount numeric(12,2) not null default 0;

alter table public.sale_items
  add column if not exists discount numeric(12,2) not null default 0;

create or replace function public.complete_sale(
  p_buyer_type text,
  p_customer text,
  p_business_name text,
  p_buyer_gstin text,
  p_buyer_license text,
  p_buyer_address text,
  p_buyer_phone text,
  p_discount numeric,
  p_add_less numeric,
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
  v_gst_rate numeric(5,2);
  v_unit_price numeric(12,2);
  v_line_subtotal numeric(12,2);
  v_line_discount numeric(12,2);
  v_discount numeric(12,2) := 0;
  v_discount_remaining numeric(12,2) := 0;
  v_gross_subtotal numeric(12,2) := 0;
  v_line_tax numeric(12,2);
  v_line_total numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_gst numeric(12,2) := 0;
  v_before_round_off numeric(12,2);
  v_round_off numeric(12,2);
  v_grand_total numeric(12,2);
  v_effective_add_less numeric(12,2);
  v_count integer := 0;
  v_line_index integer := 0;
  v_item_count integer := 0;
begin
  if v_owner is null then raise exception 'Sign in is required'; end if;
  if p_buyer_type not in ('walk-in', 'registered') then raise exception 'Invalid buyer type'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Sale must contain items'; end if;

  v_item_count := jsonb_array_length(p_items);
  v_effective_add_less := case when p_buyer_type = 'walk-in' then 0 else coalesce(p_add_less, 0) end;

  -- Price both cases from the product snapshots: MRP for walk-ins and rate
  -- for registered buyers. Allocate the bill discount across item lines.
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity <= 0 then raise exception 'Quantity must be positive'; end if;
    select * into v_product from public.products where id = (v_item->>'product_id')::bigint and owner_id = v_owner;
    if not found then raise exception 'Product was not found'; end if;
    v_unit_price := case when p_buyer_type = 'walk-in' then v_product.mrp else v_product.rate end;
    v_gross_subtotal := v_gross_subtotal + round(v_unit_price * v_quantity, 2);
  end loop;
  v_discount := least(greatest(coalesce(p_discount, 0), 0), v_gross_subtotal);
  v_discount_remaining := v_discount;

  insert into public.sales(owner_id, invoice_no, buyer_type, customer, business_name, buyer_gstin, buyer_license, buyer_address, buyer_phone, subtotal, discount, gst, total, add_less, round_off, item_count)
  values (v_owner, 'pending-' || gen_random_uuid()::text, p_buyer_type, p_customer, p_business_name, p_buyer_gstin, coalesce(p_buyer_license, ''), p_buyer_address, coalesce(p_buyer_phone, ''), 0, v_discount, 0, 0, v_effective_add_less, 0, v_item_count)
  returning * into v_sale;
  update public.sales set invoice_no = 'INV-' || (1000 + v_sale.id)::text where id = v_sale.id returning * into v_sale;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item->>'quantity')::integer;
    select * into v_product from public.products where id = (v_item->>'product_id')::bigint and owner_id = v_owner for update;
    if not found then raise exception 'Product was not found'; end if;
    if v_product.stock < v_quantity then raise exception 'Insufficient stock for %', v_product.name; end if;
    if p_buyer_type = 'walk-in' then
      v_unit_price := v_product.mrp;
      v_gst_rate := 0;
    else
      v_unit_price := v_product.rate;
      v_gst_rate := coalesce((v_item->>'gst')::numeric, v_product.gst);
      if v_gst_rate not in (5, 12, 18, 28) then raise exception 'GST rate must be 5, 12, 18 or 28 percent'; end if;
    end if;

    v_line_index := v_line_index + 1;
    v_line_subtotal := round(v_unit_price * v_quantity, 2);
    if v_line_index = v_item_count then
      v_line_discount := v_discount_remaining;
    elsif v_gross_subtotal > 0 then
      v_line_discount := least(v_discount_remaining, round(v_discount * v_line_subtotal / v_gross_subtotal, 2));
    else
      v_line_discount := 0;
    end if;
    v_discount_remaining := greatest(v_discount_remaining - v_line_discount, 0);
    v_line_tax := round((v_line_subtotal - v_line_discount) * v_gst_rate / 100, 2);
    v_line_total := v_line_subtotal - v_line_discount + v_line_tax;
    v_subtotal := v_subtotal + v_line_subtotal;
    v_gst := v_gst + v_line_tax;
    v_count := v_count + 1;
    update public.products set stock = stock - v_quantity where id = v_product.id;
    insert into public.sale_items(owner_id, sale_id, product_id, product_name, batch, expiry, quantity, mrp, rate, discount, gst, line_total)
    values (v_owner, v_sale.id, v_product.id, v_product.name, v_product.batch, v_product.expiry, v_quantity, v_product.mrp, v_product.rate, v_line_discount, v_gst_rate, v_line_total);
  end loop;

  if v_count <> v_sale.item_count then raise exception 'Invalid item count'; end if;
  v_before_round_off := v_subtotal - v_discount + v_gst + v_effective_add_less;
  if p_buyer_type = 'walk-in' then
    v_round_off := 0;
  else
    v_round_off := round(v_before_round_off) - v_before_round_off;
  end if;
  v_grand_total := v_before_round_off + v_round_off;
  if v_grand_total < 0 then raise exception 'Grand total cannot be negative'; end if;
  update public.sales
  set subtotal = v_subtotal, discount = v_discount, gst = v_gst, total = v_grand_total,
      add_less = v_effective_add_less, round_off = v_round_off
  where id = v_sale.id returning * into v_sale;
  return v_sale;
end;
$$;

grant execute on function public.complete_sale(text, text, text, text, text, text, text, numeric, numeric, jsonb) to authenticated;
