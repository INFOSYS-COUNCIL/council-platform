"use client";

import { createExtension } from "@blocknote/core";
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu, LinkToolbarExtension } from "@blocknote/core/extensions";
import { ko } from "@blocknote/core/locales";
import {
  DeleteLinkButton,
  EmojiPickerController,
  getDefaultReactSlashMenuItems,
  LinkToolbar,
  LinkToolbarController,
  OpenLinkButton,
  SuggestionMenuController,
  useComponentsContext,
  useExtension,
  type LinkToolbarProps,
} from "@blocknote/react";
import type { BlockNoteEditor } from "@blocknote/core";
import { Plugin } from "prosemirror-state";
import type { meetingSchema } from "./schema";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { createClient } from "@/lib/supabase/client";
import { installPageLinkHandlers } from "./page-link";
import { cleanCopiedText, linkFromPaste, looksLikeMarkdown, pasteToMarkdown } from "./paste";

// 회의록 편집기와 Template 편집기가 함께 쓰는 한국어 사전과 Slash 메뉴 (기획서 6.1절)

type MeetingEditorInstance = BlockNoteEditor<
  typeof meetingSchema.blockSchema,
  typeof meetingSchema.inlineContentSchema,
  typeof meetingSchema.styleSchema
>;

const withAliases = <T extends { aliases?: string[] }>(item: T, aliases: string[]) => ({
  ...item,
  aliases: [...(item.aliases ?? []), ...aliases],
});

// 기본 한국어 사전에 없는 별칭만 더한다
export const MEETING_DICTIONARY = {
  ...ko,
  slash_menu: {
    ...ko.slash_menu,
    quote: withAliases(ko.slash_menu.quote, ["인용", "quote"]),
    check_list: withAliases(ko.slash_menu.check_list, ["할일", "todo"]),
    code_block: withAliases(ko.slash_menu.code_block, ["코드"]),
    divider: withAliases(ko.slash_menu.divider, ["구분선"]),
    table: withAliases(ko.slash_menu.table, ["table"]),
  },
};

// "/"·":" 메뉴는 줄 처음이나 띄어쓰기 뒤에서만 연다. "12/29"·"찬성/표"·"10:30"을 쓰고 Enter를 누르면
// 줄이 안 바뀌거나 표·이모지가 들어가던 문제를 막는다. 표 안에서는 BlockNote 기본처럼 열지 않는다.
const menuShouldOpen: NonNullable<Parameters<typeof EmojiPickerController>[0]["shouldOpen"]> = (tr) => {
  const { parent, parentOffset } = tr.selection.$from;
  return !parent.type.isInGroup("tableContent") && /^\s?$/.test(parent.textBetween(Math.max(0, parentOffset - 1), parentOffset, "", "\ufffc"));
};

const LISTS = ["bulletListItem", "numberedListItem", "checkListItem", "toggleListItem"];

// 줄바꿈·목록 자동 변환과 복사한 글 고침. 편집기를 만들 때 extensions에 넣는다.
export const typingFixes = createExtension({
  key: "typing-fixes",
  runsBefore: ["numbered-list-item-shortcuts"],
  keyboardShortcuts: {
    // 들여 쓴 빈 목록 항목에서 Enter: 글머리만 사라지지 않고 한 단계 밖의 목록으로 나온다
    Enter: ({ editor }) => {
      const { block } = editor.getTextCursorPosition();
      const parent = editor.getParentBlock(block);
      if (!LISTS.includes(block.type) || !parent || !LISTS.includes(parent.type)) return false;
      if (!Array.isArray(block.content) || block.content.length > 0 || block.children.length > 0) return false;
      editor.unnestBlock();
      return true;
    },
  },
  prosemirrorPlugins: [
    new Plugin({
      props: {
        // "2026. 12. 29."을 쓰면 번호 목록으로 바뀌며 숫자가 사라지던 문제: 세 자리 이상이거나 이미 번호 목록이면 글자 그대로 둔다
        handleTextInput(view, from, to, text) {
          const { parent, parentOffset } = view.state.selection.$from;
          const before = parent.textBetween(0, parentOffset, "", "\ufffc");
          if (text !== " " || !(/^\s?\d{3,}\.$/.test(before) || (parent.type.name === "numberedListItem" && /^\s?\d+\.$/.test(before)))) return false;
          view.dispatch(view.state.tr.insertText(" ", from, to));
          return true;
        },
      },
      // BlockNote가 복사한 글을 클립보드에 넣은 바로 뒤에 다듬는다(편집기의 복사 처리보다 늦게 등록된다). 코드 블록 안의 글은 그대로 둔다
      view(view) {
        const clean = (event: ClipboardEvent) => {
          const { $from, $to } = view.state.selection;
          if (!event.clipboardData || !event.defaultPrevented || ($from.sameParent($to) && $from.parent.type.spec.code)) return;
          event.clipboardData.setData("text/plain", cleanCopiedText(event.clipboardData.getData("text/plain")));
        };
        view.dom.addEventListener("copy", clean);
        view.dom.addEventListener("cut", clean);
        return {
          destroy() {
            view.dom.removeEventListener("copy", clean);
            view.dom.removeEventListener("cut", clean);
          },
        };
      },
    }),
  ],
});

