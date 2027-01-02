"use client";

import Link from "next/link";
import {
  Fragment,
  useState,
  useTransition,
  ViewTransition,
  type DragEvent,
} from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog-button";
import { SelectField, TextField } from "@/components/ui/form-field";
import { Icon } from "@/components/ui/icon";
import { FOCUS_RING } from "@/components/ui/link-button";
import { ManageMenu } from "@/components/ui/manage-menu";
import { PalettePicker } from "@/components/ui/palette-picker";
import { toast } from "@/components/ui/toaster";
import type { ActionState } from "@/lib/actions/result";
import { canMoveFolder } from "@/lib/pages/labels";
import { scheduleColor } from "@/lib/schedules/colors";
import {
  deleteFolder,
  deletePage,
  moveFolder,
  movePages,
  renameFolder,
  setFolderColor,
} from "./actions";

export type BoardFolder = {
  path: string;
  count: number;
  color: string | null;
  canManage: boolean;
  canColor: boolean;
  canDelete: boolean;
};

export type BoardPage = {
  id: string;
  title: string;
  tags: string[];
  when: string;
  canManage: boolean;
};

type Dragged =
  | { kind: "folder"; path: string }
  | { kind: "pages"; ids: string[] };

const nameOf = (path: string) => path.split("/").at(-1)!;

