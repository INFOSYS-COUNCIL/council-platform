// 지원서 질문 칸(QuestionFields)의 값을 질문 id → 답으로 모은다. 체크박스(m:)는 고른 값들을 줄바꿈으로 잇는다
export function readAnswers(data: FormData): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const [key, value] of data.entries())
    if (key.startsWith("q:")) answers[key.slice(2)] = String(value);
  for (const key of new Set([...data.keys()].filter((k) => k.startsWith("m:"))))
    answers[key.slice(2)] = data.getAll(key).map(String).join("\n");
  return answers;
}
