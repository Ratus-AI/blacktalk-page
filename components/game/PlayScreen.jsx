"use client";

import { useEffect, useRef } from "react";

const letters = ["A", "B", "C"];

function scrollFeedback(element) {
  const panel = element.closest(".feedback")?.getBoundingClientRect();
  if (!panel) return;
  const mobile = Boolean(document.querySelector('[data-edition="mobile"]'));
  const dock = document.querySelector(".mission-bottom");
  const rail = document.querySelector(".rail");
  const upper = mobile ? (rail?.offsetHeight ?? 0) + 16 : 12;
  const lower = window.innerHeight - (mobile ? (dock?.offsetHeight ?? 0) : 0) - 12;
  if (panel.top < upper || panel.bottom > lower) {
    const top = panel.top - Math.max(upper, lower - panel.height);
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    window.scrollBy({ top, behavior });
  }
}

function Rail({ run, playerName, answered, correct }) {
  const cells = Array.from({ length: run.total }, (_, index) => {
    const entry = run.entries[index];
    const active = run.position === index;
    const state = entry ? (entry.isCorrect ? "positive" : "negative") : active ? "active" : "";
    const label = entry ? (entry.isCorrect ? "答对" : "答错") : active ? "当前题目" : "未作答";
    return (
      <li
        key={index}
        className={`tracker-cell ${state}`}
        aria-label={`第 ${index + 1} 题，${label}`}
        aria-current={active ? "step" : undefined}
      >
        {String(index + 1).padStart(2, "0")}
      </li>
    );
  });

  return (
    <aside className="rail" aria-label="答题进度">
      <section className="dashboard">
        <div className="dashboard-header">
          <span className="mini-avatar" aria-hidden="true">
            {[...playerName][0] ?? "?"}
          </span>
          <div>
            <h2>{playerName}</h2>
            <p>
              {run.challenge.title} · {run.challenge.boss}
            </p>
          </div>
        </div>
        <div className="scoreboard">
          <div className="score-stat">
            <span>已作答</span>
            <strong>
              {answered}
              <small> / {run.total}</small>
            </strong>
          </div>
          <div className="score-stat">
            <span>答对</span>
            <strong>
              {correct}
              <small> / {run.total}</small>
            </strong>
          </div>
        </div>
      </section>
      <section className="tracker">
        <div className="tracker-title">
          <h2>答题记录</h2>
          <span>答对 {run.passScore} 题转正</span>
        </div>
        <ol className="tracker-grid">{cells}</ol>
      </section>
    </aside>
  );
}

function ChoiceButton({ choice, index, entry, busy, onChoose }) {
  const selected = entry?.choiceIndex === index;
  const recommended = entry && !entry.isCorrect && entry.correctIndex === index;
  const status = selected
    ? ` selected ${entry.isCorrect ? "positive" : "negative"}`
    : recommended
      ? " recommended"
      : entry
        ? " muted"
        : "";
  const indicator = selected ? (
    <span className="choice-result">{entry.isCorrect ? "答对" : "答错"}</span>
  ) : recommended ? (
    <span className="choice-result">参考</span>
  ) : (
    <span className="choice-mark" aria-hidden="true" />
  );

  return (
    <button
      type="button"
      className={`choice-button${status}`}
      data-choice={index}
      disabled={Boolean(entry) || busy}
      onClick={() => onChoose(index)}
    >
      <span className="choice-letter" aria-hidden="true">
        {letters[index]}
      </span>
      <span className="choice-copy">{choice.label}</span>
      {indicator}
    </button>
  );
}

