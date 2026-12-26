"use client";

import { useEffect, useRef, useState } from "react";
import { EditorPanel } from "@/components/cards/editor-panel";
import { CardStage } from "@/components/cards/card-stage";
import { ElementPanel } from "@/components/cards/element-panel";
import { SlideThumb } from "@/components/cards/slide-thumb";
import { Button } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog-button";
import { ManageMenu } from "@/components/ui/manage-menu";
import { SelectMenu } from "@/components/ui/select-menu";
import { Alert } from "@/components/ui/alert";
import { useUndoable, useUndoKeys } from "@/lib/cards/history";
import {
  GRID_SIZES,
  moveLayer,
  newId,
  newSlide,
  slideElements,
  type CardElement,
  type CardSlide,
  type CardTemplate,
  type LayerMove,
} from "@/lib/cards/model";
import {
  exportPages,
  layoutFrame,
  type ExportFormat,
} from "@/lib/cards/render";
import { useTemplateAssets } from "@/lib/cards/use-assets";
import { saveCard } from "../actions";

const BTN =
  "text-action text-muted inline-flex min-h-12 items-center justify-center gap-2 px-4 py-2 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";
const PRIMARY =
  "text-action text-action-primary inline-flex min-h-12 items-center justify-center gap-2 px-4 py-2 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";

