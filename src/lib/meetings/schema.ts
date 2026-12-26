import { BlockNoteSchema, createBlockSpec, defaultBlockSpecs, defaultInlineContentSpecs } from "@blocknote/core";
import { pageLinkSpec } from "./page-link";

// 회의록·Template 편집기가 함께 쓰는 BlockNote 구조 (기획서 6.1절).
// React 없이 만들어 서버(Template → 초기 Snapshot 변환)에서도 같은 구조를 쓴다.

// D-7: 동영상·오디오·파일 블록은 넣지 않는다. 구조에서 빼면 Slash 메뉴와 붙여넣기·끌어넣기에서도 만들어지지 않는다.
// 이미지는 QA 3차에서 허용했다(5MB, meeting-images 저장소).
const blockSpecs = Object.fromEntries(
  Object.entries(defaultBlockSpecs).filter(([type]) => !["video", "audio", "file"].includes(type)),
) as Omit<typeof defaultBlockSpecs, "video" | "audio" | "file">;

// Callout은 BlockNote 기본 Block이 아니므로 직접 만든다.
// 노션처럼 상자 안에 여러 블록(목록 등)이 들어가 길어진다: renderFrame이 아이콘·글·안쪽 블록을 한 상자로 감싸고,
// Enter는 상자 안 새 줄(안쪽 블록)을 만든다. 마지막 빈 줄에서 Enter를 누르면 상자 밖으로 나간다.
// 아이콘을 누르면 다른 아이콘으로 바꿀 수 있다(읽기 전용이면 안 열린다).
// 문서에는 예전처럼 이모지 글자로 저장하고, 보일 때만 사이트 아이콘(icon.tsx와 같은 선)으로 그린다. 저장된 문서를 고치지 않아도 된다.
const CALLOUT_ICONS: Record<string, { label: string; path: string }> = {
  "💡": { label: "전구", path: "M6 11.5c0-1.2-2-2-2-4.6a4 4 0 0 1 8 0c0 2.6-2 3.4-2 4.6ZM6.5 14h3" },
  "⚠️": { label: "주의", path: "M8 2.5 14 13H2ZM8 6.5v3M8 11.3h.01" },
  "✅": { label: "확인", path: "m3 8 3.5 3.5L13 4.5" },
  "ℹ️": { label: "안내", path: "M2.5 8a5.5 5.5 0 1 0 11 0 5.5 5.5 0 0 0-11 0M8 7.5v3M8 5.3h.01" },
  "📅": { label: "일정", path: "M2.5 3.5h11v10h-11ZM2.5 6.5h11M5.5 2v3M10.5 2v3" },
  "📝": { label: "메모", path: "m3 10 7.5-7.5 3 3L6 13H3ZM9 4l3 3" },
  "💬": { label: "말풍선", path: "M2.5 4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1h-6l-3 2.5v-2.5a1 1 0 0 1-1-1Z" },
  "📌": { label: "링크", path: "M7 5 8.5 3.5a2.8 2.8 0 0 1 4 4L11 9M9 11l-1.5 1.5a2.8 2.8 0 0 1-4-4L5 7M6.3 9.7l3.4-3.4" },
};
function drawIcon(el: HTMLElement, value: string) {
  const icon = CALLOUT_ICONS[value];
  if (!icon) return void (el.textContent = value); // 더는 고를 수 없는 옛 아이콘은 저장된 글자 그대로
  el.innerHTML = `<svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${icon.path}"/></svg>`;
}

const createCallout = createBlockSpec(
  { type: "callout", propSchema: { icon: { default: "💡" } }, content: "inline" },
  {
    experimental_keyboard: { enter: "into-children", emptyChildEnter: "exit-at-end" },
    render: () => {
      const dom = document.createElement("div");
      dom.className = "min-w-0";
      return { dom, contentDOM: dom };
    },
    renderFrame: (block, editor) => {
      const dom = document.createElement("div");
      dom.className = "bn-callout flex w-full gap-2 rounded-lg bg-coral-50 p-2 dark:bg-zinc-800";
      const icon = document.createElement("button");
      icon.type = "button";
      icon.contentEditable = "false";
      icon.className = "grid size-8 shrink-0 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10";
      icon.setAttribute("aria-label", "콜아웃 아이콘 바꾸기");
      drawIcon(icon, block.props.icon);
      const slot = document.createElement("div");
      slot.className = "min-w-0 flex-1";
      let menu: HTMLElement | null = null;
      const close = () => {
        menu?.remove();
        menu = null;
        document.removeEventListener("pointerdown", outside, true);
      };
      const outside = (e: Event) => {
        if (menu && !menu.contains(e.target as Node) && !icon.contains(e.target as Node)) close();
      };
      icon.addEventListener("mousedown", (e) => e.preventDefault());
      icon.addEventListener("click", () => {
        if (!editor.isEditable) return;
        if (menu) return close();
        menu = document.createElement("div");
        menu.setAttribute("role", "menu");
        menu.className = "absolute z-50 mt-8 menu-pop grid grid-cols-4 gap-2";
        menu.contentEditable = "false";
        for (const [emoji, { label }] of Object.entries(CALLOUT_ICONS)) {
          const b = document.createElement("button");
          b.type = "button";
          b.setAttribute("role", "menuitem");
          b.className = "grid size-12 place-items-center rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800";
          b.setAttribute("aria-label", label);
          drawIcon(b, emoji);
          b.addEventListener("mousedown", (e) => e.preventDefault());
          b.addEventListener("click", () => {
            editor.updateBlock(block.id, { props: { icon: emoji } });
            close();
          });
          menu.append(b);
        }
        dom.style.position = "relative";
        dom.append(menu);
        document.addEventListener("pointerdown", outside, true);
      });
      dom.append(icon, slot);
      return {
        dom,
        slot,
        update: (b) => {
          drawIcon(icon, b.props.icon);
          return true;
        },
        destroy: close,
      };
    },
  },
);

export const meetingSchema = BlockNoteSchema.create({
  blockSpecs: { ...blockSpecs, callout: createCallout() },
  // 페이지 바로가기(QA): 다른 페이지·회의록으로 가는 칩
  inlineContentSpecs: { ...defaultInlineContentSpecs, pageLink: pageLinkSpec },
});

export type MeetingBlock = typeof meetingSchema.Block;
