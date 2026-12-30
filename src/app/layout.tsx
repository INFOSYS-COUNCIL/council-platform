import type { Metadata, Viewport } from "next";
import {
  Geist,
  Geist_Mono,
  Noto_Serif_KR,
} from "next/font/google";
import { getCouncilProfile, getPlatformName } from "@/lib/site";
import { backgroundStyle, brandStyle } from "@/lib/brand";
import { THEME_SCRIPT } from "@/lib/theme";
import { Suspense } from "react";
import { StudentViewExit } from "@/components/account/student-view-exit";
import { Interactions } from "@/components/ui/interactions";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const gaonFont = Noto_Serif_KR({
  variable: "--font-gaon-serif",
  weight: ["600", "900"],
  subsets: ["latin"],
  preload: false,
  fallback: ["Cafe24 Classictype", "serif"],
});

export const viewport: Viewport = { interactiveWidget: "resizes-content" };

// 탭 제목은 "<화면> | <학생회 이름>". 각 page는 화면 이름만 적는다.
export async function generateMetadata(): Promise<Metadata> {
  const name = await getPlatformName();
  return { title: { default: name, template: `%s | ${name}` } };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { brandColor, backgroundColor, sidebarColor } =
    await getCouncilProfile();
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      style={{
        ...brandStyle(brandColor),
        ...backgroundStyle(backgroundColor, sidebarColor),
      }}
      data-site-background={backgroundColor ? "" : undefined}
      className={`${geistSans.variable} ${geistMono.variable} ${gaonFont.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster />
        <Interactions />
        <Suspense fallback={null}>
          <StudentViewExit />
        </Suspense>
      </body>
    </html>
  );
}