// 카드뉴스 편집기: 틀의 장 모양(템플릿)으로 페이지를 더하고, 고칠 수 있는 칸의 글·크기·색·위치·순서를 바꾼 뒤 PNG·JPEG·PDF로 내려받는다.
// 틀에 고정된 요소(상단 문구 등)는 고를 수 없고 항상 지금 틀 모양을 따른다. 페이지에서 고친 내용은 이 카드뉴스에만 저장된다.
export function CardEditor({
  cardId,
  initialTitle,
  initialSlides,
  template,
  canEdit,
}: {
  cardId: string;
  initialTitle: string;
  initialSlides: CardSlide[];
  template: CardTemplate;
  canEdit: boolean;
}) {
  const [title, setTitle] = useState(initialTitle);
  const history = useUndoable(initialSlides);
  const slides = history.value;
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    tone: "info" | "error";
    text: string;
  } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [range, setRange] = useState<"one" | "all">("all");
  const [grid, setGrid] = useState(0);
  const [picking, setPicking] = useState(false);
  const assetsFor = useTemplateAssets(template);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  // 복사해 둔 요소나 페이지(Ctrl+C → Ctrl+V)
  const clipboard = useRef<
    | { kind: "element"; element: CardElement }
    | { kind: "page"; slide: CardSlide }
    | null
  >(null);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const undo = () => {
    history.undo();
    setDirty(true);
  };
  const redo = () => {
    history.redo();
    setDirty(true);
  };
  useUndoKeys(undo, redo);

  const at = Math.min(index, slides.length - 1);
  const slide = slides[at];
  const layoutOf = (s: CardSlide) =>
    template.layouts.find((l) => l.id === s.layoutId);
  const elements = slide ? slideElements(slide, template.layouts) : [];
  const selected = elements.find((e) => e.id === selectedId);

  const edit = (update: (prev: CardSlide[]) => CardSlide[], key?: string) => {
    history.set(update, key);
    setDirty(true);
  };
  const changeElement = (
    id: string,
    patch: Partial<CardElement>,
    key?: string,
  ) => {
    if (!slide) return;
    const current = elements.find((e) => e.id === id);
    if (!current?.editable) return;
    const updated = { ...current, ...patch };
    edit(
      (prev) =>
        prev.map((s) =>
          s.id === slide.id
            ? {
                ...s,
                elements: s.elements.some((e) => e.id === id)
                  ? s.elements.map((e) => (e.id === id ? updated : e))
                  : [...s.elements, updated],
              }
            : s,
        ),
      key,
    );
  };
  const layer = (move: LayerMove) => {
    if (!slide || !selectedId) return;
    const order = moveLayer(elements, selectedId, move).map((e) => e.id);
    edit((prev) => prev.map((s) => (s.id === slide.id ? { ...s, order } : s)));
  };
  const addSlide = (layoutId: string) => {
    const layout = template.layouts.find((l) => l.id === layoutId);
    if (!layout) return;
    edit((prev) => {
      const next = [...prev];
      next.splice(at + 1, 0, newSlide(layout));
      return next;
    });
    setIndex(at + 1);
    setSelectedId(null);
    setPicking(false);
  };
  const reorderSlide = (from: number, to: number) => {
    if (from === to) return;
    edit((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setIndex(to);
  };
  const duplicateSlide = (source: CardSlide) => {
    // 고칠 수 있는 칸·붙여 넣은 요소의 id는 장 모양과 이어져 있어 그대로 두고, 페이지 id만 새로 만든다
    edit((prev) => {
      const next = [...prev];
      next.splice(at + 1, 0, { ...structuredClone(source), id: newId() });
      return next;
    });
    setIndex(at + 1);
    setSelectedId(null);
  };
  const isPasted = (id: string) =>
    !!slide && !layoutOf(slide)?.elements.some((e) => e.id === id);
  const removeElement = (id: string) => {
    if (!slide) return;
    edit((prev) =>
      prev.map((s) =>
        s.id === slide.id
          ? { ...s, elements: s.elements.filter((e) => e.id !== id) }
          : s,
      ),
    );
    setSelectedId(null);
  };

  // Ctrl(⌘)+C·V: 요소를 고른 채면 요소, 아니면 지금 페이지를 복사·붙여 넣기. 글 입력 칸 안에서는 브라우저 복사를 그대로 쓴다
  useEffect(() => {
    if (!canEdit) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.isContentEditable ||
          t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT")
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "c") {
        const el = elements.find((x) => x.id === selectedId);
        if (el)
          clipboard.current = { kind: "element", element: structuredClone(el) };
        else if (slide)
          clipboard.current = { kind: "page", slide: structuredClone(slide) };
        else return;
        setStatus({
          tone: "info",
          text: el
            ? `'${el.label}' 요소를 복사했습니다. Ctrl+V로 붙여 넣으세요.`
            : `${at + 1}페이지를 복사했습니다. Ctrl+V로 붙여 넣으세요.`,
        });
      } else if (k === "v" && clipboard.current) {
        const c = clipboard.current;
        if (c.kind === "page") duplicateSlide(c.slide);
        else if (slide) {
          const el: CardElement = {
            ...structuredClone(c.element),
            id: newId(),
            x: c.element.x + 20,
            y: c.element.y + 20,
            editable: true,
            label: `${c.element.label} 복사`,
          };
          edit((prev) =>
            prev.map((s) =>
              s.id === slide.id ? { ...s, elements: [...s.elements, el] } : s,
            ),
          );
          setSelectedId(el.id);
        }
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const moveSlide = (step: -1 | 1) => {
    const to = at + step;
    if (to < 0 || to >= slides.length) return;
    edit((prev) => {
      const next = [...prev];
      [next[at], next[to]] = [next[to], next[at]];
      return next;
    });
    setIndex(to);
  };
  const removeSlide = () => {
    if (!slide) return;
    edit((prev) => prev.filter((s) => s.id !== slide.id));
    setIndex(Math.max(0, at - 1));
    setSelectedId(null);
  };

  const save = async () => {
    setBusy(true);
    const result = await saveCard({ id: cardId, title, slides });
    setBusy(false);
    if (result.error) setStatus({ tone: "error", text: result.error });
    else {
      setDirty(false);
      setStatus({ tone: "info", text: "저장했습니다." });
    }
  };

  const download = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const numbers = range === "one" ? [at] : slides.map((_, i) => i);
      const pages = numbers.map((i) => {
        const layout = layoutOf(slides[i]);
        return {
          frame: layoutFrame(template, layout),
          elements: slideElements(slides[i], template.layouts),
          assets: assetsFor(layout),
        };
      });
      await exportPages(
        pages,
        format,
        range === "one" ? `${title}-${String(at + 1).padStart(2, "0")}` : title,
        numbers.map((i) => i + 1),
      );
    } catch (e) {
      setStatus({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const currentLayout = slide && layoutOf(slide);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-60 flex-1 space-y-2 text-sm font-medium">
          <span className="block">제목</span>
          <input
            className="w-full rounded-lg border border-border-input bg-surface px-4 py-2 text-sm"
            value={title}
            maxLength={100}
            disabled={!canEdit}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
          />
        </label>
        {canEdit && (
          <button
            type="button"
            className={`text-action ${PRIMARY}`}
            aria-busy={busy} disabled={busy || !dirty}
            onClick={save}
          >
            {busy ? "저장 중…" : dirty ? "저장" : "저장됨"}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        {canEdit && (
          <>
            <Button
              variant="secondary"
              icon="undo"
              aria-label="되돌리기"
              data-tip="되돌리기 (Ctrl+Z)"
              disabled={!history.canUndo}
              onClick={undo}
            />
            <Button
              variant="secondary"
              icon="redo"
              aria-label="다시 하기"
              data-tip="다시 하기 (Ctrl+Shift+Z)"
              disabled={!history.canRedo}
              onClick={redo}
            />
            <SelectMenu
              label="격자 맞추기"
              icon="pages"
              value={String(grid)}
              onChange={(v) => setGrid(Number(v))}
              options={GRID_SIZES.map((g) => ({
                value: String(g),
                label: g ? `격자 ${g}px` : "격자 끄기",
              }))}
            />
          </>
        )}
        <div className="ml-auto">
          <DialogButton label="다운로드" icon="download" kind="dialog">
            <div className="space-y-4">
              <SelectMenu
                label="다운로드 범위"
                value={range}
                onChange={(v) => setRange(v as "one" | "all")}
                options={[
                  { value: "all", label: `전체 페이지 (${slides.length}장)` },
                  { value: "one", label: "현재 페이지만" },
                ]}
              />
              <SelectMenu
                label="파일 형식"
                value={format}
                onChange={(v) => setFormat(v as ExportFormat)}
                options={[
                  { value: "png", label: "PNG" },
                  { value: "jpeg", label: "JPEG" },
                  { value: "pdf", label: "PDF (한 파일)" },
                ]}
              />
              <Button
                icon="download"
                aria-busy={busy} disabled={busy || slides.length === 0}
                onClick={download}
              >
                {busy ? "다운로드 중…" : "다운로드"}
              </Button>
            </div>
          </DialogButton>
        </div>
      </div>

      {status && (
        <Alert tone={status.tone === "error" ? undefined : "info"}>
          {status.text}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[9rem_minmax(0,1fr)_20rem]">
        {/* 페이지 목록: 작은 미리보기를 눌러 이동 */}
        <nav
          aria-label="페이지"
          className="flex gap-2 overflow-x-auto pb-2 lg:max-h-[80vh] lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:pb-0"
        >
          {slides.map((s, i) => {
            const layout = layoutOf(s);
            return (
              <button
                key={s.id}
                type="button"
                draggable={canEdit}
                onDragStart={(e) => {
                  setDragFrom(i);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  if (dragFrom === null) return;
                  e.preventDefault();
                  setDragOver(i);
                }}
                onDragLeave={() => setDragOver((v) => (v === i ? null : v))}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom !== null) reorderSlide(dragFrom, i);
                  setDragFrom(null);
                  setDragOver(null);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setDragOver(null);
                }}
                aria-current={i === at ? "page" : undefined}
                aria-label={`${i + 1}페이지 (${layout?.name ?? "장"})`}
                onClick={() => {
                  setIndex(i);
                  setSelectedId(null);
                }}
                className={`w-24 shrink-0 rounded-lg border-2 p-2 text-left lg:w-full ${dragOver === i && dragFrom !== i ? "border-dashed border-blue-500" : i === at ? "border-accent" : "border-transparent hover:border-border-input"} ${dragFrom === i ? "opacity-40" : ""}`}
              >
                <SlideThumb
                  frame={layoutFrame(template, layout)}
                  elements={slideElements(s, template.layouts)}
                  assets={assetsFor(layout)}
                  width={128}
                />
                <span className="mt-2 block truncate text-xs tabular-nums">
                  {i + 1}. {layout?.name ?? "장"}
                </span>
              </button>
            );
          })}
          {canEdit && (
            <button
              type="button"
              className={`text-action ${`${BTN} w-24 shrink-0 lg:w-full`}`}
              aria-expanded={picking}
              onClick={() => setPicking((v) => !v)}
            >
              + 페이지
            </button>
          )}
        </nav>

        <div className="min-w-0 space-y-2 rounded-xl bg-zinc-100 p-4 dark:bg-zinc-950 sm:p-4">
          {picking && (
            <section
              aria-label="새 페이지 템플릿 고르기"
              className="space-y-2 rounded-xl border border-zinc-200 bg-surface p-4 dark:border-zinc-800"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">
                  어떤 템플릿으로 새 페이지를 만들까요?
                </p>
                <button
                  type="button"
                  className={`text-action ${BTN}`}
                  onClick={() => setPicking(false)}
                >
                  닫기
                </button>
              </div>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                {template.layouts.map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => addSlide(l.id)}
                      className="w-full rounded-lg border-2 border-transparent p-2 text-left hover:border-accent focus-visible:border-accent"
                    >
                      <SlideThumb
                        frame={layoutFrame(template, l)}
                        elements={l.elements}
                        assets={assetsFor(l)}
                        width={140}
                      />
                      <span className="mt-2 block truncate text-sm font-medium">
                        {l.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {slide ? (
            <>
              {canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-2 text-sm font-semibold tabular-nums">
                    {at + 1} / {slides.length}페이지 ·{" "}
                    {currentLayout?.name ?? "장"}
                  </span>
                  <ManageMenu
                    title="페이지"
                    label="페이지 관리"
                    icon="pages"
                    items={[
                      {
                        key: "forward",
                        label: "앞으로 이동",
                        icon: "arrow-left",
                        disabled: at === 0,
                        onSelect: () => moveSlide(-1),
                      },
                      {
                        key: "back",
                        label: "뒤로 이동",
                        icon: "arrow-right",
                        disabled: at === slides.length - 1,
                        onSelect: () => moveSlide(1),
                      },
                      {
                        key: "duplicate",
                        label: "페이지 복제",
                        icon: "plus",
                        onSelect: () => slide && duplicateSlide(slide),
                      },
                      {
                        key: "delete",
                        label: "페이지 삭제",
                        icon: "trash",
                        danger: true,
                        onSelect: removeSlide,
                      },
                    ]}
                  />
                </div>
              )}
              <CardStage
                frame={layoutFrame(template, currentLayout)}
                assets={assetsFor(currentLayout)}
                elements={elements}
                selectedId={selectedId}
                onSelect={canEdit ? setSelectedId : () => {}}
                onChange={changeElement}
                lockFixed
                grid={grid}
              />
            </>
          ) : (
            <p className="text-sm text-muted">
              페이지가 없습니다. 왼쪽 &lsquo;+ 페이지&rsquo;로 템플릿을 골라
              더해 주세요.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-zinc-200 bg-surface p-4 lg:sticky lg:top-4 lg:max-h-[90vh] lg:self-start lg:overflow-y-auto dark:border-zinc-800">
          {canEdit ? (
            <EditorPanel
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              lockFixed
            >
              <ElementPanel
                template={false}
                element={selected}
                onChange={(patch, key) =>
                  selected && changeElement(selected.id, patch, key)
                }
                onLayer={layer}
                onDelete={
                  selected && isPasted(selected.id)
                    ? () => removeElement(selected.id)
                    : undefined
                }
              />
            </EditorPanel>
          ) : (
            <p className="text-sm text-muted">
              만든 사람이나 국장 이상만 고칠 수 있습니다. 다운로드는 누구나 할
              수 있습니다.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
