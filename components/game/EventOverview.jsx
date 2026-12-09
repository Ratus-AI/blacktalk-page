import Link from "next/link";
import { EVENT_KINDS } from "@/lib/validation";

const LABELS = {
  run_start: "开局",
  answer: "提交答案",
  run_finish: "结算",
  share_open: "打开分享图",
  share_link: "触发分享链接",
  rules_open: "打开规则",
  board_view: "榜单与看板浏览",
};

const number = new Intl.NumberFormat("zh-CN");
const shortDate = (date) => date.slice(5).replace("-", "/");

export default function EventOverview({ days, report }) {
  const { total, activeBrowsers, daily, byKind, boardViews } = report;
  const first = daily[0].date;
  const last = daily.at(-1).date;
  const peak = Math.max(...daily.map(({ count }) => count));
  const countFor = (kind) => number.format(byKind.get(kind) ?? 0);
  const metrics = [
    ["事件总数", number.format(total)],
    ["活跃浏览器（去重）", number.format(activeBrowsers)],
    [LABELS.share_open, countFor("share_open")],
    [LABELS.share_link, countFor("share_link")],
  ];

  return (
    <section className="stats-block full event-overview" aria-labelledby="event-overview-title">
      <div className="event-overview-head">
        <div>
          <h2 id="event-overview-title">行为埋点</h2>
          <p className="deck">
            <time dateTime={first}>{first}</time> 至 <time dateTime={last}>{last}</time> · UTC+8
          </p>
        </div>
        <nav className="event-range" aria-label="埋点统计时间范围">
          {[7, 30].map((period) => (
            <Link
              key={period}
              className="board-tab"
              href={`/stats?days=${period}`}
              scroll={false}
              aria-current={days === period ? "page" : undefined}
            >
              近 {period} 天
            </Link>
          ))}
        </nav>
      </div>

      <dl className="summary-metrics">
        {metrics.map(([label, count]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>

      <div className="event-overview-grid">
        <section className="event-chart-panel" aria-labelledby="event-trend-title">
          <h3 id="event-trend-title">每日事件</h3>
          {total > 0 ? (
            <>
              <div className="event-chart" aria-hidden="true">
                <div className="event-chart-scale"><span>{number.format(peak)}</span><span>0</span></div>
                <div className="event-chart-days" style={{ "--event-days": days }}>
                  {daily.map(({ date, count }) => (
                    <div className="event-chart-day" key={date} title={`${date} · ${number.format(count)} 次`}>
                      <span style={{ height: `${(100 * count) / peak}%` }} />
                    </div>
                  ))}
                </div>
                <div className="event-chart-dates"><span>{shortDate(first)}</span><span>{shortDate(last)}</span></div>
              </div>
              <details className="event-daily">
                <summary>查看每日明细</summary>
                <dl>
                  {daily.map(({ date, count }) => (
                    <div key={date}>
                      <dt><time dateTime={date}>{shortDate(date)}</time></dt>
                      <dd>{number.format(count)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            </>
          ) : (
            <p className="board-empty">这个时间范围内还没有事件。</p>
          )}
        </section>

        <section className="event-count-panel" aria-labelledby="event-count-title">
          <h3 id="event-count-title">各类事件</h3>
          <table className="event-counts" aria-labelledby="event-count-title">
            <thead><tr><th scope="col">事件</th><th scope="col">次数</th></tr></thead>
            <tbody>
              {EVENT_KINDS.map((kind) => (
                <tr key={kind}>
                  <th scope="row">
                    {LABELS[kind] ?? kind}
                    {kind === "board_view" && (
                      <small>排行榜 {number.format(boardViews.leaderboard)} · 看板 {number.format(boardViews.stats)}</small>
                    )}
                  </th>
                  <td>{countFor(kind)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </section>
  );
}
