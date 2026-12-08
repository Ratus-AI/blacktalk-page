import Link from "next/link";

/** 静态页脚：把榜单、数据页接进游戏，不抢游戏主流程。 */
export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav aria-label="站内导航">
        <Link href="/leaderboard">排行榜</Link>
        <Link href="/stats">数据看板</Link>
      </nav>
    </footer>
  );
}