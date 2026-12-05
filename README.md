# 가온: 정보시스템학과 학생회 운영 플랫폼

학생회가 한 곳에서 일하고, 학생은 한 곳에서 건의하고 소식을 보는 사이트입니다. 학교 Google 계정(@hanyang.ac.kr)으로만 로그인합니다.

- **이 저장소는 공개 저장소입니다.** 비밀 키와 실제 학생 정보(이름, 이메일, 학번, 전화번호, UID)는 절대 커밋하지 않습니다.
- 협업 방식·역할·리뷰 규칙: [TF 작업 방식 · GitHub 협업 가이드](docs/TF_작업방식_기준.md), AI 작업 규칙: [AGENTS.md](AGENTS.md)
- 기능 요구사항·권한 표·데이터 구조: [기획서](docs/학생회_운영플랫폼_기획서.md), 화면 규칙: [UI 규칙](docs/UI_규칙.md)

## 1. 무엇을 하는 사이트인가

| 누가 | 할 수 있는 일 |
| --- | --- |
| 학생 | 건의하기·내 건의·모두의 건의, 과 활동 사진 보기, 내 계정(이름·학번·전화번호, 개인정보 동의) |
| 학생회 구성원 | 대시보드, 업무·업무 현황, 일정(6가지 보기, 학생회·회장단·국장단·국별), 회의록(실시간 공동편집), 페이지, 가이드라인, 카드뉴스 만들기, 과 활동 올리기, 받은 건의 처리 |
| 재무 담당 부서 | 재무 양식·재무 문서(엑셀) 버전 관리 |
| 회장단 | 구성원·가입 승인 명단 관리, 조직 관리(학생회 설정·부서·직책·기수 관리·학생회 연락망), 대시보드 바로가기, 회의록 템플릿, 학생 화면 미리보기 |

- **권한은 DB가 강제합니다.** 화면에서 버튼을 숨기는 것은 편의일 뿐이고, 실제로 누가 무엇을 읽고 쓰는지는 Supabase RLS 정책과 DB 함수가 검사합니다.
- 기수(학생회 한 해)마다 구성원·부서·직책이 따로 있고, 기수 관리에서 다음 기수로 넘기고 지난 기수 자료를 불러옵니다.

## 2. 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| 프레임워크 | **Next.js 16** (App Router, Server Components·Server Actions, Cache Components), **React 19**, **TypeScript** |
| 스타일 | **Tailwind CSS 4** (공용 부품은 `src/components/ui/`) |
| 백엔드 | **Supabase**: Auth(Google 로그인 + 학교 계정만 허용하는 Auth Hook), Postgres + **RLS**, Storage(파일·사진), Realtime(회의록 공동편집 채널) |
| 편집기 | **BlockNote**(회의록·페이지 편집) + **Yjs**(회의록 실시간 공동편집) |
| 문서 | **ExcelJS**(재무 엑셀 양식 읽기·미리보기) |
| 테스트 | **Vitest**(단위), **pgTAP**(DB 권한·함수, `supabase/tests/`) |
| CI·배포 | **GitHub Actions**(`app`: lint·typecheck·test·build, `db`: Migration 적용 + pgTAP), **Vercel**(`main` = 운영, 그 밖의 브랜치 = Preview) |
| 런타임 | **Node.js 24** |

## 3. 필요한 도구

| 도구 | 용도 | Windows | Mac |
| --- | --- | --- | --- |
| Git | 버전 관리 | `winget install Git.Git` | `brew install git` |
| Node.js **24** | 앱 실행 | https://nodejs.org/en/download 에서 **v24** | `brew install node@24` |
| Docker Desktop | 로컬 DB | `winget install Docker.DockerDesktop` | `brew install --cask docker` |
| VS Code | 코드 편집 (ESLint·Tailwind CSS IntelliSense 확장 권장) | `winget install Microsoft.VisualStudioCode` | `brew install --cask visual-studio-code` |

- **Node는 반드시 24 버전**입니다(`package.json`의 `engines`).
- Docker Desktop은 Windows에서 WSL2가 필요합니다. 설치 뒤 Docker Desktop을 실행해 Running인지 확인합니다.
- Supabase CLI는 개발 의존성으로 설치되므로 따로 설치하지 않고 `npx supabase ...`로 실행합니다.

