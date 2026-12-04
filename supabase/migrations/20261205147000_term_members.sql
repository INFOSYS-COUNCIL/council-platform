-- 학생회 명단의 연도(기수) 배지(사용 피드백): 지금 회장단이 지난·다음 기수의 가입자도 읽기 전용으로 본다.
--   memberships·departments·positions RLS는 그 기수 구성원에게만 열려 있어, 넓히지 않고 이 함수 하나로만 보여 준다.
--   보는 사람: 진행 중인 기수의 회장단. 전화번호 등 개인정보(profile_private)는 돌려주지 않는다.
create function public.list_term_members(p_term_id uuid)
returns table (
  name text,
  email text,
  student_no text,
  role public.member_role,
  department text,
  "position" text,
  is_active boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '지금 기수 회장단만 볼 수 있습니다.' using errcode = '42501';
  end if;
  return query
    select coalesce(nullif(trim(p.display_name), ''), p.email), p.email, a.student_no, m.role, d.name, ps.name, m.is_active
    from public.memberships m
    join public.profiles p on p.id = m.user_id
    left join public.approved_council_accounts a on a.id = m.approved_account_id
    left join public.departments d on d.id = m.department_id
    left join public.positions ps on ps.id = m.position_id
    where m.term_id = p_term_id
    order by m.is_active desc, m.role, d.sort_order nulls first, 1;
end;
$$;

revoke all on function public.list_term_members(uuid) from public, anon;
grant execute on function public.list_term_members(uuid) to authenticated;

-- 연락망을 학생회 명단 표에 합친다: 직접 적는 사람도 가입한 구성원과 같은 칸(학번·역할)을 갖는다.
--   기존 행은 빈 학번·역할 없음(null)으로 남는다. 직책(position)·메모(memo)는 그대로 쓴다.
alter table public.council_contacts
  add column student_no text not null default '',
  add column role public.member_role,
  add constraint council_contacts_student_no check (student_no ~ '^[0-9]{0,12}$');
comment on table public.council_contacts is '학생회 명단에 직접 적는 사람(계정 없이). 기수별. 지금 기수 회장단만 보고 고친다.';
