// 纯常量：客户端也要用，不能顺带把 219KB 题库打进浏览器包。
export const BANK_VERSION = 1;
export const PASS_SCORE = 6;
export const ROUND_SIZE = 10;
export const FAST_RESPONSE_MS = 10_000;
export const SLOW_RESPONSE_MS = 50_000;

export const AXES = [
  { id: "solve", name: "问题解决能力" },
  { id: "reaction", name: "反应速度" },
  { id: "depth", name: "思考深度" },
  { id: "goal", name: "目标达成" },
  { id: "logic", name: "逻辑" },
  { id: "ownership", name: "责任心" },
];
