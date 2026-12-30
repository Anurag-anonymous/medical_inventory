alter table public.store_settings
  add column if not exists bank_name text not null default '',
  add column if not exists bank_account text not null default '',
  add column if not exists bank_ifsc text not null default '',
  add column if not exists signature_image text not null default '';
