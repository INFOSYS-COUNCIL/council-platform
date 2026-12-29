"use client";

import "@blocknote/mantine/style.css";
import type { PartialBlock } from "@blocknote/core";
import { BlockNoteView } from "@blocknote/mantine";
import { useCreateBlockNote } from "@blocknote/react";
import { useColorScheme } from "@/components/ui/theme-picker";
import { MEETING_DICTIONARY, MeetingSlashMenu, pasteText, typingFixes } from "@/lib/meetings/editor-parts";
import { meetingSchema } from "@/lib/meetings/schema";
import type { Json } from "@/lib/supabase/database.types";

// Template 초기 Block 편집기. 공동편집 없이 Block 배열(JSON)만 만든다(기획서 6.7절)
export function TemplateEditor({ initialBlocks, onChange }: { initialBlocks: Json; onChange: (json: string) => void; }) {
  const colorScheme = useColorScheme();
  const editor = useCreateBlockNote({
    schema: meetingSchema,
    dictionary: MEETING_DICTIONARY,
    extensions: [typingFixes],
    initialContent:
      Array.isArray(initialBlocks) && initialBlocks.length > 0 ? (initialBlocks as PartialBlock[]) : undefined,
    // 양식에는 파일·이미지를 올리지 않는다(올릴 회의록이 아직 없다)
    pasteHandler: ({ event, editor, defaultPasteHandler }) => (event.clipboardData?.files.length ?? 0) > 0 || pasteText(event, editor, defaultPasteHandler),
  });

  return (
    <div
      aria-labelledby="template-body-label"
      className="min-h-48 rounded-xl border border-border-input bg-surface py-4"
    >
      <BlockNoteView editor={editor} theme={colorScheme} slashMenu={false} emojiPicker={false} linkToolbar={false} onChange={() => onChange(JSON.stringify(editor.document))}>
        <MeetingSlashMenu editor={editor} />
      </BlockNoteView>
    </div>
  );
}
