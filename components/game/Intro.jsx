"use client";

import { useEffect, useRef, useState } from "react";
import { actionLabelFor, latestRun } from "@/lib/client-store";

const ASSET_BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function Intro({ edition, name, saves, onNameChange, onStart, onResume }) {
  const mobile = edition === "mobile";
  const headingRef = useRef(null);
  const [imageFailed, setImageFailed] = useState(false);
  const latest = latestRun(saves);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <section className="welcome" aria-labelledby="start-title">
      <div className="welcome-content">
        <h1 id="start-title" tabIndex={-1} ref={headingRef}>
          互联网牛马<span>黑话大挑战</span>
        </h1>
        <p className="welcome-credit">
          本模拟器由小红书 <span>781244557</span> 开发，后续还有更多行业、新玩法持续更新ing
        </p>
        <p className="welcome-deck">读懂上司的十条指令，判断下一步该先做什么。每次挑战，随机抽题。</p>
        <label className="name-label" htmlFor="player-name">
          你的名字
        </label>
        <input
          id="player-name"
          className="name-input"
          type="text"
          maxLength={40}
          autoComplete="nickname"
          value={name}
          placeholder="填写昵称，最多 20 个字"
          onChange={(event) => onNameChange(event.target.value)}
        />
        <div className="hero-actions">
          <button type="button" className="button primary" data-action="bosses" onClick={onStart}>
            选择难度
          </button>
        </div>
        {latest ? (
          <button type="button" className="resume-link" data-action="resume" onClick={onResume}>
            {actionLabelFor(latest) === "查看结果" ? "查看上次结果" : "继续上次"} ·{" "}
            {latest.challengeId === "friendly"
              ? "友善型上司"
              : latest.challengeId === "hard"
                ? "刁钻型上司"
                : "正常型上司"}
          </button>
        ) : null}
      </div>
      <figure className="welcome-visual">
        {imageFailed ? null : (
          <img
            className="office-image"
            src={`${ASSET_BASE}/assets/${mobile ? "office-mobile.webp" : "office.webp"}`}
            alt=""
            fetchPriority="high"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        )}
      </figure>
    </section>
  );
}
