/** @type {import('next').NextConfig} */
const nextConfig = {
  // 部署在共享 ALB 的 /channel/xxx 下时由构建参数注入；本地默认根路径。
  basePath: process.env.NEXT_PUBLIC_BASE_PATH ?? "",
  reactStrictMode: true,
  poweredByHeader: false,
  // better-sqlite3 是原生模块，交给 Node 直接 require，不参与打包
  serverExternalPackages: ["better-sqlite3"],
  async headers() {
    return [
      {
        // 对局与榜单都是实时数据，禁止中间层缓存
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/:path*",
        headers: [{ key: "X-Content-Type-Options", value: "nosniff" }],
      },
    ];
  },
};
export default nextConfig;