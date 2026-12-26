"use client";

import { useEffect, useRef, useState } from "react";
import { CardStage } from "@/components/cards/card-stage";
import { ColorField, ElementPanel } from "@/components/cards/element-panel";
import { Button } from "@/components/ui/button";
import { EditorPanel } from "@/components/cards/editor-panel";
import { ManageMenu } from "@/components/ui/manage-menu";
import { SelectMenu } from "@/components/ui/select-menu";
import { Alert } from "@/components/ui/alert";
import { useUndoable, useUndoKeys } from "@/lib/cards/history";
import {
  boxElement,
  CARD_SIZES,
  GRID_SIZES,
  LAYOUT_PRESETS,
  moveLayer,
  newId,
  presetLayout,
  textElement,
  type CardElement,
  type CardLayout,
  type CardTemplate,
} from "@/lib/cards/model";
import {
  exportPages,
  FONT_ACCEPT,
  IMAGE_ACCEPT,
  layoutFrame,
  uploadAsset,
} from "@/lib/cards/render";
import { useTemplateAssets } from "@/lib/cards/use-assets";
import { saveTemplate } from "../../actions";

const BTN =
  "text-action text-muted inline-flex min-h-12 items-center justify-center gap-2 px-4 py-2 text-sm font-semibold disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";
const INPUT =
  "rounded-lg border border-border-input bg-surface px-4 py-2 text-sm";

