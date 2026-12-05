"use client";

import { useEffect, useRef } from "react";

// 지원서 칸에 적은 내용을 이 브라우저에 임시 저장한다(창을 닫아도 남게). 서버에는 보내지 않는다.
// version이 바뀌면(제출해서 지원서가 새로 저장되면) 예전 임시 저장은 버린다.
export function FormDraft({
  storageKey,
  version,
}: {
  storageKey: string;
  version: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const fields = () =>
      [...form.elements].filter(
        (
          el,
        ): el is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
          "name" in el &&
          !!el.name &&
          (el as HTMLInputElement).type !== "hidden",
      );
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as {
        v: string;
        data: [string, string][];
      } | null;
      if (saved && saved.v === version && saved.data.some(([, val]) => val)) {
        const values = new Map<string, string[]>();
        for (const [k, val] of saved.data)
          values.set(k, [...(values.get(k) ?? []), val]);
        for (const el of fields()) {
          const got = values.get(el.name);
          if (!got) continue;
          if (
            el instanceof HTMLInputElement &&
            (el.type === "checkbox" || el.type === "radio")
          )
            el.checked = got.includes(el.value);
          else el.value = got[0];
        }
        // 불러온 사실을 알린다(상태 대신 DOM에 직접 써서 다시 그리지 않는다)
        if (ref.current) {
          ref.current.textContent =
            "작성 중이던 내용을 불러왔습니다. 제출해야 지원이 완료됩니다.";
          ref.current.className = "block text-sm text-accent";
        }
      } else if (saved) localStorage.removeItem(storageKey);
    } catch {
      localStorage.removeItem(storageKey);
    }
    const save = () => {
      const data = [...new FormData(form).entries()]
        .filter(
          ([k, v]) =>
            typeof v === "string" && fields().some((el) => el.name === k),
        )
        .map(([k, v]) => [k, v as string]);
      try {
        localStorage.setItem(storageKey, JSON.stringify({ v: version, data }));
      } catch {
        // 저장 공간이 없으면 임시 저장만 건너뛴다
      }
    };
    form.addEventListener("input", save);
    form.addEventListener("change", save);
    return () => {
      form.removeEventListener("input", save);
      form.removeEventListener("change", save);
    };
  }, [storageKey, version]);

  return <span ref={ref} role="status" className="sr-only" />;
}
