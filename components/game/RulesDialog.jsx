"use client";

import { useEffect, useRef } from "react";
import { CHALLENGES } from "@/lib/game/challenges";
import { PASS_SCORE } from "@/lib/game/constants";

export default function RulesDialog({ open, mobile, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const trapCounts = CHALLENGES.map(
    (challenge) => `${challenge.difficulty} ${challenge.trapCount} 题`
  );
  const entries = [
    ["统一计分", `每档 10 题，答对得 1 分，答错得 0 分。答对 ${PASS_SCORE} 题即可转正。`],
    [
      "随机出题",
      "每档题库 50 题，每轮抽取 10 道不同题。题目顺序和选项顺序随机，再挑战会避开上轮题目。",
    ],
    ["陷阱题", `${trapCounts.join("，")}。有时几件事都需要做，请选当前最该做的一件。`],
    [
      "答题时间",
      "反应速度根据题目显示到提交选择的用时计算。查看规则、离开页面、阅读复盘时会暂停计时。",
    ],
  ];
  if (!mobile) entries.push(["键盘", "按 A、B、C 或 1、2、3 作答，按 Enter 继续。"]);

  return (
    <dialog
      id="rules"
      aria-labelledby="rules-title"
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      onMouseDown={(event) => {
        // 点遮罩关闭；dialog 本体内部不处理
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="dialog-content">
        <h2 id="rules-title">游戏规则</h2>
        <dl className="rules-list">
          {entries.map(([term, definition]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd>{definition}</dd>
            </div>
          ))}
        </dl>
        <form method="dialog">
          <button type="submit" className="button primary">
            明白了
          </button>
        </form>
      </div>
    </dialog>
  );
}