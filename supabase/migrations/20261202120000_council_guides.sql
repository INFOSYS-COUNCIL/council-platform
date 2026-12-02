-- 학생회 전체 가이드라인: 국별 가이드 말고 학생회 전체에 해당하는 가이드(예: 회의 진행, 공지 규칙).
--   열람: 학생회 전체(ALL_COUNCIL). 만들기·본문 편집·관리: 회장단(만든 사람도 회장단).
--   국별 가이드(guide_department_id)와 같이 페이지(kind = 'PAGE')를 쓰고 is_council_guide로 표시한다.

alter table public.meeting_minutes
  add column is_council_guide boolean not null default false,
  add constraint meeting_minutes_council_guide check (not is_council_guide or (kind = 'PAGE' and guide_department_id is null));

-- 본문 편집: 학생회 전체 가이드는 일반 페이지처럼 모두가 고치지 않고 회장단·만든 사람만. 나머지는 20261116100000과 같다
create or replace function private.can_edit_meeting(p_meeting_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.meeting_minutes m
    join private.current_membership(m.term_id) cm on true
    where m.id = p_meeting_id
      and m.status = 'DRAFT'
      and (
        cm.role = 'EXECUTIVE'
        or private.is_meeting_editor(m.id)
        or (m.kind = 'PAGE' and (
          (m.guide_department_id is null and not m.is_council_guide)
          or m.created_by = (select auth.uid())
          or (cm.role = 'DIRECTOR' and cm.department_id = m.guide_department_id)
        ))
      )
      and private.can_view_meeting_values(m.id, m.term_id, m.event_id, m.created_by)
  )
$$;

create function public.create_council_guide(
  p_term_id uuid,
  p_title text,
  p_tags text[],
  p_state bytea,
  p_state_vector bytea
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_page public.meeting_minutes%rowtype;
begin
  if not private.is_executive(p_term_id) then
    raise exception '회장단만 학생회 전체 가이드라인을 만들 수 있습니다.' using errcode = '42501';
  end if;
  v_page := public.create_page(p_term_id, p_title, p_state, p_state_vector, p_tags, 'ALL_COUNCIL', '{}', '{}');
  update public.meeting_minutes set is_council_guide = true where id = v_page.id;
  return v_page.id;
end;
$$;

revoke execute on function public.create_council_guide(uuid, text, text[], bytea, bytea) from public, anon;
grant execute on function public.create_council_guide(uuid, text, text[], bytea, bytea) to authenticated;
