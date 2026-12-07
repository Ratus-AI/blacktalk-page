// 成绩海报：1080×1600 PNG。整段是从原站 share.js 移植过来的 Canvas 画法。
const palette = {
  canvas: "#eeefff",
  ink: "#232049",
  muted: "#5f5c7b",
  line: "#cfc7e8",
  accent: "#5136e8",
  soft: "#ede8ff",
  yellow: "#ffdb62",
  good: "#14603e",
};
const fontFamily = '"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif';
const axisNames = ["问题解决能力", "反应速度", "思考深度", "目标达成", "逻辑", "责任心"];

export async function createPoster({ title, name, difficulty, correct, total, ratings, passed }) {
  if (document.fonts) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1600;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器暂时无法生成分享图");

  function text(value, x, y, size, weight = 600, color = palette.ink, align = "left") {
    ctx.font = weight + " " + size + "px " + fontFamily;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(value), x, y);
  }

  function fitText(value, maxWidth, initialSize, minSize, weight = 700) {
    let size = initialSize;
    ctx.font = weight + " " + size + "px " + fontFamily;
    while (size > minSize && ctx.measureText(value).width > maxWidth) {
      size -= 1;
      ctx.font = weight + " " + size + "px " + fontFamily;
    }
    return size;
  }

  function roundedBox(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#d5d1ee";
  for (let x = 16; x < canvas.width; x += 28) {
    for (let y = 16; y < canvas.height; y += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  roundedBox(60, 60, 972, 1492, 36, palette.ink);
  roundedBox(48, 48, 972, 1492, 36, "#ffffff", palette.ink);
  roundedBox(100, 98, 12, 132, 6, palette.yellow);

  const eventTitle = String(title || "互联网牛马黑话大挑战");
  const heading =
    eventTitle === "互联网牛马黑话大挑战" ? ["互联网牛马", "黑话大挑战"] : [eventTitle];
  heading.forEach((line, index) => {
    const size = fitText(line, 814, 67, 29, 900);
    text(
      line,
      136,
      heading.length === 1 ? 190 : 155 + index * 82,
      size,
      900,
      index === 1 ? palette.accent : palette.ink
    );
  });

  const displayName = Array.from(String(name || "匿名挑战者").trim() || "匿名挑战者")
    .slice(0, 20)
    .join("");
  roundedBox(100, 284, 868, 100, 18, "#f7f4ff");
  text("挑战者", 124, 321, 25, 650, palette.muted);
  text(displayName, 124, 365, fitText(displayName, 816, 36, 27), 760);

  text("本次成绩", 100, 442, 29, 650, palette.muted);
  const answered = Number.isFinite(Number(correct)) ? Number(correct) : 0;
  const length = Number.isFinite(Number(total)) && Number(total) > 0 ? Number(total) : 10;
  text(answered, 96, 563, 134, 900, palette.accent);
  ctx.font = "900 134px " + fontFamily;
  const scoreWidth = ctx.measureText(String(answered)).width;
  text("/ " + length, 112 + scoreWidth, 558, 52, 780, palette.muted);

  const difficultyText = String(difficulty || "正常");
  roundedBox(672, 411, 296, 62, 13, palette.soft);
  text(difficultyText, 820, 452, fitText(difficultyText, 264, 30, 22), 750, palette.accent, "center");
  roundedBox(672, 490, 296, 75, 13, passed ? "#e1f7eb" : "#fff1d0");
  text(passed ? "转正通过" : "继续挑战", 820, 539, 37, 800, passed ? palette.good : "#75501e", "center");

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, 610);
  ctx.lineTo(968, 610);
  ctx.stroke();
  text("能力雷达图", 100, 667, 34, 800);

  const centerX = 534;
  const centerY = 951;
  const radius = 201;
  const normalizedRatings = axisNames.map((axisName, index) => {
    const raw = Number(ratings?.[index]?.score ?? 0);
    return { name: axisName, score: Number.isFinite(raw) ? Math.min(100, Math.max(0, Math.round(raw))) : 0 };
  });
  const directions = axisNames.map((_, index) => {
    const angle = (index * Math.PI) / 3 - Math.PI / 2;
    return { x: Math.cos(angle), y: Math.sin(angle) };
  });
  const vertex = (direction, fraction) => [
    centerX + direction.x * radius * fraction,
    centerY + direction.y * radius * fraction,
  ];
  function polygon(vertices) {
    ctx.beginPath();
    ctx.moveTo(...vertices[0]);
    for (const point of vertices.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
  }

  polygon(directions.map((direction) => vertex(direction, 1)));
  ctx.fillStyle = "#f8f5ff";
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  for (const level of [0.25, 0.5, 0.75, 1]) {
    polygon(directions.map((direction) => vertex(direction, level)));
    ctx.stroke();
  }
  ctx.beginPath();
  for (const direction of directions) {
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(...vertex(direction, 1));
  }
  ctx.stroke();
  const scores = directions.map((direction, index) => vertex(direction, normalizedRatings[index].score / 100));
  polygon(scores);
  ctx.fillStyle = "#7658f047";
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  for (const [x, y] of scores) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const labels = [
    [centerX, 711, "center"],
    [928, 819, "right"],
    [928, 1054, "right"],
    [centerX, 1201, "center"],
    [140, 1054, "left"],
    [140, 819, "left"],
  ];
  normalizedRatings.forEach((rating, index) => {
    const [x, y, align] = labels[index];
    text(rating.name, x, y, 29, 730, palette.ink, align);
    text(rating.score, x, y + 43, 36, 850, palette.accent, align);
  });

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, 1290);
  ctx.lineTo(968, 1290);
  ctx.stroke();
  roundedBox(100, 1324, 158, 158, 16, "#f7f4ff", palette.line);
  text("活动二维码", 179, 1390, 24, 750, palette.ink, "center");
  text("敬请期待", 179, 1433, 22, 600, palette.muted, "center");
  text("读懂指令，选对下一步", 298, 1381, 33, 800);
  text("六项分数来自本轮挑战", 298, 1430, 27, 600, palette.muted);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("分享图生成失败，请再试一次"));
    }, "image/png");
  });
}