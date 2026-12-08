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

/** 把分享页地址画成二维码，长图与方图共用一张。 */
export async function createShareQr(url) {
  const module = await import("qrcode");
  const QRCode = module.default ?? module;
  const dataUrl = await QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 640,
    color: { dark: palette.ink, light: "#ffffff" },
  });
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  return image;
}

export async function createPoster({ title, name, difficulty, correct, total, ratings, passed, shareUrl, qr }) {
  if (document.fonts) await document.fonts.ready;
  const code = qr ?? (shareUrl ? await createShareQr(shareUrl) : null);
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
  roundedBox(100, 1314, 176, 176, 16, "#ffffff", palette.line);
  if (code) ctx.drawImage(code, 109, 1323, 158, 158);
  text("扫码看我的成绩", 304, 1381, 33, 800);
  text("答对题数与六项能力雷达图", 304, 1430, 27, 600, palette.muted);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("分享图生成失败，请再试一次"));
    }, "image/png");
  });
}
/**
 * 成绩卡片：1080×1080 方图，适合发群和朋友圈。
 * 和长图海报的区别是把「十题记录」放到正面：每题一格，陷阱题带 ▲。
 */
export async function createScoreCard({
  name,
  difficulty,
  correct,
  total,
  passed,
  entries = [],
  elapsedMs = 0,
  rank = null,
  shareUrl,
  qr,
}) {
  if (document.fonts) await document.fonts.ready;
  const code = qr ?? (shareUrl ? await createShareQr(shareUrl) : null);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器暂时无法生成分享图");

  const text = (value, x, y, size, weight = 600, color = palette.ink, align = "left") => {
    ctx.font = weight + " " + size + "px " + fontFamily;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(value), x, y);
  };
  const fitText = (value, maxWidth, initialSize, minSize, weight = 700) => {
    let size = initialSize;
    ctx.font = weight + " " + size + "px " + fontFamily;
    while (size > minSize && ctx.measureText(value).width > maxWidth) {
      size -= 1;
      ctx.font = weight + " " + size + "px " + fontFamily;
    }
    return size;
  };
  const roundedBox = (x, y, width, height, radius, fill, stroke, dashed = false) => {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.setLineDash(dashed ? [10, 8] : []);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
    }
  };
  const mmss = (milliseconds) => {
    const seconds = Math.max(0, Math.round((Number(milliseconds) || 0) / 1000));
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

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

  roundedBox(48, 48, 984, 984, 34, palette.ink);
  roundedBox(36, 36, 984, 984, 34, "#ffffff", palette.ink);
  roundedBox(84, 92, 10, 92, 5, palette.yellow);

  text("向量科技 · 互联网牛马黑话大挑战", 112, 128, 25, 650, palette.muted);
  text("挑战成绩单", 84, 214, 58, 900, palette.ink);

  const displayName = Array.from(String(name || "匿名挑战者").trim() || "匿名挑战者")
    .slice(0, 20)
    .join("");
  const nameWidth = Math.min(520, Math.max(180, ctx.measureText(displayName).width + 64));
  roundedBox(84, 246, nameWidth, 62, 14, "#f7f4ff", palette.line);
  text(displayName, 108, 288, fitText(displayName, nameWidth - 48, 30, 22, 760), 760, palette.ink);

  const answered = Number.isFinite(Number(correct)) ? Number(correct) : 0;
  const length = Number.isFinite(Number(total)) && Number(total) > 0 ? Number(total) : 10;
  text(answered, 78, 470, 196, 900, palette.accent);
  ctx.font = "900 196px " + fontFamily;
  const scoreWidth = ctx.measureText(String(answered)).width;
  text(`/ ${length}`, 104 + scoreWidth, 462, 64, 780, palette.muted);
  text("答对题数", 90, 516, 26, 620, palette.muted);

  roundedBox(818, 250, 178, 52, 12, palette.soft);
  text(String(difficulty || "正常"), 907, 285, 26, 750, palette.accent, "center");
  roundedBox(818, 316, 178, 96, 14, passed ? "#e1f7eb" : "#fff1d0", passed ? palette.good : "#b07a1e", true);
  text(passed ? "转正" : "再战", 907, 358, 34, 850, passed ? palette.good : "#75501e", "center");
  text(passed ? "通过" : "未通过", 907, 396, 22, 700, passed ? palette.good : "#75501e", "center");

  // 统计条：陷阱题 / 用时 / 名次
  const stats = [
    ["陷阱题", `${entries.filter((e) => e.isCorrect && e.isTrap).length}/${entries.filter((e) => e.isTrap).length}`],
    ["总用时", mmss(elapsedMs)],
    [rank ? "本档排名" : "完成时间", rank ? `#${rank}` : new Date().toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" })],
  ];
  stats.forEach(([label, value], index) => {
    const x = 84 + index * 306;
    roundedBox(x, 556, 286, 96, 14, "#faf8ff", "#e1dcf6");
    text(label, x + 20, 592, 23, 650, palette.muted);
    text(value, x + 20, 634, 34, 820, palette.ink);
  });

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 692);
  ctx.lineTo(996, 692);
  ctx.stroke();

  text("十题记录", 84, 744, 30, 800, palette.ink);
  text("绿=答对 红=答错 ▲=陷阱题", 996, 742, 22, 600, palette.muted, "right");

  const cellWidth = 82;
  const gap = 10;
  const stripY = 768;
  for (let index = 0; index < length; index += 1) {
    const entry = entries[index];
    const x = 84 + index * (cellWidth + gap);
    const fill = entry ? (entry.isCorrect ? "#e1f7eb" : "#fce8ee") : "#f4f2fa";
    const stroke = entry ? (entry.isCorrect ? "#398e68" : "#c0617b") : "#ddd8ea";
    const color = entry ? (entry.isCorrect ? palette.good : "#a32b4d") : "#a9a4bd";
    roundedBox(x, stripY, cellWidth, 82, 10, fill, stroke);
    text(String(index + 1).padStart(2, "0"), x + cellWidth / 2, stripY + 36, 24, 800, color, "center");
    text(entry ? (entry.isCorrect ? "✓" : "×") : "·", x + cellWidth / 2, stripY + 70, 24, 800, color, "center");
    if (entry?.isTrap) {
      text("▲", x + cellWidth - 10, stripY + 18, 15, 800, "#b07a1e", "right");
    }
  }

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 858);
  ctx.lineTo(996, 858);
  ctx.stroke();

  text("读懂指令，选对下一步", 84, 918, 31, 820, palette.ink);
  text("互联网牛马黑话大挑战", 84, 958, 22, 650, palette.muted);
  text("六项分数来自本轮挑战", 84, 992, 19, 600, palette.muted);
  text("扫码看成绩", 84, 1030, 20, 750, palette.ink);

  roundedBox(830, 858, 166, 166, 12, "#ffffff", palette.line);
  if (code) ctx.drawImage(code, 838, 866, 150, 150);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("成绩卡生成失败，请再试一次"));
    }, "image/png");
  });
}
