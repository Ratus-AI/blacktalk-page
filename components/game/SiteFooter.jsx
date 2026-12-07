import Link from "next/link";

/** 静态页脚：把榜单、数据页接进游戏，不抢游戏主流程。 */
export default function SiteFooter({ edition = "desktop" }) {
  return (
    <footer className="site-footer">
      <nav aria-label="站内导航">
        <Link href="/leaderboard">排行榜</Link>
        <Link href="/stats">数据看板</Link>
        {edition === "mobile" ? <Link href="/">桌面版</Link> : <Link href="/mobile">手机版</Link>}
      </nav>
      <p>复刻自「向量科技 · 互联网牛马黑话大挑战」 · Next.js + SQLite</p>
    </footer>
  );
}