"use client";

import { useState } from "react";
import { normalizeBrandColor } from "@/lib/brand";

// 카드뉴스와 사이트 설정에서 같은 색상 선택·HEX 입력 방식을 쓴다.
export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && normalizeBrandColor(draft) === null;
  return (
    <div className="space-y-1.5 text-sm font-medium">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} 고르기`}
          value={value}
          onChange={(e) => {
            setDraft(null);
            onChange(e.target.value);
          }}
          className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-border-input bg-surface"
        />
        <input
          aria-label={`${label} 헥스 코드`}
          value={draft ?? value}
          maxLength={7}
          pattern="#?[0-9a-fA-F]{6}"
          required
          spellCheck={false}
          aria-invalid={invalid}
          className="h-11 min-w-0 w-full rounded-lg border border-border-input bg-surface px-3 font-mono uppercase focus-visible:outline-2 focus-visible:outline-accent aria-[invalid=true]:border-danger"
          onChange={(e) => {
            setDraft(e.target.value);
            const color = normalizeBrandColor(e.target.value);
            if (color) onChange(color);
          }}
          onBlur={() => setDraft(null)}
        />
      </span>
    </div>
  );
}
