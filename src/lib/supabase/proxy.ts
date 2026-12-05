import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// 매 요청마다 만료된 인증 토큰을 갱신해 쿠키에 다시 써 준다.
// 로그인하지 않았으면 공개 화면(메인·학생회 모집 공고·로그인·개인정보처리방침) 말고는 로그인 화면으로 보낸다.
// 그 밖의 권한은 여기서 보지 않는다. 실제 권한은 DB(RLS)와 서버 코드에서 검사한다.
const PUBLIC_PATHS = ["/login", "/auth/", "/privacy", "/recruit"];
const isPublic = (pathname: string) =>
  pathname === "/" ||
  PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`),
  );

export async function updateSession(request: NextRequest) {
  // 정보 입력 화면으로 보낼 때 원래 가던 곳을 기억하게 서버 컴포넌트에 지금 경로를 알린다
  request.headers.set(
    "x-pathname",
    request.nextUrl.pathname + request.nextUrl.search,
  );
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // 인증 쿠키가 담긴 응답이 CDN에 캐시되지 않게 한다.
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // createServerClient와 이 호출 사이에 다른 코드를 넣지 않는다.
  // getClaims()가 JWT를 검증하면서 필요하면 토큰을 갱신한다.
  const { data } = await supabase.auth.getClaims();

  const { pathname, search } = request.nextUrl;
  if (!data?.claims && !isPublic(pathname)) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search =
      pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(login);
  }

  return response;
}
