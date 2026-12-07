"use client";

export default function SiteHeader({ note, onHome, onRules }) {
  return (
    <header className="site-header">
      <button
        className="wordmark"
        type="button"
        id="home"
        onClick={onHome}
        aria-label="向量科技，返回游戏首页"
      >
        <span className="logo" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="wordmark-name">向量科技</span>
        <span className="wordmark-note">{note}</span>
      </button>
      <button className="mini-button" type="button" id="rules-open" onClick={onRules}>
        <span className="help-icon" aria-hidden="true">
          ?
        </span>
        游戏规则
      </button>
    </header>
  );
}