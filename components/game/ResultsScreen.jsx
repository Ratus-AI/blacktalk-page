"use client";

import { useEffect, useRef } from "react";
import { GLOSSARY } from "@/lib/game/glossary";
import { formatDuration } from "@/lib/game/text";

export function RadarPlot({ ratings }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);

    const center = 180;
    const radius = 121;
    const directions = ratings.map((_, index) => {
      const angle = (index * 2 * Math.PI) / ratings.length - Math.PI / 2;
      return { x: Math.cos(angle), y: Math.sin(angle) };
    });
    const point = (direction, fraction) => [
      center + radius * fraction * direction.x,
      center + radius * fraction * direction.y,
    ];
    const polygon = (points) => {
      context.beginPath();
      context.moveTo(...points[0]);
      for (const vertex of points.slice(1)) context.lineTo(...vertex);
      context.closePath();
    };

    context.scale(2, 2);
    context.lineJoin = "round";
    polygon(directions.map((direction) => point(direction, 1)));
    context.fillStyle = "#f7f4ff";
    context.fill();
    context.strokeStyle = "#cdc3eb";
    context.lineWidth = 1.35;
    for (const fraction of [0.25, 0.5, 0.75, 1]) {
      polygon(directions.map((direction) => point(direction, fraction)));
      context.stroke();
    }
    context.beginPath();
    for (const direction of directions) {
      context.moveTo(center, center);
      context.lineTo(...point(direction, 1));
    }
    context.stroke();
    const scored = directions.map((direction, index) => point(direction, ratings[index].score / 100));
    polygon(scored);
    context.fillStyle = "#7658f04d";
    context.fill();
    context.strokeStyle = "#5136e8";
    context.lineWidth = 2.75;
    context.stroke();
    context.fillStyle = "#5136e8";
    for (const [x, y] of scored) {
      context.beginPath();
      context.arc(x, y, 4, 0, 2 * Math.PI);
      context.fill();
    }
  }, [ratings]);

  return (
    <div className="radar-plot">
      <canvas width="720" height="720" aria-hidden="true" ref={canvasRef} />
      <dl className="radar-labels">
        {ratings.map((axis) => (
          <div className={`radar-axis ${axis.id}`} key={axis.id}>
            <dt>{axis.name}</dt>
            <dd>
              {axis.score}
              <span className="sr-only"> 分，共 100 分</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function RadarCard({ result }) {
  const seconds = (result.medianMs / 1000).toLocaleString("zh-CN", { maximumFractionDigits: 1 });
  return (
    <figure className="radar-card" aria-labelledby="radar-title">
      <figcaption>
        <h2 id="radar-title">能力雷达图</h2>
      </figcaption>
      <div className="radar-content">
        <RadarPlot ratings={result.ratings} />
        <div className="radar-notes">
          <dl className="pace">
            <dt>本轮中位用时</dt>
            <dd>
              {seconds} <small>秒 / 题</small>
            </dd>
          </dl>
          <p>
            反应速度按每题用时的中位数换算。10 秒内为满分，50 秒及以上为 0 分，中间随用时递减。用时只影响雷达图。
          </p>
          <p>其余五项按相关题目的选择评分。答对记满分，错选中可取的动作可获部分能力分。六项均为本轮游戏分。</p>
        </div>
      </div>
    </figure>
  );
}

function Recap({ entries }) {
  return (
    <details className="recap">
      <summary>
        <span>整体复盘</span>
        <small>{entries.length} 道题</small>
      </summary>
      <ol>
        {entries.map((entry) => (
          <li className="recap-item" key={entry.number}>
            <span className="recap-type">{String(entry.number).padStart(2, "0")}</span>
            <div className="recap-text">
              <h3>{entry.title}</h3>
              <p>
                <b>你的选择</b> {entry.choiceLabel}
              </p>
              <p>
                <b>指令拆解</b> {entry.breakdown}
              </p>
              {entry.isCorrect ? null : (
                <>
                  <p>
                    <b>为什么错了</b> {entry.why}
                  </p>
                  <p>
                    <b>更合适的动作</b> {entry.correctLabel}
                  </p>
                </>
              )}
            </div>
            <div className="recap-deltas">
              <span className={`pill ${entry.isCorrect ? "positive" : "negative"}`}>
                {entry.isCorrect ? "答对" : "答错"}
              </span>
              {entry.isTrap ? <span className="pill trap-pill">陷阱题</span> : null}
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Glossary({ entries }) {
  const terms = [...new Set(entries.flatMap((entry) => entry.terms ?? []))];
  return (
    <details className="recap">
      <summary>
        <span>黑话解释合集</span>
        <small>{terms.length} 个词</small>
      </summary>
      <dl className="glossary-list">
        {terms.map((term) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{GLOSSARY[term] ?? "这轮题目里的黑话，复盘时按上下文理解即可。"}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export default function ResultsScreen({
  run,
  shareStatus,
  posterBusy,
  onRestart,
  onShare,
  onChangeDifficulty,
}) {
  const headingRef = useRef(null);
  const result = run.result;
  const passed = result.passed;

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="results" aria-labelledby="ending-title">
      <div className={`ending-card${passed ? " passed" : ""}`}>
        <div className="ending-top">
          <span className="mission-tag">{run.challenge.title}</span>
          <span className="stamp">{passed ? "通过" : "再挑战"}</span>
        </div>
        <h1 id="ending-title" tabIndex={-1} ref={headingRef}>
          {passed ? "转正通过" : "这次未转正"}
        </h1>
        <p className="result-player">{run.playerName} 的挑战成绩</p>
        <p className="ending-text">
          答对 {run.passScore} 题即可转正。展开复盘，看看哪些指令里藏了优先级。
        </p>
        <dl className="ending-metrics">
          <div>
            <dt>答对</dt>
            <dd>
              {result.correct}
              <small> / {result.total}</small>
            </dd>
          </div>
          <div>
            <dt>陷阱题答对</dt>
            <dd>
              {result.trapsCorrect}
              <small> / {run.challenge.trapCount}</small>
            </dd>
          </div>
        </dl>
        {result.rank ? (
          <p className="rank-line">
            本档排名 <b>#{result.rank}</b> · 十题总用时 {formatDuration(result.elapsedMs)}
          </p>
        ) : null}
        <div className="ending-actions">
          <button className="button primary" type="button" data-action="restart" onClick={onRestart}>
            再试一次
          </button>
          <button
            className="button secondary"
            type="button"
            data-action="poster"
            onClick={onShare}
            disabled={posterBusy}
          >
            {posterBusy ? "生成分享图" : "分享成绩"}
          </button>
          <button
            className="button secondary"
            type="button"
            data-action="bosses"
            onClick={onChangeDifficulty}
          >
            换个难度
          </button>
          <span id="copy-status" className="copy-status" role="status">
            {shareStatus}
          </span>
        </div>
      </div>
      <Recap entries={run.entries} />
      <Glossary entries={run.entries} />
      <RadarCard result={result} />
    </section>
  );
}