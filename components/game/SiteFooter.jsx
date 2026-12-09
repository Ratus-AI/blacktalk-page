import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav aria-label="站内导航">
        <Link href="/leaderboard">排行榜</Link>
      </nav>
    </footer>
  );
}
