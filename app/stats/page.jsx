import { getDb } from "@/lib/api-helpers";
import { eventStats, stats } from "@/lib/db";
import { AXES } from "@/lib/game/constants";
import { CHALLENGES } from "@/lib/game/challenges";
import { formatDuration } from "@/lib/game/text";
import BoardTrack from "@/components/game/BoardTrack";
import EventOverview from "@/components/game/EventOverview";
import SiteFooter from "@/components/game/SiteFooter";
import StaticHeader from "@/components/game/StaticHeader";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "数据看板 · 互联网牛马黑话大挑战",
  description: "每日行为埋点、各档通过率、最常答错的题与六项能力均值。",
};

const LEVEL_LABELS = { friendly: "简", normal: "中", hard: "难" };

export default async function StatsPage({ searchParams }) {
  const params = await searchParams;
  const days = params?.days === "30" ? 30 : 7;
  const db = getDb();
  const summary = stats(db);
  const report = eventStats(db, days);
  const byChallenge = new Map(summary.byChallenge.map((row) => [row.challengeId, row]));

  return (
    <div className="shell">
      <StaticHeader />
      <BoardTrack view="stats" />

      <main className="stats-page">
        <section className="stats-block full">
          <h1>黑话挑战数据看板</h1>
          <p className="deck">累计对局</p>
          <dl className="summary-metrics">
            <div>
              <dt>开局</dt>
              <dd>{summary.started}</dd>
            </div>
            <div>
              <dt>完成</dt>
              <dd>{summary.finished}</dd>
            </div>
            <div>
              <dt>转正</dt>
              <dd>{summary.passed}</dd>
            </div>
            <div>
              <dt>平均答对</dt>
              <dd>
                {summary.avgCorrect.toFixed(1)}
                <small> /10</small>
              </dd>
            </div>
          </dl>
        </section>

        <EventOverview days={days} report={report} />

        <section className="stats-block">
          <h2>三档难度</h2>
          <p className="deck">通过线 6 / 10，越难的档陷阱题越多。</p>
          <div className="diff-bars">
            {CHALLENGES.map((challenge) => {
              const row = byChallenge.get(challenge.id);
              const rate = row ? Math.round(row.passRate * 100) : 0;
              return (
                <div className="diff-bar" key={challenge.id}>
                  <div className="diff-bar-head">
                    <span>
                      {challenge.title} · {challenge.boss} · 陷阱 {challenge.trapCount}
                    </span>
                    <b>{row ? `${rate}%` : "—"}</b>
                  </div>
                  <div className="diff-track">
                    <div
                      className={`diff-fill ${challenge.id}`}
                      style={{ width: `${row ? rate : 0}%` }}
                    />
                  </div>
                  <span className="board-meta">
                    {row?.started ?? 0} 局开局 · {row?.finished ?? 0} 局完成 · 平均答对{" "}
                    {row ? row.avgCorrect.toFixed(1) : "—"} · 平均用时{" "}
                    {row?.finished ? formatDuration(row.avgElapsedMs) : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="stats-block">
          <h2>最常答错的题</h2>
          <p className="deck">最近 {summary.sampleSize} 轮完成对局，单题至少 3 次作答才入榜。</p>
          {summary.hardest.length ? (
            <ol className="hard-list">
              {summary.hardest.map((item) => (
                <li key={`${item.challengeId}:${item.id}`}>
                  <span className="hard-tag">{LEVEL_LABELS[item.challengeId] ?? "?"}</span>
                  <span className="hard-title">
                    {item.title}
                    <small>
                      {item.id} · 作答 {item.attempts} 次 · 正确 {item.correct} 次
                      {item.isTrap ? " · 陷阱题" : ""}
                    </small>
                  </span>
                  <span className="hard-rate">{Math.round(item.accuracy * 100)}%</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="board-empty">完成对局还不够多，等几轮之后这里会显示正确率最低的题。</p>
          )}
        </section>

        <section className="stats-block">
          <h2>六项能力均值</h2>
          <p className="deck">最近 {summary.sampleSize} 轮完成对局。</p>
          <dl className="axis-rows">
            {AXES.map((axis) => {
              const row = summary.axes.find((item) => item.id === axis.id);
              const value = Math.round(row?.avg ?? 0);
              return (
                <div className="axis-row" key={axis.id}>
                  <dt>{axis.name}</dt>
                  <div className="axis-track">
                    <div className="axis-fill" style={{ width: `${value}%` }} />
                  </div>
                  <dd>{value}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
