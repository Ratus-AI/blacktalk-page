"use client";

export default function SiteHeader({ onHome, onRules }) {
  return (
    <header className="site-header">
      <button className="wordmark" type="button" id="home" onClick={onHome} aria-label="返回游戏首页">
        <span className="logo" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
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
