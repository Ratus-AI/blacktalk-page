"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 可见用时计时器：只在题目可作答时走表，切页/看规则/读复盘都会暂停。
 * read() 取当前累计毫秒，reset() 在换题或提交后清零。
 */
export function useVisibleTimer(active) {
  const [hidden, setHidden] = useState(false);
  const accrued = useRef(0);
  const startedAt = useRef(null);
  const runningRef = useRef(false);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const running = Boolean(active) && !hidden;

  useEffect(() => {
    runningRef.current = running;
    if (!running) {
      if (startedAt.current !== null) {
        accrued.current += performance.now() - startedAt.current;
        startedAt.current = null;
      }
      return;
    }
    startedAt.current = performance.now();
    return () => {
      if (startedAt.current !== null) {
        accrued.current += performance.now() - startedAt.current;
        startedAt.current = null;
      }
    };
  }, [running]);

  const read = useCallback(() => {
    let milliseconds = accrued.current;
    if (startedAt.current !== null) milliseconds += performance.now() - startedAt.current;
    return Math.max(0, milliseconds);
  }, []);

  const reset = useCallback(() => {
    accrued.current = 0;
    startedAt.current = runningRef.current ? performance.now() : null;
  }, []);

  return { read, reset };
}