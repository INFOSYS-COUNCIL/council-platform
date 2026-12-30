-- 학생회 화면의 본문·메뉴 배경색. 비어 있으면 기본 배경을 쓴다
alter table public.site_settings
  add column background_color text constraint site_settings_background_color_hex check (background_color ~ '^#[0-9a-f]{6}$'),
  add column sidebar_color text constraint site_settings_sidebar_color_hex check (sidebar_color ~ '^#[0-9a-f]{6}$');

drop function public.set_site_brand_color(text);
create function public.set_site_brand_color(p_color text, p_background text default null, p_sidebar text default null)
returns public.site_settings language plpgsql volatile security definer set search_path = '' as $$
declare v_settings public.site_settings%rowtype;
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '회장단만 사이트 색상을 바꿀 수 있습니다.' using errcode = '42501';
  end if;
  if p_color is null
    or exists (select 1 from unnest(array[p_color, p_background, p_sidebar]) c where lower(trim(c)) !~ '^#[0-9a-f]{6}$') then
    raise exception '색상은 #을 포함한 6자리 HEX로 입력해 주세요.' using errcode = '22023';
  end if;
  update public.site_settings
    set brand_color = lower(trim(p_color)), background_color = lower(trim(p_background)), sidebar_color = lower(trim(p_sidebar))
    where id returning * into v_settings;
  return v_settings;
end;
$$;
revoke all on function public.set_site_brand_color(text, text, text) from public, anon;
grant execute on function public.set_site_brand_color(text, text, text) to authenticated;