// BlockNoteView 안에 넣는다. BlockNoteView에는 slashMenu·emojiPicker·linkToolbar를 {false}로 준다.
// onNewPage: "/새 페이지"를 고르면 새 페이지를 만들고 그 id를 돌려준다(실패하면 null). 편집기가 그 자리에 바로가기를 넣는다.
// "/기존 페이지"는 볼 수 있는 페이지·회의록을 골라 바로가기를 넣는다. 링크·페이지 이름 입력은 브라우저 기본 창 대신 직접 만든 창을 쓴다.
type DialogKind = "link" | "newPage" | "pickPage" | null;

export function MeetingSlashMenu({
  editor,
  onNewPage,
}: {
  editor: MeetingEditorInstance;
  onNewPage?: (title: string) => Promise<string | null>;
}) {
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [link, setLink] = useState<LinkToolbarProps | null>(null); // 이름을 바꾸는 중인 링크
  const { editLink } = useExtension(LinkToolbarExtension, { editor });
  useEffect(() => installPageLinkHandlers(), []);
  const close = () => {
    setDialog(null);
    editor.focus();
  };
  const insertPageLink = (pageId: string, title: string) => {
    editor.focus();
    editor.insertInlineContent([{ type: "pageLink", props: { pageId, title } }, " "]);
  };

  return (
    <>
      <SuggestionMenuController
        triggerCharacter="/"
        shouldOpen={menuShouldOpen}
        getItems={async (query) =>
          filterSuggestionItems(
            [
              ...getDefaultReactSlashMenuItems(editor),
              {
                title: "콜아웃",
                subtext: "눈에 띄게 강조하는 상자",
                aliases: ["콜아웃", "강조", "callout"],
                group: "꾸미기",
                icon: <Icon name="bulb" />,
                onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: "callout" }),
              },
              {
                title: "링크",
                subtext: "지금 위치에 링크 넣기",
                aliases: ["링크", "link", "url"],
                group: "링크·페이지",
                icon: <Icon name="link" />,
                onItemClick: () => setDialog("link"),
              },
              {
                title: "기존 페이지",
                subtext: "이미 있는 페이지·회의록 바로가기 넣기",
                aliases: ["기존", "바로가기", "페이지 링크", "mention"],
                group: "링크·페이지",
                icon: <Icon name="pages" />,
                onItemClick: () => setDialog("pickPage"),
              },
              ...(onNewPage
                ? [
                    {
                      title: "새 페이지",
                      subtext: "새 페이지를 만들고 여기에 바로가기 넣기",
                      aliases: ["페이지", "page", "문서"],
                      group: "링크·페이지",
                      icon: <Icon name="doc" />,
                      onItemClick: () => setDialog("newPage"),
                    },
                  ]
                : []),
            ],
            query,
          )
        }
      />
      <EmojiPickerController triggerCharacter=":" minQueryLength={2} shouldOpen={menuShouldOpen} />
      <LinkToolbarController linkToolbar={(props) => <LinkButtonToolbar {...props} onEdit={() => setLink(props)} />} />
      {link && (
        <Dialog autoOpen title="링크 버튼 수정" onClose={() => setLink(null)}>
          <LinkForm
            initial={{ href: link.url, text: link.text }}
            onSubmit={(href, text) => {
              editLink(href, text, link.range.from);
              setLink(null);
              editor.focus();
            }}
            onCancel={() => setLink(null)}
          />
        </Dialog>
      )}
      {dialog === "link" && (
        <Dialog autoOpen title="링크 넣기" onClose={close}>
          <LinkForm
            onSubmit={(href, text) => {
              editor.focus();
              editor.insertInlineContent([{ type: "link", href, content: text }, " "]);
              setDialog(null);
            }}
            onCancel={close}
          />
        </Dialog>
      )}
      {dialog === "newPage" && onNewPage && (
        <Dialog autoOpen title="새 페이지 만들기" onClose={close}>
          <NewPageForm
            onSubmit={async (title) => {
              const id = await onNewPage(title);
              if (id) insertPageLink(id, title);
              setDialog(null);
            }}
            onCancel={close}
          />
        </Dialog>
      )}
      {dialog === "pickPage" && (
        <Dialog autoOpen title="기존 페이지 바로가기" onClose={close}>
          <PagePicker
            onPick={(id, title) => {
              insertPageLink(id, title);
              setDialog(null);
            }}
          />
        </Dialog>
      )}
    </>
  );
}

