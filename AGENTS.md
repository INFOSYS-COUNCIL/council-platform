<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 프로젝트 작업 규칙

작업 전에 `docs/TF_작업방식_기준.md`를 읽는다. 작업 방식·역할·협업 규칙의 기준은 이 가이드다. 기능 요구사항은 Issue와 `docs/학생회_운영플랫폼_기획서.md`(기획서 v0.8)에서 확인하며, 모르는 권한·데이터 구조를 추측해 확정하지 않는다. 기획서 부록 C.1에서 "제안" 상태인 항목은 확정된 값으로 쓰지 않고 리드에게 확인한다.

진행 상태는 `docs/TF_남은 일_체크리스트.md`, 일정은 `docs/TF_일정.md`를 참고한다. 날짜가 있는 현황은 당시 기록이며 원격 설정·테스트 결과가 계속 같다고 가정하지 않는다. 로컬 파일 준비와 main 병합, 코드 구현과 대시보드 연결·실제 로그인 검증을 구분한다.

- 스택: Next.js 16 App Router, TypeScript, Tailwind, Supabase, Vercel. Node.js 24를 사용한다.
- 브랜치는 `main`(Vercel 운영 배포)과 `dev`(개발 통합) 두 개를 오래 유지한다. Issue 하나 = 브랜치 하나 = PR 하나. 작업 브랜치는 최신 `dev`에서 만들고 PR base는 `dev`다. 브랜치 이름은 `<종류>/INF-<번호>`다(예: `feat/INF-101`). Issue 제목 앞에 `[INF-101]`처럼 키를 붙이고 101부터 하나씩 늘린다. `main`·`dev` 직접 push·force push는 금지한다. `main`에는 담당자가 `dev` → `main` PR을 승인해서만 합친다.
- Issue의 목표·수정 가능한 파일·준비된 것·완료 기준을 따른다. 사용자에게 명시적으로 요청받은 범위를 우선한다. 팀원 작업에서 공용 파일 변경이 필요하면 Issue 댓글로 리드에게 요청한다.
- 공용 파일은 리드가 관리한다: `supabase/**`, `package.json`, `package-lock.json`, `src/app/layout.tsx`, 내비게이션, `src/app/globals.css`, `src/lib/supabase/**`, `database.types.ts`, `src/components/ui/**`. 패키지를 임의로 추가하지 않는다.
- 초기 실습 Issue의 범위: #1은 `src/app/page.tsx`만, #2는 `src/app/login/**`만 수정한다. 공용 파일인 `src/app/layout.tsx`의 언어 설정·사이트 기본 제목은 리드가 처리한다. 예외로 #3은 새 `supabase/tests/positions_test.sql`만, #4는 새 `supabase/tests/terms_test.sql`만 추가할 수 있다. Migration·RLS·기존 공용 테스트는 변경하지 않는다. 자세한 범위는 `docs/GitHub_Issue_초기_정리안.md`에 있다.
- Git 작업 전 브랜치·변경 상태를 확인한다. 이미 Merge된 작업 브랜치에 새 일을 쌓지 않는다. 미커밋 작업을 보존하고 최신 dev 기준의 새 브랜치로 옮긴다. 다른 브랜치에 남은 수정은 diff로 확인해 필요한 변경만 포함한다.
- DB 구조·RLS·서버 함수·타입·공용 부품은 리드의 기반 작업이다. 팀원은 준비된 기반을 사용해 화면 하나를 끝까지 완성하고 직접 검증한다. DB 타입은 `npm run db:types`로 생성하며 직접 수정하지 않는다.
- 실제 권한은 DB RLS가 강제한다. 화면에서 숨기는 것만으로 권한 검증을 대신하지 않는다. RLS 우회나 테스트 삭제로 문제를 덮지 않는다.
- DB 구조 변경은 Migration으로 기록한다. `db reset`은 `--local`에서만 실행한다. 공유 dev/prod DB는 초기화하지 않는다. Seed와 테스트에는 가짜 데이터만 쓴다.
- 키·비밀번호·OAuth Client Secret·service_role·실제 학생 정보·건의 원문을 코드, 문서, Issue, PR, AI 입력에 넣지 않는다. 환경변수 파일 내용을 출력하지 않는다.
- 화면은 로딩·빈 목록·오류·권한 없음, 권한 없는 계정의 URL 직접 접근, 키보드 조작, 375px 화면 폭을 확인한다.
- AI 작업은 계획 → 구현 → 확인 → 설명 → AI 리뷰 순서다. 사용자가 계획만 요청하거나 구현 전 확인을 요구하면 그 경계를 따른다. 작성자가 변경 이유를 설명할 수 있게 설명한다.
- PR 전 검사: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. DB 변경은 `npx supabase test db`도 실행한다. CI `app`·`db`가 모두 통과해야 한다. 실행하지 못한 검사는 명시한다.
- 커밋·PR 제목: `<종류>(<영역>): <무엇을 했는지, 한국어> (INF-번호)`. PR 첫 줄: `Closes #<GitHub Issue 번호>`. 저장소 PR 템플릿을 채운다.
- 목요일 배정 → 화요일 20:00 PR → 수요일 상호 리뷰·수정·리드 최종 리뷰·순차 Merge다. 작성자가 먼저 AI 리뷰를 반영한다. 리뷰어는 다른 팀의 같은 역할 담당자다.
- 작업 PR은 담당자가 승인한 뒤 `dev`로 Merge commit(**Create a merge commit**)으로 합친다. 하나를 Merge한 뒤 남은 PR은 최신 `dev`를 반영하고 CI를 다시 확인한다. 배포는 담당자가 `dev` → `main` PR을 승인해 Merge commit으로 합친다.
- Migration은 `dev`에 Merge하기 전에 council-dev에, `dev` → `main` Merge 전에 council-prod에 적용한다.
- 30분 넘게 막히면 시도·오류·기대 결과를 Issue 댓글에 남기고 `blocked`로 공유한다.

