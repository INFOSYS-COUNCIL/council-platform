import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { FOCUS_RING, SecondaryLinkButton } from "@/components/ui/link-button";
import { PRIVACY_VERSION } from "@/lib/auth/private-info";
import { getCouncilName } from "@/lib/site";

export const metadata: Metadata = { title: "개인정보처리방침" };

// 로그인 전에도 볼 수 있다(proxy 예외). 동의 문구(PRIVACY_VERSION)를 바꾸면 이 내용도 함께 고친다.
// 새로 개인정보를 받거나 외부 서비스에 맡기는 기능을 만들면 아래 표에도 적는다.
const COLLECTED = [
  {
    title: "회원 정보",
    rows: [
      ["필수 항목", "학교 Google 계정 이메일, 이름, 학번"],
      ["선택 항목", "휴대전화 번호 (학생회 모집에 지원할 때는 필요합니다)"],
      ["목적", "로그인과 본인 확인, 건의 처리 결과와 행사 안내 등 학생회 연락"],
      ["볼 수 있는 사람", "이름·이메일은 본인과 학생회 구성원, 학번·전화번호는 본인과 현재 기수 회장단"],
      ["보관 기간", "계정을 삭제할 때까지"],
    ],
  },
  {
    title: "학생회 지원서",
    rows: [
      ["항목", "이름, 학번, 이메일, 휴대전화 번호, 지원 국, 질문에 적은 답변, 면접 일정·기록, 평가, 결과"],
      ["목적", "학생회 구성원 선발과 결과 안내, 선발 과정에 대한 문의 대응"],
      ["볼 수 있는 사람", "본인(평가·면접 기록 제외), 회장단, 지원한 국의 국장, 회장단이 지정한 검토자"],
      ["보관 기간", "결과 발표일부터 5년 (발표하지 않은 모집은 접수 마감일부터 5년). 그 전에 계정을 삭제하면 함께 지웁니다."],
    ],
  },
  {
    title: "건의",
    rows: [
      ["항목", "건의 제목·내용, 작성자, 처리 과정에서 주고받은 메시지"],
      ["목적", "건의 접수와 처리, 답변"],
      ["볼 수 있는 사람", "작성자 이름은 회장·부회장만 봅니다. 공개된 건의도 다른 학생에게 작성자를 보여 주지 않습니다."],
      ["보관 기간", "학생회 기록으로 보관합니다. 계정을 삭제하면 작성자를 알 수 없게 바꿉니다."],
    ],
  },
  {
    title: "학생회 구성원 정보",
    rows: [
      ["항목", "소속 국, 직책, 활동 기간, 승인 명단(이메일·학번), 연락처 명단, 업무·회의록·일정 등의 작성자와 담당자 기록"],
      ["목적", "학생회 업무 운영, 권한 확인, 다음 기수 인수인계"],
      ["공개", "현재 구성원의 이름·소속 국·직책은 첫 화면 조직도에 공개되어 로그인하지 않은 사람도 볼 수 있습니다."],
      ["보관 기간", "학생회 기록으로 보관합니다. 활동이 끝난 뒤 계정을 삭제하면 이름을 ‘탈퇴한 사용자’로 바꿉니다."],
    ],
  },
  {
    title: "사진과 재무 서류",
    rows: [
      ["항목", "갤러리에 올린 행사 사진, 재무 서류에 적힌 이름 등"],
      ["목적", "학생회 활동 공유, 학생회비 집행과 증빙"],
      ["볼 수 있는 사람", "사진은 로그인한 학생, 재무 서류는 재무국과 회장단(민감 문서는 재무국장과 회장단)"],
      ["보관 기간", "학생회가 삭제할 때까지. 사진에 나온 사람이 삭제를 요청하면 지체 없이 지웁니다."],
    ],
  },
  {
    title: "자동으로 생기는 정보",
    rows: [
      ["항목", "로그인 시각, 접속 IP 주소, 브라우저 종류"],
      ["목적", "로그인 유지, 오류 확인과 부정 이용 방지"],
      ["보관 기간", "로그인 정보는 계정을 삭제할 때까지, 서버 접속 기록은 아래 위탁 업체가 정한 기간까지"],
    ],
  },
] as const;

