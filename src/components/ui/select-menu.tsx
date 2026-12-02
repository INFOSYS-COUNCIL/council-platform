"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { Icon, type IconName } from "./icon";
import { FOCUS_RING } from "./link-button";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function ViewSelect({
  label,
  value,
  options,
  icon = "sort",
}: {
  label: string;
  value: string;
  icon?: IconName;
  options: readonly { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <SelectMenu
      label={label}
      value={value}
      icon={icon}
      options={options}
      disabled={pending}
      onChange={(next) => {
        const option = options.find((item) => item.value === next);
        if (option)
          startTransition(() => router.replace(option.href, { scroll: false }));
      }}
    />
  );
}

export function SelectMenu({
  label,
  value,
  options,
  onChange,
  icon = "filter",
  disabled = false,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  icon?: IconName;
  disabled?: boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const selected = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const open = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(Math.max(r.width, 190), window.innerWidth - 24);
    const below = window.innerHeight - r.bottom;
    setPosition({
      position: "fixed",
      width,
      left: Math.max(12, Math.min(r.left, window.innerWidth - width - 12)),
      ...(below >= 220 || below >= r.top
        ? { top: r.bottom + 6, maxHeight: Math.min(280, below - 18) }
        : {
            bottom: window.innerHeight - r.top + 6,
            maxHeight: Math.min(280, r.top - 18),
          }),
    });
  };
  useEffect(() => {
    if (!position) return;
    list.current
      ?.querySelectorAll<HTMLButtonElement>("[role=option]")
      [selected]?.focus();
    const outside = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setPosition(null);
    };
    const close = (e: Event) => {
      if (!list.current?.contains(e.target as Node)) setPosition(null);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [position, selected]);
  return (
    <div ref={ref}>
      <button
        ref={button}
        type="button"
        disabled={disabled}
        aria-label={`${label}: ${options[selected]?.label ?? "선택"}`}
        aria-haspopup="listbox"
        aria-expanded={!!position}
        aria-controls={position ? id : undefined}
        onClick={() => (position ? setPosition(null) : open())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            open();
          }
        }}
        className={`text-action inline-flex min-h-11 items-center gap-2 px-3 text-sm font-semibold text-muted disabled:opacity-50 ${FOCUS_RING}`}
      >
        <Icon name={icon} />
        <span>{options[selected]?.label ?? "선택"}</span>
        <span aria-hidden="true" className="ml-3 text-muted">
          ⌄
        </span>
      </button>
      {position && (
        <div
          ref={list}
          id={id}
          role="listbox"
          aria-label={label}
          style={position}
          onKeyDown={(e) => {
            const buttons = [
              ...(list.current?.querySelectorAll<HTMLButtonElement>(
                "[role=option]",
              ) ?? []),
            ];
            const index = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? buttons.length - 1
                    : (index +
                        (e.key === "ArrowDown" ? 1 : -1) +
                        buttons.length) %
                      buttons.length;
              buttons[next]?.focus();
            } else if (e.key === "Escape") {
              e.preventDefault();
              setPosition(null);
              button.current?.focus();
            } else if (e.key === "Tab") {
              setPosition(null);
              button.current?.focus();
            }
          }}
          className="z-100 overflow-y-auto rounded-xl border border-zinc-200 bg-surface p-1.5 shadow-xl dark:border-zinc-700"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={value === option.value}
              onClick={() => {
                onChange(option.value);
                setPosition(null);
                button.current?.focus();
              }}
              className={`text-action flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ${FOCUS_RING} ${value === option.value ? "font-semibold text-accent" : "text-muted"}`}
            >
              <span>{option.label}</span>
              {value === option.value && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
