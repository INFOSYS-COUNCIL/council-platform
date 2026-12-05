-- 차기 회장단: 다음 기수(DRAFT)의 회장단으로 등록되어 로그인한 사람은 인수인계 동안 지금 기수 회장단 권한을 모두 쓴다.
-- 지금 기수 소속 행을 만들지 않으므로 조직도·학생회 명단·넘기기 동의 명단에는 나오지 않는다.
-- 지금 기수 소속이 이미 있으면(예: 지금 국장이 차기 회장) 그 소속을 그대로 두고 권한만 회장단으로 올린다.

create or replace function private.current_membership(p_term_id uuid)
returns table(membership_id uuid, role public.member_role, department_id uuid, position_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  with own as (
    select m.id, m.role, m.department_id, m.position_id
    from public.memberships m
    join public.terms t on t.id = m.term_id
    where m.term_id = p_term_id
      and m.user_id = (select auth.uid())
      and m.is_active
      and (t.status = 'ACTIVE' or (t.status = 'DRAFT' and m.role = 'EXECUTIVE'))
  ),
  successor as (
    select n.id
    from public.memberships n
    join public.terms t on t.id = n.term_id
    where t.status = 'DRAFT'
      and n.user_id = (select auth.uid())
      and n.is_active
      and n.role = 'EXECUTIVE'
      and p_term_id = (select a.id from public.terms a where a.status = 'ACTIVE')
    limit 1
  )
  select o.id,
    case when exists (select 1 from successor) then 'EXECUTIVE'::public.member_role else o.role end,
    o.department_id, o.position_id
  from own o
  union all
  select s.id, 'EXECUTIVE'::public.member_role, null::uuid, null::uuid
  from successor s
  where not exists (select 1 from own)
$$;

-- 기수 넘기기(다음 기수 준비·차기 회장단 등록·동의·넘기기)는 지금 기수에 실제로 앉은 회장단만 한다.
-- 차기 회장단이 스스로를 승인하거나 명단을 바꾸지 못하게 한다
create or replace function private.require_current_executive()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.memberships m
    where m.term_id = private.active_term_id()
      and m.user_id = (select auth.uid())
      and m.is_active
      and m.role = 'EXECUTIVE'
  ) then
    raise exception '현재 기수 회장단만 할 수 있습니다.' using errcode = '42501';
  end if;
end;
$$;
