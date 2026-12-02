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
// 아이콘을 누르면 다른 이모지로 바꿀 수 있다(읽기 전용이면 안 열린다).
export const CALLOUT_ICONS = ["💡", "📌", "⚠️", "✅", "❗", "📢", "📝", "📅", "🔥", "⭐", "💬", "ℹ️", "🎉", "🚫", "❓", "👉"];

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
      dom.className = "bn-callout flex w-full gap-2 rounded-md bg-coral-50 px-3 py-2 dark:bg-zinc-800";
      const icon = document.createElement("button");
      icon.type = "button";
      icon.contentEditable = "false";
      icon.className = "h-7 w-7 shrink-0 rounded text-lg leading-7 hover:bg-black/5 dark:hover:bg-white/10";
      icon.setAttribute("aria-label", "콜아웃 아이콘 바꾸기");
      icon.textContent = block.props.icon;
      const slot = document.createElement("div");
      slot.className = "min-w-0 flex-1";
      let menu: HTMLElement | null = null;
      const close = () => {
        menu?.remove();
        menu = null;
        document.removeEventListener("pointerdown", outside, true);
      };
      const outside = (e: Event) => {
        if (menu && !menu.contains(e.target as Node) && e.target !== icon) close();
      };
      icon.addEventListener("mousedown", (e) => e.preventDefault());
      icon.addEventListener("click", () => {
        if (!editor.isEditable) return;
        if (menu) return close();
        menu = document.createElement("div");
        menu.setAttribute("role", "menu");
        menu.className = "absolute z-50 mt-8 grid grid-cols-8 gap-1 rounded-lg border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900";
        menu.contentEditable = "false";
        for (const emoji of CALLOUT_ICONS) {
          const b = document.createElement("button");
          b.type = "button";
          b.setAttribute("role", "menuitem");
          b.className = "h-8 w-8 rounded text-lg hover:bg-zinc-100 dark:hover:bg-zinc-800";
          b.textContent = emoji;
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
          icon.textContent = b.props.icon;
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
