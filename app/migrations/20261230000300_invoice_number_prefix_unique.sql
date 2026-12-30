-- Keep invoice numbers globally unique and use the SSMS prefix.
-- The identity primary key is global, so it provides a collision-free source
-- for existing invoice numbers across all stores.
create or replace function public.normalize_invoice_number_prefix()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.invoice_no like 'INV-%' then
    new.invoice_no := 'SSMS-' || substring(new.invoice_no from 5);
  end if;
  return new;
end;
$$;

drop trigger if exists sales_normalize_invoice_number_prefix on public.sales;
create trigger sales_normalize_invoice_number_prefix
before insert or update of invoice_no on public.sales
for each row execute function public.normalize_invoice_number_prefix();

-- Existing per-store invoice sequences may overlap. Rebuild them from the
-- globally unique sales.id before adding the global constraint.
update public.sales
set invoice_no = 'SSMS-' || (1000 + id)::text;

alter table public.sales
  add constraint sales_invoice_no_global_key unique (invoice_no);
