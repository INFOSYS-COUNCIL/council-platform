-- 지난 기수 추가(사용 피드백): 이 사이트가 생기기 전 기수는 DB에 없어 연락망에 등록할 수 없었다.
--   현 회장단이 이름과 번호만 적어 이미 끝난(CLOSED) 기수로 만든다. 기록용이라 구성원·부서 등은 만들지 않는다.
--   번호는 지금 기수보다 작아야 하고, 이름·번호가 겹치면 막는다.

create function public.add_past_term(p_name text, p_generation integer)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_active integer;
  v_id uuid;
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '현재 기수 회장단만 지난 기수를 추가할 수 있습니다.' using errcode = '42501';
  end if;
  if p_generation is null or p_generation not between 1 and 999 then
    raise exception '기수 번호는 1~999 사이의 숫자로 입력해 주세요.' using errcode = '22023';
  end if;
  select generation into v_active from public.terms where id = private.active_term_id();
  if v_active is not null and p_generation >= v_active then
    raise exception '지난 기수 번호는 지금 기수(제 %대)보다 작아야 합니다.', v_active using errcode = '22023';
  end if;
  begin
    insert into public.terms (name, status, generation)
    values (trim(p_name), 'CLOSED', p_generation)
    returning id into v_id;
  exception
    when unique_violation then
      raise exception '같은 이름이나 번호의 기수가 이미 있습니다.' using errcode = '23505';
    when check_violation then
      raise exception '기수 이름을 입력해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

revoke execute on function public.add_past_term(text, integer) from public, anon;
grant execute on function public.add_past_term(text, integer) to authenticated;
