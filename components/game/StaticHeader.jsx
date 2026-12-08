import Link from "next/link";

/** 榜单/数据页用的静态页头：只留返回首页的 logo 和右侧入口。 */
export default function StaticHeader({ actionHref = "/", actionLabel = "返回挑战" }) {
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="返回游戏首页">
        <span className="logo" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </Link>
      <Link className="mini-button" href={actionHref}>
        {actionLabel}
      </Link>
    </header>
  );
}
