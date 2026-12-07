import Link from "next/link";
import StaticHeader from "@/components/game/StaticHeader";
import SiteFooter from "@/components/game/SiteFooter";

export const metadata = { title: "页面不存在 · 互联网牛马黑话大挑战" };

export default function NotFound() {
  return (
    <div className="shell">
      <StaticHeader />
      <main className="challenge-menu">
        <h1>这条指令不存在</h1>
        <p className="menu-deck">
          链接可能写错了，或者这轮对局已经被清空。回首页重新抽十道题，比在这找更快。
        </p>
        <div className="top-gap">
          <Link className="button primary" href="/">
            回到首页
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}