function Feedback({ entry, feedbackRef }) {
  return (
    <section
      className={`feedback ${entry.isCorrect ? "positive" : "negative"}`}
      aria-labelledby="feedback-title"
    >
      <div className="feedback-meta">
        <h3 id="feedback-title" tabIndex={-1} ref={feedbackRef}>
          {entry.isCorrect ? "答对了" : "这题答错了"}
        </h3>
        <span className={`pill ${entry.isCorrect ? "positive" : "negative"}`}>
          {entry.isCorrect ? "+1 分" : "0 分"}
        </span>
        {entry.isTrap ? <span className="pill trap-pill">陷阱题</span> : null}
      </div>
      <div className="learning">
        <h4>指令拆解</h4>
        <p>{entry.breakdown}</p>
      </div>
      {entry.isCorrect ? null : (
        <div className="mistake">
          <h4>为什么错了</h4>
          <p>{entry.why}</p>
          <p className="best-action">
            <b>更合适的动作</b> {entry.correctLabel}
          </p>
        </div>
      )}
    </section>
  );
}

export default function PlayScreen({ run, busy, onChoose, onAdvance, onSettle }) {
  const headingRef = useRef(null);
  const feedbackRef = useRef(null);
  const question = run.question;
  const entry = run.entries[run.position];
  const correct = run.entries.filter((item) => item.isCorrect).length;
  const nextLabel = run.position === run.total - 1 ? "查看挑战结果" : "下一题";

  useEffect(() => {
    // 上一题复盘在底部，翻到下一题如果不回顶，标题会被吸顶计数栏盖住
    window.scrollTo({ top: 0, behavior: "auto" });
    headingRef.current?.focus({ preventScroll: true });
  }, [run.position, run.id]);

  const feedbackKey = entry ? `${entry.number}:${entry.choiceIndex}` : "";
  useEffect(() => {
    if (!feedbackKey || !feedbackRef.current) return;
    feedbackRef.current.focus({ preventScroll: true });
    scrollFeedback(feedbackRef.current);
  }, [feedbackKey]);

  if (!question) {
    return (
      <div className="play-layout">
        <section className="mission">
          <div className="mission-top">
            <span className="mission-tag">
              第 {run.total} / {run.total} 题
            </span>
          </div>
          <p className="mission-time">这一轮已经答完，只差结算。</p>
          <div className="mission-bottom">
            <button type="button" className="button primary next-button" onClick={onSettle} disabled={busy}>
              查看挑战结果
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="play-layout">
      <section className="mission" aria-labelledby="mission-title">
        <div className="mission-top">
          <span className="mission-tag">
            第 {run.position + 1} / {run.total} 题
          </span>
          <span className="mission-time">{run.challenge.difficulty}难度</span>
        </div>
        <h1 id="mission-title" tabIndex={-1} ref={headingRef}>
          {question.title}
        </h1>
        <div className="message">
          <span className="boss-avatar" aria-hidden="true">
            {run.challenge.boss.slice(0, 1)}
          </span>
          <div className="message-text">
            <div className="sender">{run.challenge.boss}</div>
            <p>{question.message}</p>
          </div>
        </div>
        <ul className="terms" aria-label="指令关键词">
          {question.terms.map((term) => (
            <li key={term}>{term}</li>
          ))}
        </ul>
        <h2 className="choices-title" id="choices-title">
          下一步，你会怎么做？
        </h2>
        <div className="choices" role="group" aria-labelledby="choices-title">
          {question.choices.map((choice, index) => (
            <ChoiceButton
              key={index}
              choice={choice}
              index={index}
              entry={entry}
              busy={busy}
              onChoose={onChoose}
            />
          ))}
        </div>
        {entry ? <Feedback entry={entry} feedbackRef={feedbackRef} /> : null}
        <div className="mission-bottom">
          <p className="keyboard-help">
            {entry ? (
              <>
                <kbd>Enter</kbd> 继续
              </>
            ) : (
              <>
                <kbd>A</kbd>
                <kbd>B</kbd>
                <kbd>C</kbd> 选择
              </>
            )}
          </p>
          {entry ? (
            <button
              type="button"
              className="button primary next-button"
              data-action="advance"
              onClick={onAdvance}
              disabled={busy}
            >
              {nextLabel}
            </button>
          ) : null}
        </div>
      </section>
      <Rail
        run={run}
        playerName={run.playerName}
        answered={run.entries.length}
        correct={correct}
      />
    </div>
  );
}