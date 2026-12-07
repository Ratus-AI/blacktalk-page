"use client";

import { useEffect, useRef } from "react";

export default function ShareDialog({ open, previewUrl, canNative, status, onNative, onClose }) {
  const dialogRef = useRef(null);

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
        {previewUrl ? (
          <img
            id="share-preview"
            src={previewUrl}
            alt="包含名字、成绩和能力雷达图的挑战分享图"
          />
        ) : null}
        <div className="share-actions">
          <a id="share-save" className="button primary" href={previewUrl || "#"} download="黑话挑战成绩.png">
            保存分享图
          </a>
          {canNative ? (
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