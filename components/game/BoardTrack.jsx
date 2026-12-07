"use client";

import { useEffect } from "react";
import { api } from "@/lib/api-client";
import { loadStore, saveStore } from "@/lib/client-store";

/**
 * 榜单/数据页的浏览埋点。页面是 Server Component，挂一个只发一次事件的客户端壳。
 * view 区分页面，challengeId 记录当前筛选的难度（全部时为空）。
 */
export default function BoardTrack({ view, challengeId = "" }) {
  useEffect(() => {
    const store = loadStore();
    saveStore(store);
    api
      .events([
        {
          kind: "board_view",
          clientId: store.clientId,
          challengeId: challengeId || undefined,
          payload: { view },
        },
      ])
      .catch(() => {});
  }, [view, challengeId]);

  return null;
}
