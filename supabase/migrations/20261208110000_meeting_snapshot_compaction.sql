-- 회의록 본문 Snapshot 자동 저장 (20261109140000_meetings.sql의 "주기적 Snapshot 압축 없음" shortcut 해소)
-- 문제: 화면을 열 때마다 최신 Snapshot 뒤의 Update를 전부 읽어 합친다. 오래 편집한 회의록은 수천 개가 되어 느려진다.
-- 해결: 서버가 합친 상태를 새 Snapshot으로 저장하면 다음부터는 그 뒤 Update만 읽는다.
-- 오래된 Update는 지우지 않는다. 편집자별 수정량(edit-stats)이 전체 Update를 세고, 오래 열어 둔 창은
-- 자기 순번 뒤의 Update를 읽어 따라잡기 때문이다.
-- 상태 내용은 DB가 검증할 수 없으므로 본문을 고칠 수 있는 사람(편집자·작성 중)만 저장하게 한다.
-- 편집자는 이미 Update로 본문을 마음대로 바꿀 수 있으므로 새로 생기는 권한은 없다.

create function public.save_meeting_snapshot(
  p_meeting_id uuid,
  p_state bytea,
  p_state_vector bytea,
  p_last_sequence_no bigint
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_meeting public.meeting_minutes%rowtype := private.lock_visible_meeting(p_meeting_id);
  v_last bigint;
begin
  if v_meeting.status <> 'DRAFT' then
    raise exception '확정되었거나 보관된 회의록은 고칠 수 없습니다.' using errcode = '55000';
  end if;
  if not private.can_edit_meeting(p_meeting_id) then
    raise exception '이 회의록을 편집할 권한이 없습니다.' using errcode = '42501';
  end if;
  if p_state is null or p_state_vector is null or p_last_sequence_no is null
     or p_last_sequence_no > v_meeting.crdt_seq then
    raise exception '저장할 수 없는 Snapshot입니다.' using errcode = '22023';
  end if;

  select max(s.last_sequence_no) into v_last
  from public.meeting_crdt_snapshots s
  where s.meeting_id = p_meeting_id;
  -- 두 사람이 동시에 열어 같은 Snapshot을 만들면 늦은 쪽은 할 일이 없다
  if p_last_sequence_no <= coalesce(v_last, 0) then
    return;
  end if;

  insert into public.meeting_crdt_snapshots (meeting_id, state_bytes, state_vector, snapshot_version, last_sequence_no)
  select p_meeting_id, p_state, p_state_vector, coalesce(max(s.snapshot_version), 0) + 1, p_last_sequence_no
  from public.meeting_crdt_snapshots s
  where s.meeting_id = p_meeting_id;
end;
$$;

revoke execute on function public.save_meeting_snapshot(uuid, bytea, bytea, bigint) from public, anon;
grant execute on function public.save_meeting_snapshot(uuid, bytea, bytea, bigint) to authenticated;
