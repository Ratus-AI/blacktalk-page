"use client";

import { useEffect, useRef } from "react";
import { actionLabelFor } from "@/lib/client-store";
import { PASS_SCORE } from "@/lib/game/constants";

export default function ChallengeMenu({ challenges, saves, busy, onHome, onEnter }) {
  const headingRef = useRef(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="challenge-menu" aria-labelledby="menu-title">
      <button type="button" className="menu-back" data-action="home" onClick={onHome}>
        返回首页
      </button>
      <h1 id="menu-title" tabIndex={-1} ref={headingRef}>
        选你的挑战难度
      </h1>
      <p className="menu-deck">每档 10 题，答对 {PASS_SCORE} 题转正。难度由陷阱题数量决定。</p>
      <div className="challenge-grid">
        {challenges.map((challenge) => {
          const action = actionLabelFor(saves.runs[challenge.id]);
          return (
            <button
              key={challenge.id}
              type="button"
              className={`challenge-card ${challenge.id}`}
              data-challenge={challenge.id}
              disabled={busy}
              onClick={() => onEnter(challenge.id, action === "查看结果")}
            >
              <span className="challenge-tag">{challenge.difficulty}</span>
              <strong className="challenge-title">{challenge.title}</strong>
              <span className="challenge-name">{challenge.boss}</span>
              <span className="challenge-description">{challenge.description}</span>
              <span className="challenge-footer">
                <span>
                  50 题库 · 每轮 10 题 · {challenge.trapCount} 道陷阱
                </span>
                <b>{busy ? "抽取中" : action}</b>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}