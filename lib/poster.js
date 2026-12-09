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
const assetBase = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/assets`;

/** 把分享页地址画成二维码，长图与成绩卡共用一张。 */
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
  return { image, dataUrl };
}

async function loadOptionalImage(url) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    // 素材加载失败时仍可导出成绩图。
    return null;
  }
}

function loadApprovalStamp(passed) {
  return passed ? loadOptionalImage(`${assetBase}/approved-stamp.svg`) : null;
}

export async function loadGroupQr() {
  const image = await loadOptionalImage(`${assetBase}/xiaohongshu-group-qr.png`);
  return image ? { image, caption: ["用小红书扫码入群", "及时获得更多", "行业版本"] } : null;
}

function createPainter(ctx) {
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

  function drawStatus(top, difficulty, passed, stamp) {
    const difficultyText = String(difficulty || "正常");
    roundedBox(628, top, 340, 52, 13, palette.soft);
    text(difficultyText, 798, top + 35, fitText(difficultyText, 308, 28, 22), 750, palette.accent, "center");

    const badgeY = top + 73;
    roundedBox(628, badgeY, 340, 76, 13, passed ? "#e1f7eb" : "#fff1d0");
    if (stamp) ctx.drawImage(stamp, 770, badgeY - 18, 198, 129);
    text(
      passed ? "转正通过" : "继续挑战",
      stamp ? 651 : 798,
      badgeY + 51,
      38,
      800,
      passed ? palette.good : "#75501e",
      stamp ? "left" : "center"
    );
  }

  function drawQrFooter(left, right, top, scoreQr, groupQr) {
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.stroke();

    const frameTop = top + 18;
    const frameSize = 201;
    const columnGap = 24;
    const columnWidth = (right - left - columnGap) / 2;
    const textGap = 14;

    function drawQrColumn(image, x, [title, ...details], qrSize = 185) {
      const inset = Math.round((frameSize - qrSize) / 2);
      roundedBox(x, frameTop, frameSize, frameSize, 16, "#ffffff");
      ctx.save();
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, x + inset, frameTop + inset, qrSize, qrSize);
      ctx.restore();
      ctx.strokeStyle = palette.line;
      ctx.lineWidth = 3;
      ctx.stroke();

      const textX = x + frameSize + textGap;
      const titleSize = fitText(title, columnWidth - frameSize - textGap, 28, 24, 800);
      text(title, textX, frameTop + 75, titleSize, 800);
      details.forEach((line, index) => {
        text(line, textX, frameTop + 113 + index * 32, 25, 600, palette.muted);
      });
    }

    if (scoreQr) drawQrColumn(scoreQr, left, ["扫码看我的成绩", "答对题数与", "六项能力雷达图"]);
    // 群码素材含白边共 37 格，按每格 6 像素绘制，圆角框只裁外围白边。
    if (groupQr) drawQrColumn(groupQr.image, left + columnWidth + columnGap, groupQr.caption, 37 * 6);
  }

  return { text, fitText, roundedBox, drawStatus, drawQrFooter };
}

export async function createPoster({
  title, name, difficulty, correct, total, ratings, passed, shareUrl, qr, groupQr,
}) {
  if (document.fonts) await document.fonts.ready;
  const code = qr ?? (shareUrl ? (await createShareQr(shareUrl)).image : null);
  const stamp = await loadApprovalStamp(passed);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1600;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器暂时无法生成分享图");
  const { text, fitText, roundedBox, drawStatus, drawQrFooter } = createPainter(ctx);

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
  text(answered, 96, 553, 104, 900, palette.accent);
  const scoreWidth = ctx.measureText(String(answered)).width;
  text(`/ ${length}`, 112 + scoreWidth, 553, 42, 780, palette.muted);

  drawStatus(411, difficulty, passed, stamp);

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

  drawQrFooter(100, 968, 1290, code, groupQr);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("分享图生成失败，请再试一次"));
    }, "image/png");
  });
}
/**
 * 成绩卡片：1080×1200，下方留出二维码和页脚空间。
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
  groupQr,
}) {
  if (document.fonts) await document.fonts.ready;
  const code = qr ?? (shareUrl ? (await createShareQr(shareUrl)).image : null);
  const stamp = await loadApprovalStamp(passed);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1200;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("当前浏览器暂时无法生成分享图");
  const { text, fitText, roundedBox, drawStatus, drawQrFooter } = createPainter(ctx);
  const mmss = (milliseconds) => {
    const seconds = Math.max(0, Math.round((Number(milliseconds) || 0) / 1000));
    const m = Math.floor(seconds / 60);
    const sec = seconds % 60;
    return `${m}:${String(sec).padStart(2, "0")}`;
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

  roundedBox(48, 48, 984, 1116, 34, palette.ink);
  roundedBox(36, 36, 984, 1116, 34, "#ffffff", palette.ink);
  roundedBox(84, 92, 10, 92, 5, palette.yellow);

  text("互联网牛马黑话大挑战", 112, 132, 25, 650, palette.muted);
  text("挑战成绩单", 84, 238, 58, 900, palette.ink);

  const displayName = Array.from(String(name || "匿名挑战者").trim() || "匿名挑战者")
    .slice(0, 20)
    .join("");
  const nameWidth = Math.min(520, Math.max(180, ctx.measureText(displayName).width + 64));
  roundedBox(84, 276, nameWidth, 62, 14, "#f7f4ff", palette.line);
  text(displayName, 108, 318, fitText(displayName, nameWidth - 48, 30, 22, 760), 760, palette.ink);

  const answered = Number.isFinite(Number(correct)) ? Number(correct) : 0;
  const length = Number.isFinite(Number(total)) && Number(total) > 0 ? Number(total) : 10;
  text("答对题数", 84, 403, 26, 620, palette.muted);
  text(answered, 82, 526, 104, 900, palette.accent);
  const scoreWidth = ctx.measureText(String(answered)).width;
  text(`/ ${length}`, 98 + scoreWidth, 526, 42, 780, palette.muted);

  drawStatus(366, difficulty, passed, stamp);

  const stats = [
    ["陷阱题", `${entries.filter((e) => e.isCorrect && e.isTrap).length}/${entries.filter((e) => e.isTrap).length}`],
    ["总用时", mmss(elapsedMs)],
    [rank ? "本档排名" : "完成时间", rank ? `#${rank}` : new Date().toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" })],
  ];
  stats.forEach(([label, value], index) => {
    const x = 84 + index * 306;
    roundedBox(x, 590, 286, 96, 14, "#faf8ff", "#e1dcf6");
    text(label, x + 20, 626, 23, 650, palette.muted);
    text(value, x + 20, 668, 34, 820, palette.ink);
  });

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 726);
  ctx.lineTo(996, 726);
  ctx.stroke();

  text("十题记录", 84, 778, 30, 800, palette.ink);
  text("绿=答对 红=答错 ▲=陷阱题", 996, 776, 22, 600, palette.muted, "right");

  const cellWidth = 82;
  const gap = 10;
  const stripY = 802;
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

  drawQrFooter(84, 996, 910, code, groupQr);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("成绩卡生成失败，请再试一次"));
    }, "image/png");
  });
}
