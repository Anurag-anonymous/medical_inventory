create or replace function public.normalize_invoice_number_prefix()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.invoice_no like 'INV-%' then
    new.invoice_no := 'SSMS-' || substring(new.invoice_no from 5)
      || case when new.buyer_type = 'walk-in' then 'C' else 'R' end
      || to_char(new.sold_at at time zone 'Asia/Kolkata', 'MMYY');
  end if;
  return new;
end;
$$;
