alter table public.products
  alter column company set default '',
  alter column company drop not null;

alter table public.store_settings
  add column if not exists retail_license_no text not null default '',
  add column if not exists wholesale_license_no text not null default '';

-- Preserve the existing seller licence in both new fields until each is edited.
update public.store_settings
set retail_license_no = coalesce(nullif(retail_license_no, ''), license_no, ''),
    wholesale_license_no = coalesce(nullif(wholesale_license_no, ''), license_no, '');
