-- 다음 기수 번호는 언제나 지금 기수 + 1. 회장단이 번호를 고를 수 없게 인자를 없앤다.
drop function public.prepare_next_term(text, integer);

create function public.prepare_next_term(p_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.next_term_id();
begin
  perform private.require_current_executive();
  if v_id is not null then
    return v_id;
  end if;
  begin
    insert into public.terms (name, status, generation)
    select trim(p_name), 'DRAFT', t.generation + 1
    from public.terms t where t.id = private.active_term_id()
    returning id into v_id;
  exception
    when unique_violation then
      raise exception '같은 이름이나 기수 번호의 기수가 이미 있습니다.' using errcode = '23505';
    when check_violation then
      raise exception '기수 이름을 확인해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

revoke all on function public.prepare_next_term(text) from public, anon;
grant execute on function public.prepare_next_term(text) to authenticated;

-- 이미 준비 중인 다음 기수가 다른 번호로 만들어졌으면 지금 기수 + 1로 맞춘다(그 번호가 비어 있을 때만)
update public.terms d
set generation = a.generation + 1
from public.terms a
where d.status = 'DRAFT' and a.status = 'ACTIVE' and a.generation is not null
  and d.generation is distinct from a.generation + 1
  and not exists (select 1 from public.terms x where x.generation = a.generation + 1);
