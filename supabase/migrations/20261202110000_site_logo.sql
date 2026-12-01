alter table public.site_settings add column logo_path text
  constraint site_settings_logo_path check (logo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$');

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('council-branding','council-branding',true,2097152,array['image/png','image/jpeg','image/webp']);

create policy council_branding_read on storage.objects for select to anon, authenticated
  using (bucket_id='council-branding');
create policy council_branding_upload on storage.objects for insert to authenticated
  with check (bucket_id='council-branding' and (storage.foldername(name))[1]=auth.uid()::text and private.is_executive(private.active_term_id()));
create policy council_branding_remove on storage.objects for delete to authenticated
  using (bucket_id='council-branding' and (storage.foldername(name))[1]=auth.uid()::text and private.is_executive(private.active_term_id()));

create or replace function public.set_site_logo(p_path text)
returns public.site_settings language plpgsql volatile security definer set search_path='' as $$
declare v_settings public.site_settings%rowtype;
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '회장단만 학생회 프로필 사진을 바꿀 수 있습니다.' using errcode='42501';
  end if;
  p_path := nullif(p_path, '');
  if p_path is not null and (p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$' or not exists (
    select 1 from storage.objects where bucket_id='council-branding' and name=p_path
      and metadata->>'mimetype' in ('image/png','image/jpeg','image/webp')
  )) then
    raise exception '업로드한 PNG·JPG·WebP 사진을 선택해 주세요.' using errcode='22023';
  end if;
  update public.site_settings set logo_path=p_path where id returning * into v_settings;
  return v_settings;
end;
$$;
revoke all on function public.set_site_logo(text) from public, anon;
grant execute on function public.set_site_logo(text) to authenticated;
