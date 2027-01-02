// 편집기에 글을 붙여 넣거나 복사할 때 다듬는 규칙(순수 함수).

// 주소 하나만 붙여 넣었을 때 긴 주소 대신 보일 이름
const LINK_NAMES: [RegExp, string][] = [
  [/^(docs\.google\.com\/forms|forms\.gle)\b/, "구글 폼"],
  [/^docs\.google\.com\/spreadsheets\b/, "구글 시트"],
  [/^docs\.google\.com\/document\b/, "구글 문서"],
  [/^docs\.google\.com\/presentation\b/, "구글 슬라이드"],
  [/^drive\.google\.com\b/, "구글 드라이브"],
  [/^(youtube\.com|youtu\.be)\b/, "유튜브"],
  [/^instagram\.com\b/, "인스타그램"],
  [/^([\w-]+\.)?notion\.(so|site|com)\b/, "노션"],
  [/^figma\.com\b/, "피그마"],
  [/^open\.kakao\.com\b/, "카카오톡 오픈채팅"],
];

// 붙여 넣은 글이 http(s) 주소 하나뿐이면 { href, label }, 아니면 null
export function linkFromPaste(text: string): { href: string; label: string } | null {
  const href = text.trim();
  if (!/^https?:\/\/\S+$/i.test(href) || !URL.canParse(href)) return null;
  const { hostname, pathname } = new URL(href);
  const host = hostname.replace(/^www\./, "");
  return { href, label: LINK_NAMES.find(([re]) => re.test(host + pathname))?.[1] ?? host };
}

// 서식(HTML)이 함께 복사됐어도 마크다운으로 읽을 글인지
export const looksLikeMarkdown = (text: string) =>
  /^(#{1,6} \S|```|\|.+\|\s*$|> \S|\s*[-*] .+\n\s*[-*] |\s*\d+\. .+\n\s*\d+\. )|\*\*\S.*\*\*/m.test(text.replace(/\r\n?/g, "\n"));

// 편집기는 글을 마크다운으로 복사해 줄바꿈과 <, | 앞에 \를 붙인다. 카톡 등에 그대로 보이므로 지운다(``` 코드 안은 둔다)
export const cleanCopiedText = (text: string) =>
  text.replace(/```[\s\S]*?```|\\(?=[\n<|])/g, (match) => (match === "\\" ? "" : match));

const BLOCK = /^\s*([-*+] |\d+[.)] |>|\||#{1,6} |```|~~~|(-{3,}|\*{3,}|_{3,})\s*$)/;

// 마크다운은 줄바꿈 하나를 같은 문단으로 보고, 줄 앞 "2026."을 번호 목록으로, "5*3*2"의 *를 기울임으로 읽는다.
// 카톡·메모장에서 옮긴 글이 뭉치거나 글자가 사라지지 않게, 보통 줄은 줄마다 한 문단으로 나누고 날짜와 곱하기를 지킨다.
export function pasteToMarkdown(text: string): string {
  const out: string[] = [];
  let fenced = false;
  let inList = false;
  let prevPlain = true;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*(```|~~~)/.test(raw)) {
      fenced = !fenced;
      out.push(raw);
      prevPlain = false;
      continue;
    }
    if (fenced || !raw.trim()) {
      out.push(raw);
      continue;
    }
    let line = raw
      .replace(/^(\s*)(\d{3,}|\d{1,2}(?=\. ?\d{1,2}\.))\./, "$1$2\\.")
      .replace(/(?<=\d)( ?)\*( ?)(?=\d)/g, "$1×$2"); // \*로 지켜도 편집기의 붙여넣기 규칙이 다시 기울임으로 읽는다
    const isBlock = BLOCK.test(line);
    const continues: boolean = inList && /^\s/.test(line); // 목록 안에서 들여 쓴 줄은 그 항목의 이어지는 글
    if (!isBlock && !continues) line = line.trimStart();
    if ((prevPlain || !isBlock) && !continues && out.length > 0 && out.at(-1)!.trim()) out.push("");
    out.push(line);
    inList = /^\s*([-*+] |\d+[.)] )/.test(line) || continues;
    prevPlain = !isBlock && !continues;
  }
  return out.join("\n");
}
