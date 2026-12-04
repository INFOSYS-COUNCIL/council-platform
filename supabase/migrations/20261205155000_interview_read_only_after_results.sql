-- 결과를 발표한 공고의 면접은 "면접 기록"으로 읽기만 한다: 질문·일정·완료 표시·기록·결과를 더 고칠 수 없다.
create function private.require_results_unpublished(p_recruitment_id uuid)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.recruitments where id = p_recruitment_id and results_published_at is not null) then
    raise exception '결과를 발표한 공고의 면접 기록은 읽기만 할 수 있습니다.' using errcode = '55000';
  end if;
end;
$$;
revoke all on function private.require_results_unpublished(uuid) from public;

create or replace function private.lock_interview_application(p_application_id uuid)
returns public.recruitment_applications language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitment_applications%rowtype;
begin
  select * into v from public.recruitment_applications where id = p_application_id;
  if not found or v.status <> 'SUBMITTED' then
    raise exception '제출된 지원서가 아닙니다.' using errcode = '55000';
  end if;
  if exists (select 1 from public.recruitments where id = v.recruitment_id and status = 'CANCELED') then
    raise exception '취소된 공고입니다.' using errcode = '55000';
  end if;
  if exists (select 1 from public.recruitments where id = v.recruitment_id and results_published_at is not null) then
    raise exception '결과를 발표한 공고의 면접 기록은 읽기만 할 수 있습니다.' using errcode = '55000';
  end if;
  return v;
end;
$$;

create or replace function private.require_interview_question_editor(p_recruitment_id uuid, p_application_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  if p_application_id is null then
    perform private.lock_open_recruitment(p_recruitment_id);
    perform private.require_results_unpublished(p_recruitment_id);
    return;
  end if;
  if not private.can_view_application(p_application_id) then
    raise exception '이 지원서에 질문을 더할 권한이 없습니다.' using errcode = '42501';
  end if;
  v_app := private.lock_interview_application(p_application_id);
  if v_app.recruitment_id <> p_recruitment_id then
    raise exception '이 공고의 지원서가 아닙니다.' using errcode = '22023';
  end if;
end;
$$;

create or replace function public.import_recruitment_interview_questions(p_recruitment_id uuid, p_source_id uuid)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  perform private.require_results_unpublished(p_recruitment_id);
  with src as (
    select q.label, q.sort_order, q.created_at, nd.id as department_id
    from public.recruitment_interview_questions q
    left join public.recruitment_departments sd on sd.id = q.department_id
    left join public.recruitment_departments nd on nd.recruitment_id = p_recruitment_id and nd.name = sd.name
    where q.recruitment_id = p_source_id and p_source_id <> p_recruitment_id and q.application_id is null
      and (q.department_id is null or nd.id is not null)
      and not exists (
        select 1 from public.recruitment_interview_questions e
        where e.recruitment_id = p_recruitment_id and e.application_id is null
          and e.department_id is not distinct from nd.id and e.label = q.label
      )
  )
  insert into public.recruitment_interview_questions (recruitment_id, department_id, label, sort_order)
  select p_recruitment_id, department_id, label,
    coalesce((
      select max(e.sort_order) from public.recruitment_interview_questions e
      where e.recruitment_id = p_recruitment_id and e.application_id is null
        and e.department_id is not distinct from src.department_id
    ), -1) + row_number() over (partition by department_id order by sort_order, created_at)
  from src;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;


create or replace function public.set_recruitment_result(p_application_id uuid, p_result public.recruitment_result, p_department_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  perform private.require_recruitment_manager();
  select * into v_app from public.recruitment_applications where id = p_application_id;
  if not found or v_app.status <> 'SUBMITTED' then
    raise exception '제출된 지원서가 아닙니다.' using errcode = '55000';
  end if;
  perform private.require_results_unpublished(v_app.recruitment_id);
  if p_result is null then
    delete from public.recruitment_results where application_id = p_application_id;
    return;
  end if;
  if p_result = 'PASSED' and not exists (
    select 1 from public.recruitment_departments where id = p_department_id and recruitment_id = v_app.recruitment_id
  ) then
    raise exception '합격할 모집 국을 골라 주세요.' using errcode = '22023';
  end if;
  insert into public.recruitment_results (application_id, recruitment_id, result, department_id, decided_by)
  values (p_application_id, v_app.recruitment_id, p_result,
    case when p_result = 'PASSED' then p_department_id end, (select auth.uid()))
  on conflict (application_id) do update
    set result = excluded.result, department_id = excluded.department_id,
        decided_by = excluded.decided_by, decided_at = now();
end;
$$;
