update public.store_settings
set terms = regexp_replace(terms, 'Pune jurisdiction', 'Aligarh jurisdiction only', 'gi')
where terms ~* 'Pune jurisdiction';