const INPUT =
  "h-12 w-full rounded-lg border border-border-input bg-surface px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const PRIMARY =
  "inline-flex min-h-12 items-center justify-center rounded-lg bg-accent-fill px-4 text-sm font-semibold text-on-accent disabled:opacity-60";
const SECONDARY = "inline-flex min-h-12 items-center justify-center rounded-lg border border-border-input bg-surface px-4 text-sm font-semibold";

const URL_PATTERN = /^https?:\/\/\S+\.\S+$/;

// 링크에 커서를 두거나 마우스를 올리면 뜨는 도구: 이름 바꾸기 · 열기 · 링크 풀기
function LinkButtonToolbar({ onEdit, ...props }: LinkToolbarProps & { onEdit: () => void }) {
  const { Button } = useComponentsContext()!.LinkToolbar;
  return (
    <LinkToolbar {...props}>
      <Button
        className="bn-button"
        mainTooltip="버튼 이름과 주소 바꾸기"
        isSelected={false}
        icon={<Icon name="edit" />}
        onClick={() => {
          props.setToolbarOpen?.(false);
          onEdit();
        }}
      >
        이름 바꾸기
      </Button>
      <OpenLinkButton url={props.url} />
      <DeleteLinkButton range={props.range} setToolbarOpen={props.setToolbarOpen} />
    </LinkToolbar>
  );
}

function LinkForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: { href: string; text: string };
  onSubmit: (href: string, text: string) => void;
  onCancel: () => void;
}) {
  const [href, setHref] = useState(initial?.href ?? "https://");
  const [text, setText] = useState(initial?.text ?? "");
  const valid = href === initial?.href || URL_PATTERN.test(href.trim());
  const [left, setLeft] = useState(false); // 칸을 떠난 뒤에만 틀렸다고 알린다
  const nameField = (
    <label className="block space-y-2 text-sm font-medium">
      <span>버튼 이름 (비우면 자동으로 정합니다)</span>
      <input autoFocus={!!initial} onFocus={(e) => initial && e.target.select()} className={INPUT} value={text} onChange={(e) => setText(e.target.value)} maxLength={100} placeholder="예: 신청 구글폼" />
    </label>
  );
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        setLeft(true);
        if (valid) onSubmit(href.trim(), text.trim() || (linkFromPaste(href)?.label ?? href.trim()));
      }}
    >
      {initial && nameField}
      <label className="block space-y-2 text-sm font-medium">
        <span>링크 주소</span>
        <input autoFocus={!initial} className={INPUT} value={href} onChange={(e) => setHref(e.target.value)} onBlur={() => setLeft(true)} inputMode="url" placeholder="https://" />
      </label>
      {left && !valid && <p className="text-sm text-danger">https:// 로 시작하는 주소를 넣어 주세요.</p>}
      {!initial && nameField}
      <div className="flex justify-end gap-2">
        <button type="button" className={SECONDARY} onClick={onCancel}>
          취소
        </button>
        <button type="submit" className={PRIMARY} >
          {initial ? "저장" : "넣기"}
        </button>
      </div>
    </form>
  );
}

