import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { editStats } from "./edit-stats";
import { fromBytea } from "./labels";
import { mergedState } from "./ydoc";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

// 최신 Snapshot + 그 뒤 Update를 합친 현재 본문 상태(기획서 6.5절 5번). 읽기 권한은 RLS가 정한다.
// 반환값 lastSeq는 합친 상태에 들어 있는 마지막 순번이다.
export async function fetchMeetingState(supabase: ServerClient, meetingId: string) {
  const { data: snapshot, error } = await supabase
    .from("meeting_crdt_snapshots")
    .select("state_bytes, last_sequence_no")
    .eq("meeting_id", meetingId)
    .order("snapshot_version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !snapshot) throw new Error("회의록 본문을 불러오지 못했습니다.", { cause: error });

  // 한 번에 돌려주는 행 수에 한도가 있어 순번 순으로 나눠 읽는다
  const updates: Uint8Array[] = [];
  let lastSeq = snapshot.last_sequence_no;
  for (;;) {
    const { data, error: updateError } = await supabase
      .from("meeting_crdt_updates")
      .select("sequence_no, update_bytes")
      .eq("meeting_id", meetingId)
      .gt("sequence_no", lastSeq)
      .order("sequence_no")
      .limit(500);
    if (updateError) throw new Error("회의록 본문을 불러오지 못했습니다.", { cause: updateError });
    for (const row of data) updates.push(fromBytea(row.update_bytes));
    if (data.length > 0) lastSeq = data[data.length - 1].sequence_no;
    if (data.length < 500) break;
  }

  const merged = mergedState(fromBytea(snapshot.state_bytes), updates);
  // 쌓인 Update가 많으면 합친 상태를 새 Snapshot으로 남겨 다음 열기를 빠르게 한다.
  // 편집자가 아니거나 확정된 회의록이면 DB가 거부하는데, 보기에는 영향이 없으므로 결과를 무시한다.
  if (updates.length >= SNAPSHOT_AFTER_UPDATES) {
    await supabase.rpc("save_meeting_snapshot", {
      p_meeting_id: meetingId,
      p_state: merged.state,
      p_state_vector: merged.vector,
      p_last_sequence_no: lastSeq,
    });
  }
  return { ...merged, lastSeq };
}

const SNAPSHOT_AFTER_UPDATES = 200;

// 편집자별 수정량: 저장된 Update 전체를 보낸 사람별로 센다(읽기 권한은 RLS)
export async function fetchEditStats(supabase: ServerClient, meetingId: string) {
  const rows: { actor: string; update: Uint8Array }[] = [];
  let lastSeq = 0;
  for (;;) {
    const { data, error } = await supabase
      .from("meeting_crdt_updates")
      .select("sequence_no, actor_id, update_bytes")
      .eq("meeting_id", meetingId)
      .gt("sequence_no", lastSeq)
      .order("sequence_no")
      .limit(500);
    if (error) throw new Error("수정량을 불러오지 못했습니다.", { cause: error });
    for (const r of data) rows.push({ actor: r.actor_id, update: fromBytea(r.update_bytes) });
    if (data.length > 0) lastSeq = data[data.length - 1].sequence_no;
    if (data.length < 500) break;
  }
  return editStats(rows);
}
