import Link from "next/link";

/** 榜单/数据页用的静态页头：不带规则弹窗，只负责带路。 */
export default function StaticHeader({ note = "试用期工作台", actionHref = "/", actionLabel = "返回挑战" }) {
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="向量科技，返回游戏首页">
        <span className="logo" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="wordmark-name">向量科技</span>
        <span className="wordmark-note">{note}</span>
      </Link>
      <Link className="mini-button" href={actionHref}>
        {actionLabel}
      </Link>
    </header>
  );
}