// 폴더 위치, 폴더 카드, 페이지 목록. 페이지와 폴더를 끌어 폴더 카드나 위쪽 위치 줄에 놓으면 옮겨진다.
// 터치 화면과 키보드에서는 끌기 대신 ⋯ 메뉴의 "옮기기"를 쓴다.
export function FolderBoard({
  tag,
  searching,
  baseQuery,
  allPaths,
  folders,
  pages,
}: {
  tag: string;
  searching: boolean;
  baseQuery: string; // 폴더를 오갈 때 유지할 주소(기수·정렬)
  allPaths: string[];
  folders: BoardFolder[];
  pages: BoardPage[];
}) {
  const [drag, setDrag] = useState<Dragged | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const picked = pages.filter((p) => p.canManage && selected.has(p.id));
  const selectable = !searching && pages.some((p) => p.canManage);

  const href = (path: string) => {
    const p = new URLSearchParams(baseQuery);
    if (path) p.set("tag", path);
    return p.size ? `/pages?${p}` : "/pages";
  };

  const canDrop = (to: string) =>
    drag !== null &&
    (drag.kind === "pages" ? to !== tag : canMoveFolder(drag.path, to));

  // 끌어 놓기는 실수하기 쉬우므로 알림에서 바로 되돌릴 수 있게 한다
  const run = (
    move: () => Promise<ActionState>,
    undo?: () => Promise<ActionState>,
  ) =>
    startTransition(async () => {
      setError("");
      const result = await move().catch(
        (): ActionState => ({
          status: "error",
          message: "옮기지 못했습니다. 다시 시도해 주세요.",
        }),
      );
      if (result.status === "error") setError(result.message);
      else if (result.status === "success")
        toast({
          message: result.message,
          onUndo: undo && (() => run(undo)),
        });
    });

  const drop = (to: string) => {
    if (drag?.kind === "folder") {
      const from = drag.path;
      const target = to ? `${to}/${nameOf(from)}` : nameOf(from);
      run(
        () => moveFolder(from, target),
        () => moveFolder(target, from),
      );
    } else if (drag) {
      const { ids } = drag;
      // 이미 그 폴더에도 들어 있던 페이지는 되돌리면 원래 폴더까지 빠지므로 되돌리기를 주지 않는다
      const inBoth = pages.some((p) => ids.includes(p.id) && p.tags.includes(to));
      run(
        () => movePages(ids, tag, to),
        inBoth ? undefined : () => movePages(ids, to, tag),
      );
    }
    setDrag(null);
    setOver(null);
  };

  const dragProps = (item: Dragged) => ({
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData(
        "text/plain",
        item.kind === "folder" ? item.path : item.ids.join(","),
      );
      setDrag(item);
    },
    onDragEnd: () => {
      setDrag(null);
      setOver(null);
    },
  });

  const dropProps = (to: string) => ({
    onDragOver: (e: DragEvent) => {
      if (!canDrop(to)) return;
      e.preventDefault();
      setOver(to);
    },
    onDragLeave: () => setOver((o) => (o === to ? null : o)),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      if (canDrop(to)) drop(to);
    },
  });
  const dropClass = (to: string) =>
    canDrop(to)
      ? over === to
        ? "outline-2 outline-accent bg-coral-50 dark:bg-zinc-800"
        : "outline-1 outline-dashed outline-zinc-400"
      : "";

  const targets = (allowed: (to: string) => boolean) =>
    [
      { value: "", label: "맨 위 (폴더 없음)" },
      ...allPaths.map((p) => ({ value: p, label: p.replaceAll("/", " > ") })),
    ].filter((o) => allowed(o.value));

  const moveForm = (
    id: string,
    options: { value: string; label: string }[],
    move: (to: string) => Promise<ActionState>,
  ) =>
    options.length ? (
      <ActionForm
        action={(_, form) => move(String(form.get("to") ?? ""))}
        submitLabel="옮기기"
        closeOnSuccess
      >
        <SelectField id={`to-${id}`} name="to" label="옮길 폴더" options={options} />
      </ActionForm>
    ) : (
      <p className="text-sm">옮길 수 있는 다른 폴더가 없습니다. 먼저 폴더를 만들어 주세요.</p>
    );

  const folderMenu = (f: BoardFolder) => [
    ...(f.canManage
      ? [
          {
            key: "rename",
            label: "이름 바꾸기",
            icon: "edit" as const,
            content: (
              <ActionForm action={renameFolder} submitLabel="저장" closeOnSuccess>
                <input type="hidden" name="path" value={f.path} />
                <TextField
                  id={`name-${f.path}`}
                  name="name"
                  label="폴더 이름"
                  required
                  maxLength={50}
                  defaultValue={nameOf(f.path)}
                />
              </ActionForm>
            ),
          },
          {
            key: "move",
            label: "옮기기",
            icon: "folder" as const,
            content: moveForm(
              f.path,
              targets((to) => canMoveFolder(f.path, to)),
              (to) =>
                moveFolder(f.path, to ? `${to}/${nameOf(f.path)}` : nameOf(f.path)),
            ),
          },
        ]
      : []),
    ...(f.canColor
      ? [
          {
            key: "color",
            label: "색 바꾸기",
            icon: "palette" as const,
            content: (
              <ActionForm action={setFolderColor} submitLabel="저장" closeOnSuccess>
                <input type="hidden" name="path" value={f.path} />
                <PalettePicker
                  legend="폴더 색"
                  none="기본색"
                  defaultValue={f.color ?? ""}
                />
              </ActionForm>
            ),
          },
        ]
      : []),
    ...(f.canDelete
      ? [
          {
            key: "delete",
            label: "삭제",
            icon: "trash" as const,
            danger: true,
            content: (
              <ActionForm action={deleteFolder} submitLabel="삭제">
                <input type="hidden" name="path" value={f.path} />
                <p className="text-sm">이 빈 폴더를 삭제합니다.</p>
              </ActionForm>
            ),
          },
        ]
      : []),
  ];

  const pageMenu = (p: BoardPage) => {
    // 검색 결과에서 여러 폴더에 든 페이지는 어느 폴더에서 뺄지 알 수 없다
    const from = p.tags.includes(tag)
      ? tag
      : p.tags.length > 1
        ? null
        : (p.tags[0] ?? "");
    return [
      ...(from === null
        ? []
        : [
            {
              key: "move",
              label: "옮기기",
              icon: "folder" as const,
              content: moveForm(
                p.id,
                targets((to) => to !== from),
                (to) => movePages([p.id], from, to),
              ),
            },
          ]),
      {
        key: "delete",
        label: "삭제",
        icon: "trash" as const,
        danger: true,
        content: (
          <ActionForm action={deletePage} undo submitLabel="삭제">
            <input type="hidden" name="page_id" value={p.id} />
            <p className="text-sm">
              이 페이지를 삭제합니다. 삭제 직후 뜨는 안내에서만 되돌릴 수 있습니다.
            </p>
          </ActionForm>
        ),
      },
    ];
  };

  return (
    <div className="space-y-4" aria-busy={pending}>
      {error && <Alert>{error}</Alert>}
      {tag && (
        <nav
          aria-label="폴더 위치"
          className="flex min-w-0 flex-wrap items-center gap-2 text-sm"
        >
          {["", ...tag.split("/").map((_, i, all) => all.slice(0, i + 1).join("/"))].map(
            (path) => (
              <Fragment key={path}>
                {path && <Icon name="chevron-right" />}
                {path === tag ? (
                  <span aria-current="page" className="truncate font-semibold">
                    {nameOf(path)}
                  </span>
                ) : (
                  <Link
                    href={href(path)}
                    draggable={false}
                    {...dropProps(path)}
                    className={`truncate rounded-lg px-2 py-2 text-muted hover:underline ${FOCUS_RING} ${dropClass(path)}`}
                  >
                    {path ? nameOf(path) : "모든 폴더"}
                  </Link>
                )}
              </Fragment>
            ),
          )}
        </nav>
      )}

      {folders.length > 0 && (
        <ul
          aria-label="폴더"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
        >
          {folders.map((f) => (
            <li
              key={f.path}
              {...dropProps(f.path)}
              className={`flex items-center rounded-xl border pr-2 border-zinc-200 bg-surface hover:bg-coral-50 dark:border-zinc-800 dark:hover:bg-zinc-800 ${dropClass(f.path)} ${
                drag?.kind === "folder" && drag.path === f.path ? "opacity-40" : ""
              }`}
            >
              <Link
                href={href(f.path)}
                {...(f.canManage
                  ? dragProps({ kind: "folder", path: f.path })
                  : { draggable: false })}
                className={`flex min-w-0 flex-1 items-center gap-4 rounded-xl p-4 ${FOCUS_RING}`}
              >
                <span
                  className={`rounded-lg p-2 *:size-6 ${
                    f.color
                      ? scheduleColor(f.color).chip
                      : "bg-zinc-100 text-accent dark:bg-zinc-800"
                  }`}
                >
                  <Icon name="folder" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {nameOf(f.path)}
                  </span>
                  <span className="block text-sm text-muted">
                    페이지 {f.count}개
                  </span>
                </span>
              </Link>
              <ManageMenu
                title="폴더 관리"
                subtitle={nameOf(f.path)}
                items={folderMenu(f)}
              />
            </li>
          ))}
        </ul>
      )}

      {pages.length > 0 && (
        <section className="space-y-2">
          {folders.length > 0 && !tag && (
            <h2 className="font-semibold">폴더에 없는 페이지</h2>
          )}
          <ul className="workspace-list">
            {pages.map((p) => {
              const ids = picked.includes(p) ? picked.map((x) => x.id) : [p.id];
              return (
                <ViewTransition key={p.id} default="none" update="move">
                  <li
                    className={`flex items-center gap-2 pr-2 ${
                      drag?.kind === "pages" && drag.ids.includes(p.id)
                        ? "opacity-40"
                        : ""
                    }`}
                  >
                    {selectable && (
                      <label className="grid size-12 shrink-0 place-items-center">
                        <input
                          type="checkbox"
                          aria-label={`${p.title} 선택`}
                          disabled={!p.canManage}
                          checked={p.canManage && selected.has(p.id)}
                          onChange={(e) => {
                            const next = new Set(selected);
                            if (e.target.checked) next.add(p.id);
                            else next.delete(p.id);
                            setSelected(next);
                          }}
                        />
                      </label>
                    )}
                    <Link
                      href={`/pages/${p.id}`}
                      {...(p.canManage && !searching
                        ? dragProps({ kind: "pages", ids })
                        : { draggable: false })}
                      className={`flex min-w-0 flex-1 flex-col gap-2 p-4 hover:bg-coral-50 dark:hover:bg-zinc-800 ${FOCUS_RING}`}
                    >
                      <span className="truncate font-semibold">{p.title}</span>
                      <span className="flex flex-wrap items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                        {p.when}
                        {p.tags.map((t) => (
                          <Badge key={t} tone="muted">
                            #{t}
                          </Badge>
                        ))}
                      </span>
                    </Link>
                    {p.canManage && (
                      <ManageMenu
                        title="페이지 관리"
                        subtitle={p.title}
                        items={pageMenu(p)}
                      />
                    )}
                  </li>
                </ViewTransition>
              );
            })}
          </ul>
          {/* 목록 위에 두면 체크할 때 줄이 밀려 다음 클릭이 빗나간다 */}
          {picked.length > 0 && (
            <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-xl border border-zinc-200 bg-surface p-2 pl-4 shadow-lg sm:bottom-6 dark:border-zinc-700">
              <span role="status" className="text-sm font-semibold">
                {picked.length}개 선택
              </span>
              <DialogButton label="옮기기" icon="folder">
                {moveForm(
                  "selected",
                  targets((to) => to !== tag),
                  (to) => movePages(picked.map((p) => p.id), tag, to),
                )}
              </DialogButton>
              <Button variant="secondary" onClick={() => setSelected(new Set())}>
                선택 해제
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
