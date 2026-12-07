import Link from "next/link";
import { getDb } from "@/lib/api-helpers";
import { leaderboard, stats } from "@/lib/db";
import { CHALLENGES } from "@/lib/game/challenges";
import { formatDuration } from "@/lib/game/text";
import BoardTrack from "@/components/game/BoardTrack";
import SiteFooter from "@/components/game/SiteFooter";
import StaticHeader from "@/components/game/StaticHeader";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "排行榜 · 互联网牛马黑话大挑战",
  description: "三档难度的转正成绩榜，按答对题数和总用时排序。",
};

const BOARDS = [
  { id: "", label: "全部" },
  ...CHALLENGES.map((challenge) => ({ id: challenge.id, label: challenge.title })),
];

export default async function LeaderboardPage({ searchParams }) {
  const params = (await searchParams) ?? {};
  const challengeId = CHALLENGES.some((challenge) => challenge.id === params.difficulty)
    ? params.difficulty
    : "";
  const active = CHALLENGES.find((challenge) => challenge.id === challengeId) ?? null;

  const db = getDb();
  const rows = leaderboard(db, { challengeId, limit: 30 });
  const summary = stats(db);
  const byChallenge = new Map(summary.byChallenge.map((row) => [row.challengeId, row]));

  return (
    <div className="shell">
      <StaticHeader note="成绩榜" />
      <BoardTrack view="leaderboard" challengeId={challengeId} />

      <main className="board-page">
        <section className="challenge-menu">
          <div className="board-head">
            <h1>黑话挑战排行榜</h1>
            <span className="mission-tag">前 30 名</span>
          </div>
          <p className="board-deck">
            按答对题数排序，同分看十题总用时。只展示昵称，不展示设备标识。
            {active ? ` 当前：${active.title}（${active.boss}）。` : " 当前：三档合并。"}
          </p>

          <nav className="board-tabs" aria-label="按难度筛选">
            {BOARDS.map((board) => (
              <Link
                key={board.id || "all"}
                className="board-tab"
                href={board.id ? `/leaderboard?difficulty=${board.id}` : "/leaderboard"}
                aria-current={board.id === challengeId ? "page" : undefined}
              >
                {board.label}
              </Link>
            ))}
          </nav>

          {rows.length ? (
            <ol className="board-list">
              {rows.map((run, index) => {
                const challenge = CHALLENGES.find((item) => item.id === run.challengeId);
                return (
                  <li className="board-row" key={run.id}>
                    <span className="board-rank">#{String(index + 1).padStart(2, "0")}</span>
                    <span className="board-name">
                      {run.playerName}
                      <small>
                        {challenge?.title ?? run.challengeId} ·{" "}
                        {new Date(run.finishedAt).toLocaleDateString("zh-CN", {
                          month: "2-digit",
                          day: "2-digit",
                        })}
                      </small>
                    </span>
                    <span className="board-score">
                      {run.correct}
                      <small> /10</small>
                    </span>
                    <span className="board-meta board-traps">
                      陷阱 {run.trapsCorrect}/{challenge?.trapCount ?? 0}
                    </span>
                    <span className="board-meta board-diff">{formatDuration(run.elapsedMs)}</span>
                    <span className={`pill ${run.passed ? "positive" : "negative"}`}>
                      {run.passed ? "转正" : "未过"}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="board-empty">这一档还没有人完成挑战。回首页开一轮，榜首就是你的。</p>
          )}
        </section>

        <aside className="board-side" aria-label="榜单概览">
          <section className="summary-card">
            <h2>完成情况</h2>
            <dl className="summary-metrics">
              <div>
                <dt>完成对局</dt>
                <dd>{summary.finished}</dd>
              </div>
              <div>
                <dt>转正率</dt>
                <dd>{Math.round(summary.passRate * 100)}%</dd>
              </div>
              <div>
                <dt>平均答对</dt>
                <dd>
                  {summary.avgCorrect.toFixed(1)}
                  <small> /10</small>
                </dd>
              </div>
              <div>
                <dt>平均用时</dt>
                <dd>
                  {summary.finished ? formatDuration(summary.avgElapsedMs) : "—"}
                  <small> {summary.finished ? "分:秒" : ""}</small>
                </dd>
              </div>
            </dl>
            <p className="board-deck">
              样本为最近 {summary.sampleSize} 轮完成对局；通过线 6 / 10。
            </p>
          </section>

          <section className="summary-card">
            <h2>各档转正率</h2>
            <div className="diff-bars">
              {CHALLENGES.map((challenge) => {
                const row = byChallenge.get(challenge.id);
                const rate = row ? Math.round(row.passRate * 100) : 0;
                return (
                  <div className="diff-bar" key={challenge.id}>
                    <div className="diff-bar-head">
                      <span>
                        {challenge.title} · {challenge.difficulty}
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
                      {row?.finished ?? 0} 人完成 · {row?.passed ?? 0} 人转正
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </main>

      <SiteFooter />
    </div>
  );
}