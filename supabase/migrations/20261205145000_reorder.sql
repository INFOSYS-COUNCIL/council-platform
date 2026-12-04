-- 순서 바꾸기(사용 피드백): 숫자 입력·위/아래 버튼 대신 끌어서 놓은 순서를 한 번에 저장한다.
-- 모든 reorder 함수는 같은 규칙을 쓴다: p_ids는 그 목록의 항목 전부를 중복 없이 담아야 하고,
-- 1번째부터 차례로 sort_order 1, 2, 3…을 받는다. 권한은 기존 수정 함수와 같은 검사를 그대로 쓴다.

create function private.require_full_order(p_ids uuid[], p_all uuid[])
returns void language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(cardinality(p_ids), 0) = 0
    or cardinality(p_ids) <> cardinality(p_all)
    or (select count(distinct x) from unnest(p_ids) x) <> cardinality(p_ids)
    or exists (select 1 from unnest(p_ids) x where x <> all (p_all)) then
    raise exception '목록이 바뀌었습니다. 새로 고친 뒤 다시 옮겨 주세요.' using errcode = '40001';
  end if;
end;
$$;
revoke all on function private.require_full_order(uuid[], uuid[]) from public;

-- 기수 부서·직책: 그 기수 회장단
create function public.reorder_departments(p_ids uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_term uuid := (select term_id from public.departments where id = p_ids[1]);
begin
  if v_term is null then
    raise exception '부서를 찾을 수 없습니다.' using errcode = '42501';
  end if;
  perform private.require_executive(v_term);
  perform private.require_full_order(p_ids, array(select id from public.departments where term_id = v_term));
  update public.departments d set sort_order = o.n from unnest(p_ids) with ordinality o(id, n) where d.id = o.id;
end;
$$;

create function public.reorder_positions(p_ids uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_term uuid := (select term_id from public.positions where id = p_ids[1]);
begin
  if v_term is null then
    raise exception '직책을 찾을 수 없습니다.' using errcode = '42501';
  end if;
  perform private.require_executive(v_term);
  perform private.require_full_order(p_ids, array(select id from public.positions where term_id = v_term));
  update public.positions d set sort_order = o.n from unnest(p_ids) with ordinality o(id, n) where d.id = o.id;
end;
$$;

-- 대시보드 바로가기: 진행 중인 기수 회장단
create function public.reorder_dashboard_links(p_ids uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.require_active_executive();
  perform private.require_full_order(p_ids, array(select id from public.dashboard_links));
  update public.dashboard_links d set sort_order = o.n from unnest(p_ids) with ordinality o(id, n) where d.id = o.id;
end;
$$;

-- 모집 지원서 질문·모집 국: 공고를 고칠 수 있는 회장단
create function public.reorder_recruitment_questions(p_ids uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rid uuid := (select recruitment_id from public.recruitment_questions where id = p_ids[1]);
begin
  perform private.lock_open_recruitment(v_rid);
  perform private.require_full_order(p_ids, array(select id from public.recruitment_questions where recruitment_id = v_rid));
  update public.recruitment_questions q set sort_order = o.n from unnest(p_ids) with ordinality o(id, n) where q.id = o.id;
end;
$$;

create function public.reorder_recruitment_departments(p_ids uuid[])
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rid uuid := (select recruitment_id from public.recruitment_departments where id = p_ids[1]);
begin
  perform private.lock_open_recruitment(v_rid);
  perform private.require_full_order(p_ids, array(select id from public.recruitment_departments where recruitment_id = v_rid));
  update public.recruitment_departments d set sort_order = o.n from unnest(p_ids) with ordinality o(id, n) where d.id = o.id;
end;
$$;

-- 위/아래 한 칸 옮기기는 끌어 놓기로 바뀌어 쓰지 않는다
drop function public.move_recruitment_question(uuid, boolean);

revoke all on function
  public.reorder_departments(uuid[]),
  public.reorder_positions(uuid[]),
  public.reorder_dashboard_links(uuid[]),
  public.reorder_recruitment_questions(uuid[]),
  public.reorder_recruitment_departments(uuid[])
from public, anon;
grant execute on function
  public.reorder_departments(uuid[]),
  public.reorder_positions(uuid[]),
  public.reorder_dashboard_links(uuid[]),
  public.reorder_recruitment_questions(uuid[]),
  public.reorder_recruitment_departments(uuid[])
to authenticated;
