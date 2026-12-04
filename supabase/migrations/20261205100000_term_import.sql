-- 지난 기수 불러오기(사용 피드백): 기수를 넘긴 뒤 새 회장단이 바로 전 기수의 틀을 복사해 온다.
--   부서(재무 담당 표시 포함)·직책·회의록 템플릿·카드뉴스 틀·재무 양식(최신 판)·가이드라인.
--   원본은 그대로 두고 복사한다. 지금 기수에 같은 이름이 있으면 건너뛰므로 여러 번 눌러도 겹치지 않는다.
--   파일(카드뉴스 배경·글꼴, 재무 양식 .xlsx)은 경로의 기수 폴더만 바꾼 새 경로를 DB에 적고,
--   실제 파일 복사는 앱이 저장소 copy로 한다. 그래서 지금 회장단이 바로 전 기수의 그 파일만 읽을 수 있게 한다.
--   가이드라인 본문은 Yjs 상태라 앱이 합쳐서 create_guide·create_council_guide로 만든다.

-- 바로 전 기수: 지금 기수로 넘어온 기록의 출발 기수
create function private.previous_term_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select from_term_id from public.term_transitions
  where to_term_id = private.active_term_id()
  order by created_at desc
  limit 1
$$;
revoke all on function private.previous_term_id() from public;
grant execute on function private.previous_term_id() to authenticated;

create function private.require_import_source()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from uuid := private.previous_term_id();
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '현재 기수 회장단만 불러올 수 있습니다.' using errcode = '42501';
  end if;
  if v_from is null then
    raise exception '불러올 지난 기수가 없습니다.' using errcode = '55000';
  end if;
  return v_from;
end;
$$;
revoke all on function private.require_import_source() from public;

-- 파일 복사를 위해 지금 회장단이 바로 전 기수의 카드뉴스 파일과 재무 양식 파일만 읽는다(재무 문서는 아니다)
create policy "card assets: current executives read previous term"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'card-assets'
    and private.term_id_from_path(name) = private.previous_term_id()
    and private.is_executive(private.active_term_id())
  );

-- 재무 양식 행은 RLS로 가려져 있어 정의자 권한 함수로 확인한다
create function private.is_previous_term_form_file(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.finance_form_versions v
    join public.finance_forms f on f.id = v.form_id
    where v.file_path = p_name and f.term_id = private.previous_term_id()
  )
$$;
revoke all on function private.is_previous_term_form_file(text) from public;
grant execute on function private.is_previous_term_form_file(text) to authenticated;

create policy "finance files: current executives read previous term forms"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'finance-files'
    and private.is_executive(private.active_term_id())
    and private.is_previous_term_form_file(name)
  );

-- 넘길 때 담당 국 이름을 남겨, 나중에 부서를 불러오면 같은 이름 국으로 다시 잇는다
alter table public.suggestions add column previous_department_name text;

-- 건의를 옮길 때 previous_department_name을 남긴다. 나머지는 20261204110000과 같다
create or replace function public.transition_term(p_confirm_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from public.terms%rowtype;
  v_to public.terms%rowtype;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_moved integer;
begin
  perform private.require_current_executive();
  -- 동시에 두 번 누르는 것을 막는다
  select * into v_from from public.terms where id = private.active_term_id() for update;
  select * into v_to from public.terms where id = private.next_term_id() for update;
  if v_to.id is null then
    raise exception '준비 중인 다음 기수가 없습니다.' using errcode = '55000';
  end if;
  if trim(coalesce(p_confirm_name, '')) <> v_to.name then
    raise exception '확인을 위해 다음 기수 이름을 정확히 입력해 주세요.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.approved_council_accounts where term_id = v_to.id and role = 'EXECUTIVE' and is_active) then
    raise exception '차기 회장단을 한 명 이상 등록해야 넘길 수 있습니다.' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.memberships m
    where m.term_id = v_from.id and m.role = 'EXECUTIVE' and m.is_active
      and not exists (select 1 from public.term_transition_approvals ap where ap.term_id = v_to.id and ap.user_id = m.user_id)
  ) then
    raise exception '현재 회장단 전원이 동의해야 넘길 수 있습니다.' using errcode = '55000';
  end if;

  -- 처리 안 된 건의를 새 기수로. 담당 국은 같은 이름의 국으로 다시 잇고(없으면 비움), 담당자는 비운다
  update public.suggestions s
    set term_id = v_to.id,
        assigned_department_id = (
          select nd.id from public.departments od
          join public.departments nd on nd.term_id = v_to.id and nd.name = od.name
          where od.id = s.assigned_department_id),
        assigned_user_id = null,
        previous_department_name = (select od.name from public.departments od where od.id = s.assigned_department_id)
  where s.term_id = v_from.id and s.status in ('RECEIVED', 'IN_REVIEW');
  get diagnostics v_moved = row_count;

  update public.terms set status = 'CLOSED', ends_on = greatest(v_today, coalesce(starts_on, v_today)) where id = v_from.id;
  update public.terms set status = 'ACTIVE', starts_on = v_today where id = v_to.id;

  -- 이미 가입한 사람의 차기 승인은 바로 소속으로 만든다(아직 가입 전이면 처음 로그인할 때 만들어진다)
  with activated as (
    update public.approved_council_accounts a
      set activated_user_id = p.id, activated_at = now()
    from public.profiles p
    where a.term_id = v_to.id and a.is_active and a.activated_user_id is null and p.email = a.email
    returning a.*
  )
  insert into public.memberships (term_id, user_id, role, department_id, position_id, approved_account_id)
  select term_id, activated_user_id, role, department_id, position_id, id from activated
  on conflict do nothing;

  update public.site_settings set council_generation = v_to.generation where id and v_to.generation is not null;
  insert into public.term_transitions (from_term_id, to_term_id, from_generation, to_generation, moved_suggestions, transitioned_by)
  values (v_from.id, v_to.id, v_from.generation, v_to.generation, v_moved, (select auth.uid()));
  delete from public.term_transition_approvals where term_id = v_to.id;
  return v_to.id;