// 틀 편집기(국장 이상): 크기·배경색·배경 그림·글꼴 파일과 장 모양(템플릿: 표지·본문·달력 등)마다 배경과 요소 배치를 정한다.
// 요소는 마우스로 끌어 옮기고, 고정 요소(카드뉴스에서 못 고침)와 고칠 수 있는 칸을 나눈다.
export function TemplateEditor({
  termId,
  initial,
  councilName,
}: {
  termId: string;
  initial: CardTemplate;
  councilName: string;
}) {
  const history = useUndoable(initial);
  const t = history.value;
  const [layoutId, setLayoutId] = useState(initial.layouts[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    tone: "info" | "error";
    text: string;
  } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [grid, setGrid] = useState(0);
  const assetsFor = useTemplateAssets(t);
  const clipboard = useRef<CardElement | null>(null);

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

  const edit = (fn: (prev: CardTemplate) => CardTemplate, key?: string) => {
    history.set(fn, key);
    setDirty(true);
  };
  const update = (patch: Partial<CardTemplate>, key?: string) =>
    edit((prev) => ({ ...prev, ...patch }), key);
  const layout = t.layouts.find((l) => l.id === layoutId) ?? t.layouts[0];
  const setLayout = (fn: (l: CardLayout) => CardLayout, key?: string) =>
    edit(
      (prev) => ({
        ...prev,
        layouts: prev.layouts.map((l) => (l.id === layout?.id ? fn(l) : l)),
      }),
      key,
    );
  const changeElement = (
    id: string,
    patch: Partial<CardElement>,
    key?: string,
  ) =>
    setLayout(
      (l) => ({
        ...l,
        elements: l.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }),
      key,
    );
  const addLayout = (l: CardLayout) => {
    edit((prev) => ({ ...prev, layouts: [...prev.layouts, l] }));
    setLayoutId(l.id);
    setSelectedId(null);
  };

  const upload = async (
    file: File | undefined,
    apply: (path: string) => void,
    done: string,
  ) => {
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      apply(await uploadAsset(termId, file));
      setStatus({ tone: "info", text: done });
    } catch (e) {
      setStatus({ tone: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    const result = await saveTemplate({ ...t });
    setBusy(false);
    if (result.error) setStatus({ tone: "error", text: result.error });
    else {
      setDirty(false);
      setStatus({ tone: "info", text: "틀을 저장했습니다." });
    }
  };

  const sizeIndex = CARD_SIZES.findIndex(
    (s) => s.width === t.width && s.height === t.height,
  );
  const selected = layout?.elements.find((e) => e.id === selectedId);

  // Ctrl(⌘)+C·V: 고른 요소를 복사해 지금 템플릿에 붙여 넣는다(다른 템플릿으로 옮겨 붙여도 된다)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const tg = e.target as HTMLElement | null;
      if (
        tg &&
        (tg.isContentEditable ||
          tg.tagName === "INPUT" ||
          tg.tagName === "TEXTAREA" ||
          tg.tagName === "SELECT")
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "c" && selected) {
        clipboard.current = structuredClone(selected);
        setStatus({
          tone: "info",
          text: `'${selected.label}' 요소를 복사했습니다. Ctrl+V로 붙여 넣으세요.`,
        });
      } else if (k === "v" && clipboard.current && layout) {
        const c = clipboard.current;
        const el: CardElement = {
          ...structuredClone(c),
          id: newId(),
          x: c.x + 20,
          y: c.y + 20,
          label: `${c.label} 복사`,
        };
        setLayout((l) => ({ ...l, elements: [...l.elements, el] }));
        setSelectedId(el.id);
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const addElement = (kind: "text" | "box") => {
    const element =
      kind === "text" ? textElement({ label: "새 글" }) : boxElement({});
    setLayout((l) => ({
      ...l,
      elements:
        kind === "box" ? [element, ...l.elements] : [...l.elements, element],
    }));
    setSelectedId(element.id);
  };
  const globalSettings = (
    <>
      <div className="space-y-4">
        <label className="space-y-2 text-sm font-medium">
          <span className="block">틀 이름</span>
          <input
            className={INPUT}
            value={t.name}
            maxLength={60}
            onChange={(e) => update({ name: e.target.value }, "name")}
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          <span className="block">크기</span>
          <select
            className={INPUT}
            value={sizeIndex < 0 ? "" : String(sizeIndex)}
            onChange={(e) => {
              const s = CARD_SIZES[Number(e.target.value)];
              if (s) update({ width: s.width, height: s.height });
            }}
          >
            {sizeIndex < 0 && (
              <option value="">{`${t.width}×${t.height}`}</option>
            )}
            {CARD_SIZES.map((s, i) => (
              <option key={s.label} value={i}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <div className="w-48">
          <ColorField
            label="기본 배경색"
            value={t.background_color}
            onChange={(c) => update({ background_color: c }, "bg")}
          />
        </div>
        <label className={`${BTN} cursor-pointer`}>
          {t.background_path
            ? "기본 배경 그림 바꾸기"
            : "기본 배경 그림 업로드"}
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            className="sr-only"
            disabled={busy}
            onChange={(e) =>
              upload(
                e.target.files?.[0],
                (p) => update({ background_path: p }),
                "배경 그림을 업로드했습니다.",
              )
            }
          />
        </label>
        {t.background_path && (
          <button
            type="button"
            className={`text-action ${BTN}`}
            onClick={() => update({ background_path: null })}
          >
            배경 그림 빼기
          </button>
        )}
        <label className={`${BTN} cursor-pointer`}>
          {t.font_path ? "글꼴 파일 바꾸기" : "글꼴 파일 업로드 (OTF·TTF·WOFF)"}
          <input
            type="file"
            accept={FONT_ACCEPT}
            className="sr-only"
            disabled={busy}
            onChange={(e) =>
              upload(
                e.target.files?.[0],
                (p) => update({ font_path: p }),
                "글꼴을 업로드했습니다. 저장하면 이 틀의 모든 카드뉴스에 쓰입니다.",
              )
            }
          />
        </label>
        {t.font_path && (
          <button
            type="button"
            className={`text-action ${BTN}`}
            onClick={() => update({ font_path: null })}
          >
            기본 글꼴로
          </button>
        )}
      </div>
    </>
  );
  const layoutSettings = layout ? (
    <>
      <div className="space-y-4">
        <label className="space-y-2 text-sm font-medium">
          <span className="block">템플릿 이름</span>
          <input
            className={`${INPUT} w-36`}
            value={layout.name}
            maxLength={20}
            onChange={(e) =>
              setLayout((l) => ({ ...l, name: e.target.value }), "layout-name")
            }
          />
        </label>
        <div className="w-48">
          <ColorField
            label="이 템플릿 배경색"
            value={layout.backgroundColor ?? t.background_color}
            onChange={(c) =>
              setLayout((l) => ({ ...l, backgroundColor: c }), "layout-bg")
            }
          />
        </div>
        <label className={`${BTN} cursor-pointer`}>
          {layout.backgroundPath ? "배경 그림 바꾸기" : "이 템플릿만 배경 그림"}
          <input
            type="file"
            accept={IMAGE_ACCEPT}
            className="sr-only"
            disabled={busy}
            onChange={(e) =>
              upload(
                e.target.files?.[0],
                (p) => setLayout((l) => ({ ...l, backgroundPath: p })),
                "이 템플릿의 배경 그림을 업로드했습니다.",
              )
            }
          />
        </label>
        {(layout.backgroundColor || layout.backgroundPath) && (
          <button
            type="button"
            className={BTN}
            onClick={() =>
              setLayout((l) => ({
                ...l,
                backgroundColor: null,
                backgroundPath: null,
              }))
            }
          >
            틀 기본 배경 따르기
          </button>
        )}
        {t.layouts.length > 1 && (
          <button
            type="button"
            className={`text-action ${`${BTN} text-danger`}`}
            onClick={() => {
              edit((prev) => ({
                ...prev,
                layouts: prev.layouts.filter((l) => l.id !== layout.id),
              }));
              setLayoutId(t.layouts.find((l) => l.id !== layout.id)!.id);
            }}
          >
            이 템플릿 삭제
          </button>
        )}
      </div>
    </>
  ) : null;

  return (
    <div className="space-y-6">
      <div
        className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-surface p-2 dark:border-zinc-800"
        role="toolbar"
        aria-label="템플릿 편집 도구"
      >
        <SelectMenu
          label="템플릿"
          icon="pages"
          value={layout?.id ?? ""}
          onChange={(id) => {
            setLayoutId(id);
            setSelectedId(null);
          }}
          options={t.layouts.map((l) => ({ value: l.id, label: l.name }))}
        />
        <span className="hidden h-6 border-l border-zinc-200 sm:block dark:border-zinc-700" />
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
        <ManageMenu
          title="템플릿 추가"
          label="추가"
          icon="plus"
          items={LAYOUT_PRESETS.map((p) => ({
            key: p,
            label: p + " 템플릿",
            onSelect: () =>
              addLayout(presetLayout(p, t.width, t.height, councilName)),
          }))}
        />
        <div className="ml-auto flex items-center gap-2">
          <ManageMenu
            title="편집 설정"
            label="설정"
            icon="settings"
            items={[
              {
                key: "global",
                label: "틀 설정",
                icon: "settings",
                content: globalSettings,
              },
              ...(layout
                ? [
                    {
                      key: "layout",
                      label: "현재 템플릿 설정",
                      icon: "pages" as const,
                      content: layoutSettings,
                    },
                    {
                      key: "copy",
                      label: "현재 템플릿 복제",
                      icon: "plus" as const,
                      onSelect: () =>
                        addLayout({
                          ...structuredClone(layout),
                          id: newId(),
                          name: layout.name + " 복사",
                          elements: layout.elements.map((e) => ({
                            ...e,
                            id: newId(),
                          })),
                        }),
                    },
                  ]
                : []),
              {
                key: "grid",
                label: "격자 맞추기",
                icon: "pages",
                content: (
                  <SelectMenu
                    label="격자 맞추기"
                    value={String(grid)}
                    onChange={(v) => setGrid(Number(v))}
                    options={GRID_SIZES.map((g) => ({
                      value: String(g),
                      label: g ? g + "px" : "끄기",
                    }))}
                  />
                ),
              },
              {
                key: "download",
                label: "PNG 다운로드",
                icon: "download",
                disabled: !layout,
                onSelect: async () => {
                  if (!layout) return;
                  try {
                    await exportPages(
                      [
                        {
                          frame: layoutFrame(t, layout),
                          elements: layout.elements,
                          assets: assetsFor(layout),
                        },
                      ],
                      "png",
                      t.name + "-" + layout.name,
                      [1],
                    );
                  } catch (e) {
                    setStatus({ tone: "error", text: (e as Error).message });
                  }
                },
              },
            ]}
          />
          <Button icon="save" aria-busy={busy} disabled={busy || !dirty} onClick={save}>
            {busy ? "저장 중…" : dirty ? "저장" : "저장됨"}
          </Button>
        </div>
      </div>

      {status && (
        <Alert tone={status.tone === "error" ? undefined : "info"}>
          {status.text}
        </Alert>
      )}

      {layout && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[52px_minmax(0,1fr)_300px]">
          <div
            className="flex gap-2 rounded-xl border border-zinc-200 bg-surface p-2 lg:flex-col lg:self-start dark:border-zinc-800"
            role="toolbar"
            aria-label="요소 편집 도구"
          >
            <Button
              variant="secondary"
              icon="cursor"
              aria-label="선택 해제"
              data-tip="선택 해제"
              onClick={() => setSelectedId(null)}
            />
            <Button
              variant="secondary"
              icon="text"
              aria-label="글 추가"
              data-tip="글 추가"
              onClick={() => addElement("text")}
            />
            <Button
              variant="secondary"
              icon="square"
              aria-label="상자 추가"
              data-tip="상자 추가"
              onClick={() => addElement("box")}
            />
          </div>
          <div className="min-w-0 rounded-xl bg-zinc-100 p-4 dark:bg-zinc-950 sm:p-4">
            {/* 이 템플릿 설정: 이름·배경 */}

            <CardStage
              frame={layoutFrame(t, layout)}
              assets={assetsFor(layout)}
              elements={layout.elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onChange={changeElement}
              lockFixed={false}
              grid={grid}
            />
          </div>
          <div className="min-w-0 space-y-4 lg:sticky lg:top-4 lg:self-start">
            <div className="rounded-xl border border-zinc-200 bg-surface p-4 lg:max-h-[80vh] lg:overflow-y-auto dark:border-zinc-800">
              <EditorPanel
                elements={layout.elements}
                selectedId={selectedId}
                onSelect={setSelectedId}
              >
                <ElementPanel
                  template
                  element={selected}
                  onChange={(patch, key) =>
                    selected && changeElement(selected.id, patch, key)
                  }
                  onLayer={(move) =>
                    selectedId &&
                    setLayout((l) => ({
                      ...l,
                      elements: moveLayer(l.elements, selectedId, move),
                    }))
                  }
                  onDelete={() => {
                    setLayout((l) => ({
                      ...l,
                      elements: l.elements.filter((e) => e.id !== selectedId),
                    }));
                    setSelectedId(null);
                  }}
                />
              </EditorPanel>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