const PROCESSORS = [
  {
    name: "Supabase",
    detail: "데이터베이스, 로그인, 파일 저장. 위에 적은 모든 항목을 대한민국 서울 리전에 저장합니다.",
    href: "https://supabase.com/privacy",
  },
  {
    name: "Vercel",
    detail: "사이트 운영 서버(대한민국 서울 리전). 화면을 보여 주는 과정에서 정보를 처리하며 접속 기록이 남습니다.",
    href: "https://vercel.com/legal/privacy-policy",
  },
  {
    name: "Google",
    detail: "학교 계정 로그인, 학생회가 저장하기를 누른 재무 서류의 Google Drive 보관",
    href: "https://policies.google.com/privacy?hl=ko",
  },
] as const;

const LINK = `underline ${FOCUS_RING}`;

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 sm:px-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          <CouncilName /> 개인정보처리방침
        </h1>
        <p className="text-sm leading-relaxed text-muted">
          한양대학교 정보시스템학과 학생회 <CouncilName />
          (이하 ‘학생회’)은 이 사이트를 운영하면서 아래와 같이 개인정보를
          처리합니다. 시행일 {PRIVACY_VERSION}
        </p>
      </div>

      <Part n={1} title="수집하는 정보와 목적, 보관 기간">
        <p>적힌 목적으로만 쓰고, 목적이 바뀌면 다시 동의를 받습니다. 주민등록번호와 건강 정보 같은 민감한 정보는 받지 않습니다.</p>
        {COLLECTED.map(({ title, rows }) => (
          <section key={title} className="space-y-2">
            <h3 className="font-semibold">{title}</h3>
            <dl className="workspace-list">
              {rows.map(([term, detail]) => (
                <div key={term} className="grid gap-2 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
                  <dt className="font-medium">{term}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </Part>

      <Part n={2} title="동의를 거부할 권리">
        <p>동의하지 않을 수 있습니다. 필수 항목에 동의하지 않으면 로그인이 필요한 기능을 쓸 수 없고, 지원서 항목에 동의하지 않으면 모집에 지원할 수 없습니다. 전화번호는 적지 않아도 다른 기능을 그대로 쓸 수 있습니다.</p>
      </Part>

      <Part n={3} title="다른 곳에 제공">
        <p>개인정보를 팔거나 광고에 쓰지 않으며, 본인이 동의했거나 법에 따라 요구받은 경우가 아니면 다른 곳에 제공하지 않습니다.</p>
      </Part>

      <Part n={4} title="처리를 맡긴 업체와 국외 이전">
        <p>사이트 운영을 위해 아래 업체의 서비스를 씁니다. 모두 해외에 본사를 둔 업체라 장애 대응 등 서비스 운영 과정에서 국외에서 정보에 접근하거나 처리할 수 있습니다. 정보는 사이트를 이용할 때 암호화된 통신(HTTPS)으로 전송되며, 위의 보관 기간까지 보관합니다. 원하지 않으면 계정을 삭제해 중단할 수 있습니다.</p>
        <ul className="workspace-list">
          {PROCESSORS.map(({ name, detail, href }) => (
            <li key={name} className="grid gap-2 p-4 sm:grid-cols-[9rem_1fr] sm:gap-4">
              <span className="font-medium">{name}</span>
              <span>
                {detail}{" "}
                <a href={href} target="_blank" rel="noreferrer" className={LINK}>
                  {name} 개인정보 안내와 연락처
                </a>
              </span>
            </li>
          ))}
        </ul>
        <p>글꼴은 jsDelivr에서 불러오므로 접속할 때 IP 주소가 jsDelivr에 전달됩니다.</p>
      </Part>

      <Part n={5} title="파기 절차와 방법">
        <ul className="list-disc space-y-2 pl-6">
          <li>보관 기간이 지났거나 목적을 이룬 정보는 지체 없이 되살릴 수 없게 삭제합니다.</li>
          <li>보관 기간이 지난 지원서는 매일 새벽 자동으로 삭제합니다. 답변·평가·면접 기록·결과도 함께 지웁니다.</li>
          <li>계정을 삭제하면 이메일·이름·학번·전화번호·지원서·알림을 바로 지웁니다. 업무·회의록·건의 등 학생회 기록은 작성자를 알 수 없게 바꾸어 남깁니다. 글 본문에 직접 적은 이름 등은 자동으로 지워지지 않으니 삭제를 요청해 주세요.</li>
          <li>내려받거나 출력한 자료는 쓰임이 끝나면 파일을 지우거나 파쇄합니다.</li>
        </ul>
      </Part>

      <Part n={6} title="이용자의 권리와 행사 방법">
        <ul className="list-disc space-y-2 pl-6">
          <li>내 계정에서 내 정보를 보고, 전화번호를 고치거나 지우고, 계정을 직접 삭제할 수 있습니다.</li>
          <li>이름·학번 정정, 처리 정지, 동의 철회, 사진·글 삭제는 아래 보호책임자에게 요청해 주세요. 본인인지 확인한 뒤 10일 안에 처리하고 결과를 알려 드립니다.</li>
          <li>학생회 활동 중인 구성원은 업무 인계가 필요하므로 회장단이 소속을 종료한 뒤 계정을 삭제할 수 있습니다.</li>
          <li>졸업 등으로 로그인할 수 없으면 회장단이 대신 삭제합니다. 대리인을 통해서도 요청할 수 있습니다.</li>
        </ul>
      </Part>

      <Part n={7} title="안전하게 지키기 위한 조치">
        <ul className="list-disc space-y-2 pl-6">
          <li>학교 Google 계정으로만 로그인하며 비밀번호는 저장하지 않습니다.</li>
          <li>역할에 따라 볼 수 있는 정보를 데이터베이스에서 제한합니다.</li>
          <li>모든 통신을 HTTPS로 암호화하고, 올린 파일은 권한이 있는 사람만 볼 수 있습니다.</li>
          <li>활동이 끝난 구성원의 권한은 바로 없앱니다.</li>
        </ul>
      </Part>

      <Part n={8} title="쿠키와 브라우저 저장소">
        <p>로그인을 유지하기 위한 쿠키와 화면 설정, 작성 중인 지원서를 임시로 보관하는 브라우저 저장소를 씁니다. 광고나 방문 추적용 쿠키는 쓰지 않습니다. 브라우저 설정에서 쿠키를 막거나 지울 수 있으며, 막으면 로그인할 수 없습니다.</p>
      </Part>

      <Part n={9} title="개인정보 보호책임자">
        <p>
          책임자: 정보시스템학과 학생회장
          <br />
          이메일:{" "}
          <a href="mailto:goms1107@hanyang.ac.kr" className={LINK}>goms1107@hanyang.ac.kr</a>
          <br />
          열람·정정·삭제 요청과 문의를 받습니다. 사이트의{" "}
          <Link href="/suggestions/new" className={LINK}>건의하기</Link>
          로 보내도 됩니다.
        </p>
      </Part>

      <Part n={10} title="도움받을 수 있는 곳">
        <ul className="list-disc space-y-2 pl-6">
          <li>개인정보분쟁조정위원회: 1833-6972, www.kopico.go.kr</li>
          <li>개인정보침해신고센터: 118, privacy.kisa.or.kr</li>
          <li>대검찰청: 1301, www.spo.go.kr</li>
          <li>경찰청: 182, ecrm.police.go.kr</li>
        </ul>
      </Part>

      <Part n={11} title="방침이 바뀔 때">
        <p>내용이 바뀌면 이 화면에 시행일과 함께 알립니다. 수집 항목이나 목적처럼 중요한 내용이 바뀌면 다음에 접속할 때 다시 동의를 받습니다.</p>
      </Part>

      {/* 로그인 화면·하단 링크 등 어디서 왔든 갈 수 있는 곳으로 돌려보낸다(정보 입력 전이면 홈이 다시 입력 화면으로 보낸다) */}
      <SecondaryLinkButton icon="arrow-left" href="/">홈으로</SecondaryLinkButton>
    </main>
  );
}

function Part({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 text-sm leading-relaxed">
      <h2 className="text-lg font-semibold">
        {n}. {title}
      </h2>
      {children}
    </section>
  );
}

function CouncilName() {
  return (
    <Suspense fallback="학생회">
      <Name />
    </Suspense>
  );
}
async function Name() {
  return <>{await getCouncilName()}</>;
}