```bash
git --version   # 버전이 나오면 OK
node -v         # v24로 시작해야 함
docker info     # 오류 없이 정보가 나와야 함
```

## 4. 처음 한 번 설정

```bash
git clone https://github.com/INFOSYS-COUNCIL/council-platform.git
cd council-platform
git switch dev               # 개발은 dev에서 시작한다 (8절)
npm ci                       # package-lock.json 그대로 설치
cp .env.example .env.local   # 환경변수 파일 만들기
npx supabase start           # 로컬 DB 시작 (처음엔 Docker 이미지를 받느라 오래 걸림)
npx supabase status          # 출력된 값을 .env.local에 채우기
```

| `.env.local` 변수 | `supabase status`의 항목 |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (보통 `http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) |

Secret key나 service_role key는 `.env.local`에도 넣지 않습니다.

### 로컬에서 Google 로그인 (선택)

없어도 DB 권한은 pgTAP 테스트로 확인할 수 있습니다. 화면까지 로그인해 보려면:

1. Google Cloud Console에서 OAuth 클라이언트(웹)를 만들고 Redirect URI에 `http://127.0.0.1:54321/auth/v1/callback` 추가
2. `supabase/.env`(새 파일, 커밋 금지)에 `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...` 입력
3. `npx supabase stop` → `npx supabase start`
4. 로컬 승인 명단은 비어 있으므로, 회장단으로 들어가려면 Studio(http://127.0.0.1:54323) SQL에서 아래 "첫 회장단 등록"을 자기 학교 이메일로 실행

## 5. 매일 실행

```bash
npx supabase start   # Docker Desktop을 먼저 켜 둘 것
npm run dev          # http://localhost:3000
```

작업이 끝나면 `npx supabase stop`으로 DB를 끕니다. 데이터는 남아 있습니다.

## 6. 로컬 DB 다루기

```bash
npx supabase db reset --local    # 로컬 DB를 지우고 Migration + seed.sql 다시 적용
npx supabase test db             # pgTAP 테스트
npx supabase migration new <이름> # 새 Migration 파일
npm run db:types                 # DB 구조가 바뀌면 TypeScript 타입 다시 생성
```

- **`db reset`은 반드시 `--local`로만** 실행합니다. 공유 dev/prod DB는 절대 초기화하지 않습니다.
- DB 구조는 Studio에서 직접 바꾸지 말고 **Migration 파일로만** 바꿉니다. `supabase/seed.sql`에는 **가짜 데이터만** 넣습니다.
- 새 테이블은 API에 자동으로 노출되지 않습니다. Migration에 `grant`와 RLS 정책을 함께 적습니다. 권한 판정 함수는 `private` 스키마에 둡니다(`private.is_member(term_id)`, `private.is_executive(term_id)` 등).

## 7. 코드 검사

PR 전에 모두 통과해야 하고, CI도 같은 검사를 돌립니다.

```bash
npm run lint
npm run typecheck
npm test
npm run build
npx supabase test db
```

## 8. 브랜치와 배포 흐름

```text
feat/INF-101 ──PR(Merge commit)──▶ dev ──PR(담당자 승인, Merge commit)──▶ main ──▶ Vercel 운영 배포
   (dev에서 만든다)                (개발 통합, Preview)                    (운영)
```

1. **개발은 `dev`에서 시작합니다.** `git switch dev` → `git pull` → `git switch -c feat/INF-101`(Issue 키만 붙인다. `fix/`, `docs/`도 같음)
2. 기능 PR의 base는 **`dev`**입니다. CI(`app`·`db`)와 담당자 승인을 받으면 **Create a merge commit**으로 `dev`에 합칩니다.
3. 운영 반영은 **`dev` → `main` PR**로만 합니다. 담당자가 승인하면 **Create a merge commit**으로 합치고, `main`에 들어가면 Vercel이 운영에 배포합니다. `main`에 다른 브랜치 PR을 올리면 CI가 막습니다.
4. `main`·`dev` 모두 직접 push·force push 금지입니다(브랜치 보호).

### DB 변경(Migration)이 있을 때

배포(Vercel)와 DB 변경(Supabase)은 따로 일어납니다. 화면 코드보다 DB가 먼저 바뀌어 있어야 합니다.

| 시점 | 적용할 DB |
| --- | --- |
| 기능 PR을 `dev`에 합치기 직전 | `council-dev` (Preview·`dev`가 쓰는 DB) |
| `dev` → `main` PR을 합치기 직전 | `council-prod` (운영 DB) |

```bash
npx supabase login                                   # 처음 한 번
npx supabase link --project-ref <dev 또는 prod ref>   # 대상 프로젝트 선택
npx supabase db push --dry-run --linked              # 적용할 Migration 목록만 확인
npx supabase db push --linked                        # 실제 적용
npx supabase link --project-ref <dev ref>            # 끝나면 dev로 되돌려 둔다 (prod 실수 방지)
```

원격 DB에는 `db reset`을 절대 쓰지 않고, `seed.sql`은 원격에 들어가지 않습니다.

## 9. 새 환경 설정 (리드)

### Vercel

- Production Branch: `main`. 그 밖의 브랜치(`dev`, 기능 브랜치)는 Preview로 배포됩니다.
- 환경변수: Production에는 `council-prod`, Preview에는 `council-dev`의 `NEXT_PUBLIC_SUPABASE_URL`·`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

### Supabase 대시보드 (dev·prod 각각)

1. Authentication → Sign In / Providers: **Google**만 켜고 Client ID·Secret 입력(Redirect URI: `https://<프로젝트ref>.supabase.co/auth/v1/callback`)
2. Authentication → URL Configuration: Site URL은 배포 주소, Redirect URLs에 `http://localhost:3000/auth/callback`, 배포 주소·Preview 주소 패턴의 `/auth/callback`
3. Authentication → Hooks → **Before User Created** → `public.hook_before_user_created`
4. Realtime → Settings → **Allow public access 끄기** (회의록은 Private Channel + RLS)
5. 학교 계정과 외부 Gmail로 한 번씩 로그인해, 외부 Gmail이 거부되는지 확인

Storage Bucket과 그 정책은 Migration이 만듭니다.

### 첫 회장단 등록 (기수마다 한 번, 비상 절차)

회장단이 아무도 없을 때만 씁니다. 그 뒤 구성원 등록은 회장단 화면에서 합니다. 실제 이메일은 실행할 때만 입력하고 저장소에 남기지 않습니다.

```sql
-- 1) 기수가 없으면 만든다 (ACTIVE는 하나만 가능)
insert into public.terms (name, status, starts_on, ends_on)
values ('2027 제N대 학생회', 'ACTIVE', '2027-03-01', '2028-02-28')
returning id;

-- 2) 그 기수의 첫 회장단 승인 행
select private.bootstrap_first_executive('<위에서 나온 기수 id>', '<회장 학교 이메일>');
```

그 사람이 다시 로그인하면 회장단이 됩니다.

## 10. 폴더 구조

```text
src/
  app/
    (member)/          로그인한 사람의 화면 (구성원은 사이드바, 학생은 위쪽 메뉴. layout.tsx)
      dashboard/ tasks/ team-tasks/ schedule/ finance/ guides/
      meetings/ pages/ cards/ photos/ council/suggestions/ suggestions/
      admin/           회장단·국장 관리 화면
      me/              내 계정
    login/ auth/       학교 Google 로그인, 세션 교환, 로그아웃
    welcome/           처음 로그인 때 이름·학번·전화번호 입력과 동의
    page.tsx           메인 화면
  components/ui/       공용 부품 (버튼, 폼 칸, ActionForm, DialogButton, ManageMenu 등)
  lib/<영역>/          영역별 이름표·조회·계산
  lib/supabase/        Supabase 클라이언트, DB 타입(database.types.ts, 직접 수정 금지)
  lib/auth/            로그인·소속 확인(requireUser, requireMember)
supabase/
  migrations/          DB 구조·RLS·함수의 변경 이력
  tests/               pgTAP 권한 테스트
  seed.sql             로컬용 가짜 데이터
```

서버에서 "누가 로그인했는가"는 `supabase.auth.getClaims()`로 판단합니다. 쿠키를 읽는 컴포넌트는 `<Suspense>` 안에 둡니다(Cache Components).

## 11. 절대 하지 말 것

- 비밀 키(Secret key, service_role key, OAuth Client Secret, DB 비밀번호)를 코드·Issue·PR·단톡에 붙여 넣기
- 실제 학생 정보를 Migration·Seed·테스트에 넣기
- 공유 DB에서 `db reset` 하기

비밀 값이 유출되면 즉시 리드에게 알리고 키를 폐기·재발급합니다.
