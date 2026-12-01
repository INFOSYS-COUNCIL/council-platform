alter table public.site_settings add column brand_color text not null default '#c73b2c'
  constraint site_settings_brand_color_hex check (brand_color ~ '^#[0-9a-f]{6}$');

create function public.set_site_brand_color(p_color text)
returns public.site_settings language plpgsql volatile security definer set search_path = '' as $$
declare v_settings public.site_settings%rowtype;
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '회장단만 사이트 색상을 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  if p_color is null or lower(trim(p_color)) !~ '^#[0-9a-f]{6}$' then
    raise exception '색상은 #을 포함한 6자리 HEX로 입력해 주세요.' using errcode = '22023';
  end if;
  update public.site_settings set brand_color = lower(trim(p_color)) where id returning * into v_settings;
  return v_settings;
end;
$$;
revoke all on function public.set_site_brand_color(text) from public, anon;
grant execute on function public.set_site_brand_color(text) to authenticated;
