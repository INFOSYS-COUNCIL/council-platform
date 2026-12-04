"use client";

import { useEffect, useRef, useState } from "react";
import { initialActionState } from "@/lib/actions/result";
import { saveInterviewNote } from "../../actions";

// 면접 기록 칸. 입력을 멈추면 잠시 뒤, 칸을 떠나면 바로 저장한다(저장 버튼 없음)
export function NoteField({
  applicationId,
  questionId,
  label,
  initial,
  savedAt,
}: {
  applicationId: string;
  questionId: string;
  label: string;
  initial: string;
  savedAt: string | null;
}) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    savedAt ? "saved" : "idle",
  );
  const [message, setMessage] = useState("");
  const saved = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = `note-${questionId}`;

  async function save(next: string) {
    if (timer.current) clearTimeout(timer.current);
    if (next.trim() === saved.current.trim()) return;
    setStatus("saving");
    const data = new FormData();
    data.set("applicationId", applicationId);
    data.set("questionId", questionId);
    data.set("body", next);
    const result = await saveInterviewNote(initialActionState, data);
    if (result.status === "error") {
      setStatus("error");
      setMessage(result.message);
      return;
    }
    saved.current = next;
    setStatus("saved");
  }

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        rows={3}
        maxLength={2000}
        placeholder="면접 중 답변·인상을 적습니다. 자동으로 저장됩니다."
        onChange={(e) => {
          setValue(e.target.value);
          setStatus("idle");
          if (timer.current) clearTimeout(timer.current);
          const next = e.target.value;
          timer.current = setTimeout(() => void save(next), 1000);
        }}
        onBlur={() => void save(value)}
        className="w-full rounded-lg border border-zinc-300 bg-surface px-3 py-2 text-sm leading-relaxed dark:border-zinc-700"
      />
      <p
        aria-live="polite"
        className={`text-xs ${status === "error" ? "text-danger" : "text-muted"}`}
      >
        {status === "saving"
          ? "저장 중…"
          : status === "saved"
            ? "저장됨"
            : status === "error"
              ? message
              : " "}
      </p>
    </div>
  );
}
