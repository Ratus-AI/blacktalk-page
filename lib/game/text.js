/** 昵称归一：去掉控制字符、压缩首尾空格、按字符截到 20 个，空值回落到 Lucy。 */
export function normalizeName(value) {
  const cleaned = [...String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim()]
    .slice(0, 20)
    .join("");
  return cleaned || "Lucy";
}

export function formatDuration(milliseconds) {
  const total = Math.max(0, Math.round(Number(milliseconds) || 0) / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total - minutes * 60;
  return `${minutes}:${seconds.toFixed(1).padStart(4, "0")}`;
}