## 앱 코드 규칙

새 계층·폴더를 만들지 않는다. 아래 위치와 방식만 쓴다.

- **위치:** 화면은 `src/app/<주소>/page.tsx`, 그 화면에서만 쓰는 부품은 같은 폴더에 둔다. 두 화면 이상에서 쓰는 UI는 `src/components/ui/`(리드 관리)에 있다. 구성원 전용 화면은 `src/app/(member)/` 아래에 둔다. 주소는 기획서 부록 C.2를 따른다.
- **로그인·권한 확인:** 모든 page와 Server Action은 `src/lib/auth/session.ts`의 `requireUser(경로)`(로그인 사용자) 또는 `requireMember(경로, [Role])`(구성원)를 먼저 부른다. 레이아웃에서 확인하지 않는다. 권한이 없으면 `requireMember`가 not-found로 보낸다. 화면 확인은 편의이고, 실제 권한은 RLS가 막는다.
- **읽기:** Server Component에서 `@/lib/supabase/server`의 `createClient()`로 조회한다. 쿠키를 읽는 컴포넌트는 `<Suspense>` 안에 둔다. 독립적인 조회는 `Promise.all`로 묶는다. 조회 코드가 길어지면 같은 폴더의 `queries.ts`로 옮긴다. Client Component에서 `useEffect`로 첫 데이터를 불러오지 않는다.
- **쓰기:** 같은 폴더 `actions.ts`의 Server Action(`"use server"`)에서 `requireUser`/`requireMember` → `supabase.rpc("함수명", 인자)` → `refresh()`(`next/cache`) 순서로 한다. 결과는 `src/lib/actions/result.ts`의 `ActionState`로 돌려주고, RPC 오류는 `rpcErrorMessage(error)`로 사용자 문장으로 바꾼다(파일 맨 위 사용 예 참고). 쓰기 RPC는 리드가 기반 작업에서 만든다. 브라우저에서 테이블에 직접 insert·update·delete하지 않는다. 우리 화면이 부르려고 Route Handler(`route.ts`)를 만들지 않는다.
- **화면 상태:** 오류는 `src/components/ui/alert.tsx`, 빈 목록은 `empty-state.tsx`, 제목은 `page-header.tsx`, 버튼은 `button.tsx`, 입력칸은 `form-field.tsx`(`TextField`·`SelectField`·`TextareaField`), 제출 버튼은 `submit-button.tsx`, Server Action 결과 문장은 `form-message.tsx`를 쓴다. 예상하지 못한 오류는 `src/app/error.tsx`, 없는 화면·권한 없음은 `src/app/not-found.tsx`가 보여 준다. 공용 부품이 더 필요하면 Issue 댓글로 리드에게 요청한다.
- **관리 화면:** `/admin/**` 화면은 `src/lib/admin/routes.ts`의 `ADMIN_ROUTES`로 접근 Role을 정한다. page와 Server Action 모두 `requireMember(ROUTE.href, ROUTE.roles)`를 부른다. 관리 메뉴는 리드가 관리한다. Role 이름은 `src/lib/auth/roles.ts`의 `ROLE_LABELS`를 쓴다.
- **업무 화면:** 상태·우선순위·공개 모드 이름은 `src/lib/tasks/labels.ts`, 상태·기한 표시는 `src/components/ui/badge.tsx`, 날짜 표시와 기한 초과 판정은 `src/lib/dates.ts`를 쓴다. 담당자·열람 대상 선택 목록은 `src/lib/org/options.ts`의 `getTermOrgOptions(termId)`로 조회한다. 날짜 입력은 `TextField type="date"`를 쓴다. 업무 쓰기 RPC는 `create_task`, `update_task`, `update_task_description`, `change_task_status`, `set_task_visibility`, `add_task_access_rule`, `remove_task_access_rule`, `set_task_manager`, `archive_task`, `restore_task`이다. 변경 이력은 RPC가 `activity_logs`에 남기므로 화면에서 따로 쓰지 않는다.
- **공용 부품 (더 있음):** 버튼 하나로 Server Action을 부르는 폼은 `action-form.tsx`의 `ActionForm`(실패해도 입력 유지, 성공하면 비움, `confirmMessage`로 확인창)을 쓴다. 버튼 모양 링크는 `link-button.tsx`의 `LinkButton`, 탭·쪽 이동은 `pagination.tsx`의 `PillLink`·`Pagination`, 상세 화면 구획은 `detail.tsx`의 `Section`·`InfoList`·`Info`·`Skeleton`을 쓴다. 날짜·시각 입력 변환은 `src/lib/dates.ts`의 `seoulLocalToIso`·`isoToSeoulLocal`을 쓴다.
- **행사·건의·일정·회의록:** 상태·공개 범위 이름은 `src/lib/<영역>/labels.ts`에 있다. 쓰기 RPC 목록과 인자는 해당 Migration(`*_events_suggestions.sql`·`*_schedules_links.sql`·`*_meetings.sql`)과 `database.types.ts`의 `Functions`에서 확인한다. 행사 파일 올리기는 `src/app/(member)/events/[eventId]/upload-form.tsx` 방식(브라우저 Storage 업로드 → `register_event_upload` RPC)만 쓴다. 건의 작성자 신원은 회장단만 `suggestion_author_identity`로 본다.
- **색:** 테마 색은 `globals.css`의 `coral-50~900`이다. 글자색으로 `coral-500`(#FF6F61)은 쓰지 않는다(흰 배경 대비 부족). 라이트는 `coral-700` 이상, 다크는 `coral-300`·`coral-400`을 쓴다.
- **예시:** `src/app/(member)/me/page.tsx`(로그인 확인 + 조회 + 오류 표시), `src/app/(member)/dashboard/page.tsx`(구성원 전용 화면).
