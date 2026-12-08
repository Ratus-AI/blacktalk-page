import Link from "next/link";
import { notFound } from "next/navigation";
import { RadarPlot } from "@/components/game/RadarPlot";
import { getDb } from "@/lib/api-helpers";
import { getRun, rankOf } from "@/lib/db";
import { buildRunPayload, isCompatibleRun } from "@/lib/run-service";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const run = getRun(getDb(), id);
  if (!run || run.status !== "finished") return { title: "分享页不存在" };
  return {
    title: `${run.playerName} 的挑战成绩 · ${run.correct}/10`,
    description: `${run.playerName} 在「互联网牛马黑话大挑战」答对 ${run.correct}/10，看看六项能力雷达图。`,
    robots: { index: false, follow: false },
    openGraph: {
      title: `${run.playerName} 的挑战成绩 · ${run.correct}/10`,
      description: "读懂上司的十条指令，看看这份能力雷达图。",
    },
  };
}

export default async function SharePage({ params }) {
  const { id } = await params;
  const db = getDb();
  const run = getRun(db, id);
  if (!run || run.status !== "finished" || !isCompatibleRun(run)) notFound();

  const payload = buildRunPayload(run, { rank: rankOf(db, run) });
  const result = payload.result;

  return (
    <main className="share-page">
      <article className="share-sheet" aria-labelledby="share-name">
        <p className="share-kicker">互联网牛马黑话大挑战</p>
        <h1 className="share-name" id="share-name">
          {payload.playerName}
        </h1>
        <p className="share-challenge">
          {payload.challenge.title} · {payload.challenge.difficulty}难度
        </p>

        <p className="share-score">
          {result.correct}
          <small> / {result.total}</small>
        </p>
        <span className={`share-stamp${result.passed ? " passed" : ""}`}>
          {result.passed ? (
            <>
              <span className="share-check" aria-hidden="true">
                ✓
              </span>
              转正通过
              <span className="share-spark" aria-hidden="true">
                ✦
              </span>
            </>
          ) : (
            "继续挑战"
          )}
        </span>

        <RadarPlot ratings={result.ratings} />
        <p className="share-note">六项分数来自本轮挑战</p>

        <div className="share-cta">
          <Link className="button primary" href="/">
            我也去试试
          </Link>
        </div>
      </article>
    </main>
  );
}
