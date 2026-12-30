import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // 행사 기능은 2차 QA에서 뺐다. 옛 주소는 일정으로 보낸다
  async redirects() {
    return [
      { source: "/events", destination: "/schedule", permanent: false },
      { source: "/events/:path*", destination: "/schedule", permanent: false },
      { source: "/admin/team-tasks", destination: "/team-tasks", permanent: true },
    ];
  },
  partialPrefetching: true,
  // 한 번 본 화면은 30초 동안 서버를 기다리지 않고 바로 보여 준다. 저장(Server Action의 refresh())하면 곧바로 비워진다.
  // 그래서 쓰기 Action은 redirect()만 하지 말고 refresh()도 부른다
  experimental: { staleTimes: { dynamic: 30 } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
