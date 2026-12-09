"use client";

import { useEffect, useRef } from "react";

export default function ShareDialog({
  open,
  variants = [],
  activeId,
  qrUrl,
  groupInvite,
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
        <button type="button" className="dialog-close" aria-label="关闭分享弹窗" onClick={onClose}>
          ×
        </button>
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
        <p className="share-hint">
          二维码在图片底部，{groupInvite ? "群码请用小红书扫描。" : "扫码可查看成绩。"}
        </p>
        <div className="share-media">
          {active?.url ? (
            <img
              id="share-preview"
              src={active.url}
              alt={
                (active.id === "card"
                  ? "包含名字、答对题数、十题对错记录的成绩卡"
                  : "包含名字、成绩和能力雷达图的挑战分享图") +
                (groupInvite ? "，内含成绩和小红书群二维码" : "")
              }
            />
          ) : null}
          {qrUrl ? (
            <div className="share-scan">
              <figure>
                <img src={qrUrl} alt="成绩分享二维码" />
                <figcaption>扫码查看成绩</figcaption>
              </figure>
              {groupInvite ? (
                <figure>
                  <img src={groupInvite.url} alt="小红书群二维码" />
                  <figcaption>{groupInvite.caption}</figcaption>
                </figure>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="share-footer">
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
          </div>
          <p id="share-status" role="status">
            {status}
          </p>
        </div>
      </div>
    </dialog>
  );
}