function NewPageForm({ onSubmit, onCancel }: { onSubmit: (title: string) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState("새 페이지");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!title.trim() || busy) return;
        setBusy(true);
        await onSubmit(title.trim().slice(0, 100));
      }}
    >
      <label className="block space-y-2 text-sm font-medium">
        <span>페이지 제목</span>
        <input autoFocus className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} onFocus={(e) => e.target.select()} />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className={SECONDARY} onClick={onCancel}>
          취소
        </button>
        <button type="submit" className={PRIMARY} aria-busy={busy} disabled={busy || !title.trim()}>
          {busy ? "만드는 중…" : "만들기"}
        </button>
      </div>
    </form>
  );
}

type PageRow = { id: string; title: string; kind: string };

// 볼 수 있는 페이지·회의록(RLS)을 최근 수정 순으로, 제목으로 찾는다
function PagePicker({ onPick }: { onPick: (id: string, title: string) => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<PageRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let stale = false;
    const t = setTimeout(async () => {
      const supabase = createClient();
      let query = supabase.from("meeting_minutes").select("id, title, kind").order("updated_at", { ascending: false }).limit(30);
      const term = q.trim();
      // 검색어의 %·_는 글자 그대로 찾는다
      if (term) query = query.ilike("title", `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
      const { data, error } = await query;
      if (stale) return;
      setFailed(!!error);
      setRows(data ?? []);
    }, 200);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q]);
  return (
    <div className="space-y-2">
      <input
        autoFocus
        type="search"
        className={INPUT}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="페이지·회의록 제목 검색"
        aria-label="페이지·회의록 제목 검색"
      />
      {failed ? (
        <p className="text-sm text-danger">불러오지 못했습니다. 다시 시도해 주세요.</p>
      ) : rows === null ? (
        <p role="status" className="text-sm text-muted">
          불러오는 중…
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">맞는 페이지가 없습니다.</p>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onPick(r.id, r.title)}
                className="flex w-full items-center gap-2 rounded-lg px-4 py-2 text-left text-sm hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-accent dark:hover:bg-zinc-800"
              >
                <Icon name={r.kind === "MEETING" ? "doc" : "pages"} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                <span className="shrink-0 text-xs text-muted">{r.kind === "MEETING" ? "회의록" : "페이지"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// D-7: 이미지가 아닌 파일 붙여넣기를 막는다. 막았으면 true(이미지는 편집기가 올린다)

// 붙여넣기(세 편집기가 함께 쓴다). 주소 하나면 짧은 이름의 링크로, 마크다운이나 서식 없는 글이면 다듬어서 블록으로 넣는다.
// 편집기끼리 복사하거나 서식 있는 글(워드·구글 문서)이면 BlockNote 기본대로 넣는다.
export function pasteText(
  event: ClipboardEvent,
  editor: Pick<MeetingEditorInstance, "insertInlineContent" | "pasteMarkdown" | "getTextCursorPosition" | "getSelectedText">,
  defaultPasteHandler: (context?: { prioritizeMarkdownOverHTML?: boolean }) => boolean | undefined,
) {
  const data = event.clipboardData;
  const text = data?.getData("text/plain") ?? "";
  if (!data || !text || data.types.some((t) => t === "blocknote/html" || t === "vscode-editor-data") || editor.getTextCursorPosition().block.type === "codeBlock")
    return defaultPasteHandler();
  const link = linkFromPaste(text);
  if (link) {
    if (editor.getSelectedText()) return defaultPasteHandler(); // 글을 고르고 붙이면 그 글에 링크를 건다
    editor.insertInlineContent([{ type: "link", href: link.href, content: link.label }, " "]);
    return true;
  }
  if (data.types.includes("text/html") && !looksLikeMarkdown(text)) return defaultPasteHandler({ prioritizeMarkdownOverHTML: false });
  editor.pasteMarkdown(pasteToMarkdown(text));
  return true;
}

export function blocksFilePaste(event: ClipboardEvent): boolean {
  return [...(event.clipboardData?.files ?? [])].some((f) => !MEETING_IMAGE_TYPES.includes(f.type));
}

export const MEETING_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const MEETING_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
