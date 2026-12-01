"use client";

import { useId, useState, type ReactNode } from "react";
import type { CardElement } from "@/lib/cards/model";
import { Icon } from "@/components/ui/icon";

export function EditorPanel({
  elements,
  selectedId,
  onSelect,
  lockFixed = false,
  children,
}: {
  elements: CardElement[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  lockFixed?: boolean;
  children: ReactNode;
}) {
  const [tab, setTab] = useState("properties");
  const id = useId();
  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="편집 패널"
        className="flex gap-1 border-b border-zinc-200 pb-2 dark:border-zinc-800"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault();
            const next = tab === "properties" ? "layers" : "properties";
            setTab(next);
            document.getElementById(`${id}-${next}`)?.focus();
          }
        }}
      >
        {[
          ["properties", "속성"],
          ["layers", "레이어"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`${id}-${value}`}
            aria-selected={tab === value}
            aria-controls={`${id}-panel`}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => setTab(value)}
            className="text-action min-h-11 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-accent"
          >
            {label}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`}>
        {tab === "properties" ? (
          children
        ) : (
          <ul aria-label="레이어 목록" className="space-y-1">
            {[...elements].reverse().map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  disabled={lockFixed && !e.editable}
                  aria-pressed={selectedId === e.id}
                  onClick={() => onSelect(e.id)}
                  className="text-action flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <Icon name={e.kind === "text" ? "text" : "square"} />
                  <span className="min-w-0 flex-1 truncate">{e.label}</span>
                  {lockFixed && !e.editable && (
                    <span className="text-xs">고정</span>
                  )}
                </button>
              </li>
            ))}
            {!elements.length && (
              <li className="py-5 text-center text-sm text-muted">
                레이어가 없습니다.
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
