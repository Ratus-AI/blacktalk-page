"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api-client";
import {
  emptyStore,
  forgetRun,
  latestRun,
  loadStore,
  rememberRun,
  saveStore,
} from "@/lib/client-store";
import { CHALLENGES } from "@/lib/game/challenges";
import { normalizeName } from "@/lib/game/text";
import { useVisibleTimer } from "@/lib/use-visible-timer";
import ChallengeMenu from "./ChallengeMenu";
import Intro from "./Intro";
import PlayScreen from "./PlayScreen";
import ResultsScreen from "./ResultsScreen";
import RulesDialog from "./RulesDialog";
import ShareDialog from "./ShareDialog";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

const letters = ["A", "B", "C"];
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

function sharePayload(run) {
  const url = `${window.location.origin}${BASE_PATH}/share/${run.id}`;
  const result = run.result;
  const state = result.passed ? "转正通过" : "继续挑战";
  return {
    url,
    text:
      `${run.playerName} 在「互联网牛马黑话大挑战」${run.challenge.difficulty}难度答对 ` +
      `${result.correct}/${result.total}，${state}。\n` +
      `扫码或点链接看我的成绩与六项能力雷达图：\n${url}`,
  };
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 非安全上下文/无剪贴板权限时退回 execCommand
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
const TITLE = "互联网牛马黑话大挑战";

function describeError(error) {
  if (error?.code === "bank_mismatch") return "题库已更新，这轮对局无法继续，请重新开始。";
  if (error?.status === 404) return "这轮对局已经不存在了，请重新开始。";
  if (error?.status === 409) return "这轮对局状态已变化，刷新后继续。";
  if (error?.status === 503) return "题库暂时不可用，请稍后重试。";
  return "网络开小差了，请稍后重试。";
}

export default function GameApp({ edition = "desktop" }) {
  const mobile = edition === "mobile";

  const [store, setStore] = useState(null);
  const [nameInput, setNameInput] = useState("");
  const [view, setView] = useState("intro");
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [poster, setPoster] = useState(null);
  const [shareStatus, setShareStatus] = useState("");
  const [posterBusy, setPosterBusy] = useState(false);

  useEffect(() => {
    const loaded = loadStore();
    setStore(loaded);
    setNameInput(loaded.name);
  }, []);

  // 只在换了一套分享图时释放旧 Object URL；切换样式不动 URL
  useEffect(() => {
    const variants = poster?.variants;
    if (!variants) return;
    const urls = Object.values(variants).map((variant) => variant.url);
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [poster?.variants]);

  const activeEntry = view === "play" && run ? run.entries[run.position] : null;
  const clockActive = Boolean(view === "play" && run && !activeEntry && !rulesOpen && !shareOpen);
  const { read: readClock, reset: resetClock } = useVisibleTimer(clockActive);

  useEffect(() => {
    resetClock();
  }, [run?.id, run?.position, resetClock]);

  const updateStore = useCallback((updater) => {
    setStore((previous) => {
      const next = updater(previous ?? emptyStore());
      saveStore(next);
      return next;
    });
  }, []);

  const applyRun = useCallback(
    (nextRun) => {
      updateStore((previous) => rememberRun(previous, nextRun));
    },
    [updateStore]
  );

  const track = useCallback(
    (kind, challengeId, payload) => {
      const clientId = store?.clientId ?? "";
      api.events([{ kind, clientId, challengeId, payload }]).catch(() => {});
    },
    [store?.clientId]
  );

  const handleNameChange = (value) => {
    setNameInput(value);
    // 输入框保留用户原样（允许为空），真正开局时才做 normalizeName
    updateStore((previous) => ({ ...previous, name: value.slice(0, 40) }));
  };

  const enterChallenge = useCallback(
    async (challengeId, { restart = false } = {}) => {
      if (busy) return;
      setBusy(true);
      setNotice("");
      setShareStatus("");
      const base = store ?? loadStore();
      if (!store) {
        setStore(base);
        saveStore(base);
      }
      try {
        const record = base.runs[challengeId];
        if (!restart && record) {
          try {
            const data = await api.getRun(record.id);
            let loaded = data.run;
            // 上一轮答完最后一题但没来得及结算：继续时直接补结算，避免卡在空题面
            if (loaded.status === "playing" && loaded.position >= loaded.total) {
              loaded = (await api.finish(loaded.id)).run;
            }
            setRun(loaded);
            setView(loaded.status === "finished" ? "results" : "play");
            applyRun(loaded);
            return;
          } catch (error) {
            if (error.status !== 404 && error.status !== 409) throw error;
            updateStore((previous) => forgetRun(previous, challengeId));
          }
        }
        const data = await api.createRun({
          challengeId,
          playerName: normalizeName(nameInput),
          clientId: base.clientId,
        });
        setRun(data.run);
        setView("play");
        applyRun(data.run);
        track("run_start", challengeId);
      } catch (error) {
        setNotice(describeError(error));
      } finally {
        setBusy(false);
      }
    },
    [applyRun, busy, nameInput, store, track, updateStore]
  );

  const resumeLatest = () => {
    const record = latestRun(store ?? { runs: {} });
    if (record) enterChallenge(record.challengeId);
  };

  const choose = useCallback(
    async (choiceIndex) => {
      if (!run || view !== "play" || busy || rulesOpen || activeEntry) return;
      // 单题可见用时最多计 10 分钟，避免长时间挂机把服务端校验顶到边界
      const elapsedMs = Math.min(599_000, Math.round(readClock()));
      setBusy(true);
      try {
        const data = await api.answer(run.id, { choiceIndex, elapsedMs });
        resetClock();
        setRun(data.run);
        applyRun(data.run);
        const entry = data.run.entries[data.run.position];
        setAnnouncement(
          `已选择 ${letters[choiceIndex]}。${entry?.isCorrect ? "答对。" : "答错，请查看本题复盘。"}`
        );
        track("answer", run.challengeId, {
          question: data.run.position + 1,
          choice: letters[choiceIndex],
          correct: Boolean(entry?.isCorrect),
          elapsedMs: Math.round(elapsedMs),
        });
      } catch (error) {
        setNotice(describeError(error));
      } finally {
        setBusy(false);
      }
    },
    [activeEntry, applyRun, busy, readClock, resetClock, rulesOpen, run, track, view]
  );

  const advance = useCallback(async () => {
    if (!run || busy || !activeEntry) return;
    setBusy(true);
    setNotice("");
    try {
      const advanced = await api.advance(run.id);
      let nextRun = advanced.run;
      if (nextRun.position >= nextRun.total) {
        const finished = await api.finish(run.id);
        nextRun = finished.run;
        setRun(nextRun);
        setView("results");
        applyRun(nextRun);
        track("run_finish", nextRun.challengeId, {
          correct: nextRun.result?.correct,
          passed: nextRun.result?.passed,
          rank: nextRun.result?.rank,
        });
      } else {
        setRun(nextRun);
        applyRun(nextRun);
        setAnnouncement(`第 ${nextRun.position + 1} 题。`);
      }
    } catch (error) {
      setNotice(describeError(error));
    } finally {
      setBusy(false);
    }
  }, [activeEntry, applyRun, busy, run, track]);

  const settle = useCallback(async () => {
    if (!run || busy) return;
    setBusy(true);
    try {
      const finished = await api.finish(run.id);
      setRun(finished.run);
      setView("results");
      applyRun(finished.run);
    } catch (error) {
      setNotice(describeError(error));
    } finally {
      setBusy(false);
    }
  }, [applyRun, busy, run]);

  const openPoster = useCallback(async () => {
    if (!run?.result) return;
    setPosterBusy(true);
    setShareStatus("正在生成分享图");
    try {
      const share = sharePayload(run);
      const { createPoster, createScoreCard, createShareQr, loadGroupQr } = await import("@/lib/poster");
      const [qr, groupQr] = await Promise.all([createShareQr(share.url), loadGroupQr()]);
      const base = {
        title: TITLE,
        name: run.playerName,
        difficulty: run.challenge.difficulty,
        correct: run.result.correct,
        total: run.result.total,
        passed: run.result.passed,
        ratings: run.result.ratings,
        shareUrl: share.url,
        qr: qr.image,
        groupQr,
      };
      const [longBlob, cardBlob] = await Promise.all([
        createPoster(base),
        createScoreCard({
          ...base,
          entries: run.entries,
          elapsedMs: run.result.elapsedMs,
          rank: run.result.rank,
        }),
      ]);
      const makeVariant = (id, label, blob, filename) => {
        const file = new File([blob], filename, { type: "image/png" });
        return {
          id,
          label,
          url: URL.createObjectURL(blob),
          filename,
          canNative: Boolean(navigator.canShare?.({ files: [file] })),
        };
      };
      const variants = Object.fromEntries(
        [
          makeVariant("long", "长图海报", longBlob, "黑话挑战长图.png"),
          makeVariant("card", "成绩卡片", cardBlob, "黑话挑战成绩卡.png"),
        ].map((variant) => [variant.id, variant])
      );
      const groupInvite = groupQr ? {
        url: groupQr.image.src,
        caption: `${groupQr.caption[0]}，${groupQr.caption.slice(1).join("")}`,
      } : null;
      setPoster({
        variants,
        active: "card",
        qrUrl: qr.dataUrl,
        groupInvite,
      });
      const copied = await copyText(share.text);
      setShareStatus(
        copied ? "分享图已生成，文案和链接已复制，可一起粘贴" : "分享图已生成，可保存图片"
      );
      setShareOpen(true);
      track("share_open", run.challengeId, {
        correct: run.result.correct,
        styles: 2,
        copied,
      });
    } catch {
      setShareStatus("图片生成失败，请再试一次");
    } finally {
      setPosterBusy(false);
    }
  }, [run, track]);

  const shareLink = useCallback(async () => {
    if (!run?.result) return;
    const share = sharePayload(run);
    // 先落剪贴板，保证桌面浏览器一定有反馈；移动端再尝试系统分享面板
    const copied = await copyText(share.text);
    setShareStatus(copied ? "分享链接和文案已复制" : share.url);
    if (copied && navigator.share) {
      try {
        await navigator.share({ title: TITLE, text: share.text, url: share.url });
      } catch {
        // 用户取消或系统面板不可用，保留剪贴板结果
      }
    }
    track("share_link", run.challengeId, { correct: run.result.correct });
  }, [run, track]);

  const sharePoster = async () => {
    const variant = poster?.variants?.[poster.active];
    if (!variant?.canNative) return;
    try {
      const blob = await fetch(variant.url).then((response) => response.blob());
      const file = new File([blob], variant.filename, { type: "image/png" });
      await navigator.share({ title: TITLE, files: [file] });
      setShareStatus("已打开系统分享");
    } catch (error) {
      if (error.name !== "AbortError") setShareStatus("可以保存图片后分享");
    }
  };

  const goHome = () => {
    setView("intro");
    setNotice("");
  };

  const openChallenges = () => {
    setView("bosses");
    setNotice("");
  };

  const openRules = () => {
    setRulesOpen(true);
    track("rules_open", run?.challengeId, { view });
  };

  useEffect(() => {
    const onKeyDown = (event) => {
      if (view !== "play" || rulesOpen || shareOpen) return;
      if (event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toUpperCase();
      const index = ["1", "2", "3"].includes(key) ? Number(key) - 1 : letters.indexOf(key);
      if (index !== -1 && !activeEntry && !busy) {
        event.preventDefault();
        choose(index);
        return;
      }
      if (key === "ENTER" && activeEntry && !event.target.closest?.("button, input, textarea")) {
        event.preventDefault();
        advance();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeEntry, advance, busy, choose, rulesOpen, shareOpen, view]);

  const challengeList = useMemo(() => CHALLENGES, []);
  const safeStore = store ?? { clientId: "", name: "", last: "", runs: {} };
  const showFeedback = Boolean(activeEntry);

  return (
    <div className="game-root" data-edition={mobile ? "mobile" : "desktop"}>
      <div className="shell">
        <SiteHeader onHome={goHome} onRules={openRules} />
        {notice ? (
          <div className="game-notice" role="status">
            <span>{notice}</span>
            <button type="button" aria-label="关闭提示" onClick={() => setNotice("")}>
              ×
            </button>
          </div>
        ) : null}
        <main
          id="screen"
          className="screen"
          data-view={view}
          data-feedback={showFeedback ? "true" : undefined}
        >
          {view === "play" && run ? (
            <PlayScreen
              run={run}
              busy={busy}
              onChoose={choose}
              onAdvance={advance}
              onSettle={settle}
            />
          ) : view === "results" && run?.result ? (
            <ResultsScreen
              run={run}
              shareStatus={shareStatus}
              posterBusy={posterBusy}
              onRestart={() => enterChallenge(run.challengeId, { restart: true })}
              onShare={openPoster}
              onShareLink={shareLink}
              onChangeDifficulty={openChallenges}
            />
          ) : view === "bosses" ? (
            <ChallengeMenu
              challenges={challengeList}
              saves={safeStore}
              busy={busy}
              onHome={goHome}
              onEnter={(challengeId) => enterChallenge(challengeId)}
            />
          ) : (
            <Intro
              edition={edition}
              name={nameInput}
              saves={safeStore}
              onNameChange={handleNameChange}
              onStart={openChallenges}
              onResume={resumeLatest}
            />
          )}
        </main>
        <noscript>
          <p className="noscript">启用 JavaScript 后即可开始游戏。</p>
        </noscript>
        <SiteFooter />
      </div>

      <RulesDialog open={rulesOpen} mobile={mobile} onClose={() => setRulesOpen(false)} />
      <ShareDialog
        open={shareOpen}
        variants={poster ? Object.values(poster.variants) : []}
        activeId={poster?.active}
        qrUrl={poster?.qrUrl}
        groupInvite={poster?.groupInvite}
        onSelect={(id) => setPoster((previous) => (previous ? { ...previous, active: id } : previous))}
        status={shareStatus}
        onNative={sharePoster}
        onClose={() => setShareOpen(false)}
      />
      <p className="sr-only" id="announcer" role="status" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
