// 선 아이콘(16px). 장식용이라 스크린리더에는 읽히지 않는다.
const ICON_PATHS = {
  home: (
    <path d="M3 7.5 8 3.5l5 4V13a.5.5 0 0 1-.5.5H10V10H6v3.5H3.5A.5.5 0 0 1 3 13Z" />
  ),
  tasks: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="m5.75 8 1.5 1.5 3-3" />
    </>
  ),
  calendar: (
    <>
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
    </>
  ),
  doc: (
    <>
      <path d="M4 2.5h5l3 3v8a.5.5 0 0 1-.5.5h-7.5a.5.5 0 0 1-.5-.5v-10.5a.5.5 0 0 1 .5-.5Z" />
      <path d="M9 2.5v3h3M5.5 8.5h5M5.5 11h3.5" />
    </>
  ),
  pages: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
      <path d="M2.5 7.5h11M7.5 7.5v6" />
    </>
  ),
  book: (
    <path d="M8 4.5C6.5 3.3 4.5 3 2.5 3.3v9.2c2-.3 4 0 5.5 1.2 1.5-1.2 3.5-1.5 5.5-1.2V3.3c-2-.3-4 0-5.5 1.2ZM8 4.5v9.2" />
  ),
  image: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <circle cx="6" cy="6" r="1.2" />
      <path d="m3 12 3.5-3.5 2.5 2.5 1.5-1.5 2.5 2.5" />
    </>
  ),
  wallet: (
    <>
      <rect x="2" y="4" width="12" height="9" rx="1.5" />
      <path d="M2 6.5h12M10.5 9.5h1.5" />
    </>
  ),
  chart: <path d="M2.5 13.5h11M4.5 11V7.5M8 11V4M11.5 11V9" />,
  org: (
    <>
      <rect x="6" y="2" width="4" height="3" rx=".5" />
      <rect x="2" y="11" width="4" height="3" rx=".5" />
      <rect x="10" y="11" width="4" height="3" rx=".5" />
      <path d="M8 5v3M4 11V8h8v3" />
    </>
  ),
  globe: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M2.5 8h11M8 2.5c1.6 1.6 2.4 3.4 2.4 5.5S9.6 11.9 8 13.5M8 2.5C6.4 4.1 5.6 5.9 5.6 8s.8 3.9 2.4 5.5" />
    </>
  ),
  inbox: (
    <>
      <path d="M2.5 9 4 3.5h8L13.5 9v3.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z" />
      <path d="M2.5 9H6l.5 1.5h3L10 9h3.5" />
    </>
  ),
  chat: (
    <path d="M2.5 4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1H6.5l-3 2.5v-2.5h0a1 1 0 0 1-1-1Z" />
  ),
  settings: (
    <>
      <path d="M2.5 4.5h7M12.5 4.5h1M2.5 11.5h1M6.5 11.5h7" />
      <circle cx="11" cy="4.5" r="1.5" />
      <circle cx="5" cy="11.5" r="1.5" />
    </>
  ),
  user: (
    <>
      <circle cx="8" cy="5.5" r="2.5" />
      <path d="M3 13.5a5 5 0 0 1 10 0" />
    </>
  ),
  menu: <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />,
  collapse: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M6 2.5v11M10.5 6 8.5 8l2 2" />
    </>
  ),
  expand: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M6 2.5v11M8.5 6l2 2-2 2" />
    </>
  ),
  // 일정 보기: 하루·주간 시간표·주간 목록·월·연·월 목록
  list: <path d="M6 4h8M6 8h8M6 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" />,
  columns: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M8 2.5v11" />
    </>
  ),
  rows: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M2.5 6.2h11M2.5 9.8h11" />
    </>
  ),
  grid: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M8 2.5v11M2.5 8h11" />
    </>
  ),
  "grid-dense": (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
      <path d="M6.2 2.5v11M9.8 2.5v11M2.5 6.2h11M2.5 9.8h11" />
    </>
  ),
  agenda: (
    <>
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3M5 9h6M5 11.3h3.5" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="m10.5 10.5 3 3" />
    </>
  ),
  filter: <path d="M2 3h12L9.5 8v5L6.5 12V8Z" />,
  sort: <path d="M3 4h9M3 8h6M3 12h3M12 7v6m-2-2 2 2 2-2" />,
  plus: <path d="M8 3v10M3 8h10" />,
  undo: <path d="M6 3 2 6l4 3M2 6h7a4 4 0 0 1 0 8H7" />,
  redo: <path d="m10 3 4 3-4 3M14 6H7a4 4 0 0 0 0 8h2" />,
  trash: (
    <>
      <path d="M2.5 4h11M6 4V2.5h4V4M4 4l.5 9.5h7L12 4M6.5 7v4M9.5 7v4" />
    </>
  ),
  square: <rect x="3" y="3" width="10" height="10" rx="1" />,
  text: <path d="M3 3h10M8 3v10M5 13h6M3 3v2M13 3v2" />,
  save: (
    <>
      <path d="M3 2.5h8l2 2v9H3Z" />
      <path d="M5 2.5v4h5v-4M5 13.5v-4h6v4" />
    </>
  ),
  check: <path d="m3 8 3.5 3.5L13 4.5" />,
  edit: (
    <>
      <path d="m3 10 7.5-7.5 3 3L6 13H3Z" />
      <path d="m9 4 3 3" />
    </>
  ),
  upload: (
    <>
      <path d="M8 11V2m-3 3 3-3 3 3M3 10v4h10v-4" />
    </>
  ),
  download: (
    <>
      <path d="M8 2v9m-3-3 3 3 3-3M3 11v3h10v-3" />
    </>
  ),
  reset: (
    <>
      <path d="M3 6a5.5 5.5 0 1 1 .5 5.5M3 2v4h4" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.5V8l2.5 1.5" />
    </>
  ),
  palette: (
    <>
      <path d="M8 2a6 6 0 1 0 0 12h1a1.5 1.5 0 0 0 0-3h-.5a1 1 0 0 1 0-2H11a3 3 0 0 0 0-6Z" />
      <path d="M5 5h.01M8 4h.01M4 8h.01M11 5h.01" />
    </>
  ),
  external: <path d="m4 12 8-8M5 4h7v7" />,
  "arrow-right": <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />,
  "arrow-left": <path d="M13.5 8h-11M7 3.5 2.5 8 7 12.5" />,
  cursor: <path d="m3 2 10 7-5 .5L6 14Z" />,
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  more: <path d="M3.5 8h.01M8 8h.01M12.5 8h.01" strokeWidth="2.2" />,
  "chevron-down": <path d="m4 6 4 4 4-4" />,
  "chevron-left": <path d="M10 4 6 8l4 4" />,
  "chevron-right": <path d="m6 4 4 4-4 4" />,
  bell: <path d="M4.5 6.5a3.5 3.5 0 0 1 7 0c0 3 1.5 4.5 1.5 4.5H3s1.5-1.5 1.5-4.5M6.7 13.5a1.4 1.4 0 0 0 2.6 0" />,
  bulb: <path d="M6 11.5c0-1.2-2-2-2-4.6a4 4 0 0 1 8 0c0 2.6-2 3.4-2 4.6ZM6.5 14h3" />,
  link: <path d="M7 5 8.5 3.5a2.8 2.8 0 0 1 4 4L11 9M9 11l-1.5 1.5a2.8 2.8 0 0 1-4-4L5 7M6.3 9.7l3.4-3.4" />,
  alert: <path d="M8 2.5 14 13H2ZM8 6.5v3M8 11.3h.01" />,
  info: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 7.5v3M8 5.3h.01" />
    </>
  ),
};

export type IconName = keyof typeof ICON_PATHS;

// 모든 화면이 같은 크기(16px)·같은 선 굵기(1.4)를 쓴다. 다르게 쓰지 않도록 고르는 값을 두지 않는다.
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}
