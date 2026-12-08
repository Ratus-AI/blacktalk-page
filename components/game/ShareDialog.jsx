"use client";

import { useEffect, useRef } from "react";

export default function ShareDialog({
  open,
  variants = [],
  activeId,
  qrUrl,
  onSelect,
  status,
  onNative,
  onClose,
}) {
  const dialogRef = useRef(null);
  const active = variants.find((variant) => variant.id === activeId) ?? variants[0];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      id="share-dialog"
      aria-labelledby="share-title"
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
        <h2 id="share-title">分享你的挑战成绩</h2>
        {variants.length > 1 ? (
          <div className="share-tabs" role="tablist" aria-label="分享图样式">
            {variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                role="tab"
                aria-selected={variant.id === active?.id}
                className="share-tab"
                onClick={() => onSelect(variant.id)}
              >
                {variant.label}
              </button>
            ))}
          </div>
        ) : null}
        <p className="share-hint">二维码在图片底部，扫码可打开分享页；生成时已复制描述和链接。</p>
        {active?.url ? (
          <img
            id="share-preview"
            src={active.url}
            alt={
              active.id === "card"
                ? "包含名字、答对题数、十题对错记录的成绩卡"
                : "包含名字、成绩和能力雷达图的挑战分享图"
            }
          />
        ) : null}
        {qrUrl ? (
          <div className="share-scan">
            <img src={qrUrl} alt="扫码打开分享页的二维码" />
            <p>扫码打开分享页，查看成绩与能力雷达图</p>
          </div>
        ) : null}
        <div className="share-actions">
          <a
            id="share-save"
            className="button primary"
            href={active?.url || "#"}
            download={active?.filename || "黑话挑战成绩.png"}
          >
            <span className="save-full">保存{active?.label || "分享图"}</span>
            <span className="save-short">保存图片</span>
          </a>
          {active?.canNative ? (
            <button id="share-native" type="button" className="button secondary" onClick={onNative}>
              分享图片
            </button>
          ) : null}
          <form method="dialog">
            <button type="submit" className="button secondary">
              关闭
            </button>
          </form>
        </div>
        <p id="share-status" role="status">
          {status}
        </p>
      </div>
    </dialog>
  );
}
