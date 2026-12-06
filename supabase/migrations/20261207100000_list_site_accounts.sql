-- 전체 계정 목록(회장단 전용). 학생회 여부와 상관없이 한 번이라도 로그인한 계정을 본다.
-- profiles 보기 규칙은 넓히지 않는다(넓히면 모든 구성원이 일반 학생 계정을 보게 된다). 마지막 로그인은 auth.users에만 있어 함수로 읽는다.
-- p_filter: ALL | COUNCIL(지금 기수 학생회) | GENERAL(학생회 아님). 한 쪽 20개, 가입 최신순.
create function public.list_site_accounts(p_query text default '', p_filter text default 'ALL', p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_term uuid := private.active_term_id();
  v_q text := nullif(btrim(coalesce(p_query, '')), '');
  v_like text;
  v_result jsonb;
begin
  if v_term is null or not private.is_executive(v_term) then
    raise exception '회장단만 전체 계정을 볼 수 있습니다.' using errcode = '42501';
  end if;
  if p_filter not in ('ALL', 'COUNCIL', 'GENERAL') then
    raise exception '알 수 없는 필터입니다.' using errcode = '22023';
  end if;
  -- 검색어의 %·_·\는 글자 그대로 찾는다
  v_like := '%' || replace(replace(replace(left(coalesce(v_q, ''), 50), '\', '\'), '%', '\%'), '_', '\_') || '%';

  with accounts as (
    select p.id, p.display_name as name, p.email, p.created_at,
      u.last_sign_in_at, pp.student_no, pp.phone,
      m.role, d.name as department, pos.name as position,
      (select count(*) from public.recruitment_applications a where a.user_id = p.id) as applications
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.profile_private pp on pp.user_id = p.id
    left join public.memberships m on m.user_id = p.id and m.term_id = v_term and m.is_active
    left join public.departments d on d.id = m.department_id
    left join public.positions pos on pos.id = m.position_id
    where (v_q is null or p.display_name ilike v_like or p.email ilike v_like or pp.student_no ilike v_like)
      and (p_filter = 'ALL' or (p_filter = 'COUNCIL') = (m.id is not null))
  )
  select jsonb_build_object(
    'total', (select count(*) from accounts),
    'rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id)
      from (select * from accounts order by created_at desc, id
            limit 20 offset (greatest(coalesce(p_page, 1), 1) - 1) * 20) x
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.list_site_accounts(text, text, integer) from public, anon;
grant execute on function public.list_site_accounts(text, text, integer) to authenticated;