end;
$$;

-- p_parts: 'org'(부서·직책), 'meeting_templates', 'card_templates', 'finance_forms' 중 고른 것.
-- 돌려주는 값: 고른 것별 복사한 개수와, 앱이 복사할 파일 목록 [{bucket, from, to}]
create function public.import_previous_term(p_parts text[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from uuid := private.require_import_source();
  v_to uuid := private.active_term_id();
  v_user uuid := (select auth.uid());
  v_old_prefix text;
  v_new_prefix text;
  v_counts jsonb := '{}';
  v_files jsonb := '[]';
  v_n integer;
  v_form record;
  v_new_form uuid;
begin
  v_old_prefix := v_from::text || '/';
  v_new_prefix := v_to::text || '/';

  if 'org' = any (p_parts) then
    insert into public.departments (term_id, name, sort_order, is_active)
    select v_to, d.name, d.sort_order, d.is_active
    from public.departments d
    where d.term_id = v_from
      and not exists (select 1 from public.departments n where n.term_id = v_to and n.name = d.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('departments', v_n);
    -- 재무 담당 표시: 지금 기수에 아직 없을 때만 같은 이름 부서에 옮긴다
    if not exists (select 1 from public.departments where term_id = v_to and is_finance) then
      update public.departments n set is_finance = true
      from public.departments d
      where d.term_id = v_from and d.is_finance and n.term_id = v_to and n.name = d.name;
    end if;
    -- 넘기면서 담당 국이 비워진 건의는 이제 생긴 같은 이름 국으로 다시 잇는다
    update public.suggestions s
      set assigned_department_id = n.id, previous_department_name = null
    from public.departments n
    where s.term_id = v_to and s.assigned_department_id is null
      and n.term_id = v_to and n.name = s.previous_department_name;

    insert into public.positions (term_id, name, sort_order, is_active)
    select v_to, p.name, p.sort_order, p.is_active
    from public.positions p
    where p.term_id = v_from
      and not exists (select 1 from public.positions n where n.term_id = v_to and n.name = p.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('positions', v_n);
  end if;

  if 'meeting_templates' = any (p_parts) then
    insert into public.meeting_templates (term_id, name, blocks, is_active, created_by)
    select v_to, t.name, t.blocks, t.is_active, v_user
    from public.meeting_templates t
    where t.term_id = v_from
      and not exists (select 1 from public.meeting_templates n where n.term_id = v_to and n.name = t.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('meeting_templates', v_n);
  end if;

  if 'card_templates' = any (p_parts) then
    -- 파일 경로는 "<기수>/<uuid>.<확장자>"라 기수 폴더만 바꾸면 겹치지 않는 새 경로가 된다
    with copied as (
      insert into public.card_templates (term_id, name, width, height, background_color, background_path, font_path, layouts, created_by)
      select v_to, t.name, t.width, t.height, t.background_color,
        replace(t.background_path, v_old_prefix, v_new_prefix),
        replace(t.font_path, v_old_prefix, v_new_prefix),
        replace(t.layouts::text, v_old_prefix, v_new_prefix)::jsonb,
        v_user
      from public.card_templates t
      where t.term_id = v_from
        and not exists (select 1 from public.card_templates n where n.term_id = v_to and n.name = t.name)
      returning background_path, font_path, layouts
    ), paths as (
      select background_path as path from copied
      union select font_path from copied
      union select l ->> 'backgroundPath' from copied, jsonb_array_elements(copied.layouts) l
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'bucket', 'card-assets', 'from', replace(path, v_new_prefix, v_old_prefix), 'to', path)), '[]'),
      (select count(*) from copied)
    into v_files, v_n
    from paths
    where path like v_new_prefix || '%';
    v_counts := v_counts || jsonb_build_object('card_templates', v_n);
  end if;

  if 'finance_forms' = any (p_parts) then
    v_n := 0;
    for v_form in
      select f.name, f.sensitive, v.file_path, v.file_name
      from public.finance_forms f
      join lateral (
        select file_path, file_name from public.finance_form_versions
        where form_id = f.id order by version desc limit 1
      ) v on true
      where f.term_id = v_from
        and not exists (select 1 from public.finance_forms n where n.term_id = v_to and n.name = f.name)
    loop
      insert into public.finance_forms (term_id, name, sensitive, created_by)
      values (v_to, v_form.name, v_form.sensitive, v_user)
      returning id into v_new_form;
      insert into public.finance_form_versions (form_id, version, file_path, file_name, uploaded_by)
      values (v_new_form, 1, replace(v_form.file_path, v_old_prefix, v_new_prefix), v_form.file_name, v_user);
      v_files := v_files || jsonb_build_object(
        'bucket', 'finance-files', 'from', v_form.file_path, 'to', replace(v_form.file_path, v_old_prefix, v_new_prefix));
      v_n := v_n + 1;
    end loop;
    v_counts := v_counts || jsonb_build_object('finance_forms', v_n);
  end if;

  return jsonb_build_object('counts', v_counts, 'files', v_files);
end;
$$;

-- 가이드라인 원본: 바로 전 기수의 국별·학생회 전체 가이드 중 지금 기수에 같은 제목이 없는 것.
-- 본문은 마지막 Snapshot과 그 뒤 Update를 그대로 돌려주고, 합치는 것은 앱이 한다.
create function public.previous_term_guides()
returns table (
  id uuid,
  title text,
  tags text[],
  department_name text,
  is_council_guide boolean,
  snapshot bytea,
  updates bytea[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from uuid := private.require_import_source();
  v_to uuid := private.active_term_id();
begin
  return query
  select m.id, m.title, m.tags, d.name, m.is_council_guide, s.state_bytes,
    coalesce((
      select array_agg(u.update_bytes order by u.sequence_no)
      from public.meeting_crdt_updates u
      where u.meeting_id = m.id and u.sequence_no > s.last_sequence_no
    ), '{}')
  from public.meeting_minutes m
  left join public.departments d on d.id = m.guide_department_id
  join lateral (
    select state_bytes, last_sequence_no from public.meeting_crdt_snapshots
    where meeting_id = m.id order by snapshot_version desc limit 1
  ) s on true
  where m.term_id = v_from
    and m.kind = 'PAGE'
    and (m.guide_department_id is not null or m.is_council_guide)
    and not exists (
      select 1 from public.meeting_minutes n
      where n.term_id = v_to and n.kind = 'PAGE' and n.title = m.title
        and (n.guide_department_id is not null or n.is_council_guide)
    )
  order by m.is_council_guide desc, d.sort_order, m.title;
end;
$$;

-- 불러오기 화면에 보여 줄 바로 전 기수와 항목별 개수
create function public.previous_term_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from uuid := private.previous_term_id();
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '현재 기수 회장단만 볼 수 있습니다.' using errcode = '42501';
  end if;
  if v_from is null then
    return null;
  end if;
  return jsonb_build_object(
    'name', (select name from public.terms where id = v_from),
    'departments', (select count(*) from public.departments where term_id = v_from),
    'positions', (select count(*) from public.positions where term_id = v_from),
    'meeting_templates', (select count(*) from public.meeting_templates where term_id = v_from),
    'card_templates', (select count(*) from public.card_templates where term_id = v_from),
    'finance_forms', (select count(*) from public.finance_forms where term_id = v_from),
    'guides', (select count(*) from public.meeting_minutes
      where term_id = v_from and kind = 'PAGE' and (guide_department_id is not null or is_council_guide))
  );
end;
$$;

revoke execute on function public.import_previous_term(text[]), public.previous_term_guides(), public.previous_term_summary() from public, anon;
grant execute on function public.import_previous_term(text[]), public.previous_term_guides(), public.previous_term_summary() to authenticated;
