-- 카드뉴스 기능 삭제. 틀과 카드뉴스가 모두 지워지고 되돌릴 수 없다.
-- 저장소 파일은 SQL로 지울 수 없어 card-assets 버킷은 대시보드에서 따로 지운다. 정책이 없으면 앱에서는 읽지 못한다.
drop policy "card assets: directors upload" on storage.objects;
drop policy "card assets: term members read" on storage.objects;
drop policy "card assets: uploader delete" on storage.objects;
drop policy "card assets: current executives read previous term" on storage.objects;

-- 이전 기수 불러오기에서 카드뉴스 틀을 뺀다
CREATE OR REPLACE FUNCTION public.previous_term_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    'finance_forms', (select count(*) from public.finance_forms where term_id = v_from),
    'guides', (select count(*) from public.meeting_minutes
      where term_id = v_from and kind = 'PAGE' and (guide_department_id is not null or is_council_guide))
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.import_previous_term(p_parts text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    insert into public.departments (term_id, name, sort_order, is_active, lineage_id)
    select v_to, d.name, d.sort_order, d.is_active, d.lineage_id
    from public.departments d
    where d.term_id = v_from
      and not exists (select 1 from public.departments n where n.term_id = v_to and (n.name = d.name or n.lineage_id = d.lineage_id));
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('departments', v_n);
    -- 재무 담당 표시: 지금 기수에 아직 없을 때만 같은 이름 부서에 옮긴다
    if not exists (select 1 from public.departments where term_id = v_to and is_finance) then
      update public.departments n set is_finance = true
      from public.departments d
      where d.term_id = v_from and d.is_finance and n.term_id = v_to and n.lineage_id = d.lineage_id;
    end if;
    -- 넘기면서 담당 국이 비워진 건의는 이제 생긴 같은 이름 국으로 다시 잇는다
    update public.suggestions s
      set assigned_department_id = n.id, previous_department_name = null
    from public.departments n
    where s.term_id = v_to and s.assigned_department_id is null
      and n.term_id = v_to
      and (n.name = s.previous_department_name or n.lineage_id in (
        select od.lineage_id from public.departments od where od.term_id = v_from and od.name = s.previous_department_name));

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
$function$;

drop function public.save_card_news(uuid, uuid, text, jsonb);
drop function public.delete_card_news(uuid);
drop function public.save_card_template(uuid, uuid, text, integer, integer, text, text, text, jsonb);
drop function public.delete_card_template(uuid);
drop table public.card_news;
drop table public.card_templates;
