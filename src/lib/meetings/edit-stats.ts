// 많이 고친 사람이 위로: 저장한 양(DB 함수 meeting_edit_amounts)으로 정렬, 같으면 원래 순서
export function byEditAmount<T>(ids: T[], amounts: Map<T, number>): T[] {
  return ids.map((id, i) => ({ id, i })).sort((a, b) => (amounts.get(b.id) ?? 0) - (amounts.get(a.id) ?? 0) || a.i - b.i).map((x) => x.id);
}
