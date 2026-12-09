"""黑话挑战端到端冒烟：真点完一轮、生成分享图、看榜单与手机版。

先启动服务（另开终端）：
    pnpm build && PORT=4000 pnpm start
再跑：
    BASE_URL=http://127.0.0.1:4000 pnpm test:e2e
依赖：pip install playwright；本机 Chrome 用 channel="chrome"，
没有 Chrome 时回落 Playwright 自带 Chromium。
"""
import os
import sys

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:4000").rstrip("/")
CHANNEL = os.environ.get("PW_CHANNEL", "chrome")
fails = []


def check(name, condition, extra=""):
    print(("  ✅ " if condition else "  ❌ ") + name + (f"   {extra}" if extra else ""))
    if not condition:
        fails.append(name)


def launch(browser_type):
    try:
        return browser_type.launch(channel=CHANNEL)
    except Exception:
        return browser_type.launch()


with sync_playwright() as p:
    browser = launch(p.chromium)
    ctx = browser.new_context(
        viewport={"width": 1280, "height": 900},
        permissions=["clipboard-read", "clipboard-write"],
    )
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)[:160]))

    print("\n【1】首页 → 难度 → 对局")
    page.goto(f"{BASE}/", wait_until="networkidle")
    check("首页标题", "互联网牛马" in page.inner_text("#start-title"))
    check("首页隐藏数据看板入口", page.get_by_role("link", name="数据看板").count() == 0)
    page.fill("#player-name", "端到端测试")
    page.click('[data-action="bosses"]')
    page.wait_for_selector(".challenge-card.friendly")
    check("三档难度都在", page.locator(".challenge-card").count() == 3)
    page.click(".challenge-card.friendly")
    page.wait_for_selector("#mission-title")
    check("题面有老板发言", len(page.inner_text(".message p")) > 10)
    check("拦截了正确答案泄露", page.locator(".choice-button .choice-result").count() == 0)

    print("\n【2】答题 → 反馈 → 刷新续玩")
    page.click(".choice-button")
    page.wait_for_selector("#feedback-title")
    check("反馈出现", "答对" in page.inner_text("#feedback-title") or "答错" in page.inner_text("#feedback-title"))
    page.reload(wait_until="networkidle")
    page.wait_for_selector(".resume-link")
    check("刷新后有继续入口", "继续上次" in page.inner_text(".resume-link"))
    page.click(".resume-link")
    page.wait_for_selector("#feedback-title")
    check("续玩停在复盘态", "第 1 / 10 题" in page.inner_text(".mission-tag"))

    print("\n【3】答完十题 → 结算")
    for _ in range(9):
        page.click(".next-button")
        page.wait_for_selector(".choice-button:not([disabled])")
        page.click(".choice-button")
        page.wait_for_selector("#feedback-title")
    page.click(".next-button")
    page.wait_for_selector("#ending-title")
    check("结果页出现", "转正" in page.inner_text("#ending-title"))
    page.click(".recap summary")
    check("复盘展开 10 条", page.locator(".recap-item").count() == 10)
    check("雷达图六轴", page.locator(".radar-axis").count() == 6)

    print("\n【3b】链接分享页只放成绩与能力图")
    run_id = page.evaluate(
        "() => { const s = JSON.parse(localStorage.getItem('ratus-blacktalk-challenge:v2')); return s.runs[s.last].id; }"
    )
    share = ctx.new_page()
    share.goto(f"{BASE}/share/{run_id}", wait_until="networkidle")
    check("分享页有名字", share.inner_text(".share-name") == "端到端测试", share.inner_text(".share-name"))
    check("分享页有 X / 10", "/ 10" in share.inner_text(".share-score"), share.inner_text(".share-score"))
    check("分享页有六轴雷达", share.locator(".radar-axis").count() == 6)
    check("分享页没有十题复盘", share.locator(".recap-item").count() == 0)
    check("分享页有我也去试试", share.locator(".share-cta a", has_text="我也去试试").count() == 1)
    home_url = share.eval_on_selector(".share-cta a", "link => link.href")
    check("CTA 指向首页", home_url.rstrip("/") == BASE, home_url)
    share.close()

    page.click('[data-action="share-link"]')
    page.wait_for_timeout(400)
    link_status = page.inner_text("#copy-status").strip()
    check("分享链接有复制反馈", link_status != "", link_status)
    clip = page.evaluate("navigator.clipboard.readText()")
    check("剪贴板含分享页链接", "/share/" in clip, clip[:60])

    print("\n【4】生成分享图")
    page.evaluate("() => Object.defineProperty(navigator, 'canShare', { value: () => true })")
    page.click('[data-action="poster"]')
    page.wait_for_selector("#share-dialog[open]")
    page.wait_for_function("document.querySelector('#share-preview')?.naturalWidth === 1080", timeout=8000)
    card = page.eval_on_selector("#share-preview", "img => [img.naturalWidth, img.naturalHeight]")
    check("默认成绩卡片 1080×1200", card == [1080, 1200], card)
    poster_status = page.inner_text("#share-status").strip()
    check("生成图片时已复制文案", "已复制" in poster_status, poster_status)
    poster_clip = page.evaluate("navigator.clipboard.readText()")
    check("文案含描述与链接", "/share/" in poster_clip and "答对" in poster_clip, poster_clip[:60])
    check("弹窗提示二维码位置", "二维码在图片底部" in page.inner_text("#share-dialog"))
    check(
        "弹窗已加载小红书群二维码和文案",
        page.get_by_alt_text("小红书群二维码", exact=True).evaluate("img => img.naturalWidth") > 0
        and page.locator(".share-scan").get_by_text("用小红书扫码入群，及时获得更多行业版本", exact=True).count() == 1,
    )
    check("保存按钮跟随样式", "成绩卡片" in page.inner_text("#share-save"), page.inner_text("#share-save"))
    tops = page.eval_on_selector_all(
        ".share-actions .button, .share-actions a.button",
        "els => [...new Set(els.filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().top)))]",
    )
    check("两个分享按钮在一行", page.locator("#share-native").count() == 1 and len(tops) == 1, tops)
    page.click('.share-tab:has-text("长图海报")')
    page.wait_for_function("document.querySelector('#share-preview')?.naturalHeight === 1600", timeout=5000)
    again = page.eval_on_selector("#share-preview", "img => [img.naturalWidth, img.naturalHeight]")
    check("长图海报 1080×1600", again == [1080, 1600], again)
    page.click('.share-tab:has-text("成绩卡片")')
    page.wait_for_function("document.querySelector('#share-preview')?.naturalHeight === 1200", timeout=5000)
    card_again = page.eval_on_selector("#share-preview", "img => [img.naturalWidth, img.naturalHeight]")
    check("切回卡片仍可用", card_again == [1080, 1200], card_again)

    print("\n【4b】手机分享弹窗一屏展示")
    for width, height in [(390, 844), (360, 640), (320, 568), (667, 375), (568, 320)]:
        page.set_viewport_size({"width": width, "height": height})
        for label, image_height in [("成绩卡片", 1200), ("长图海报", 1600)]:
            page.get_by_role("tab", name=label).click()
            page.wait_for_function(
                "(height) => document.querySelector('#share-preview')?.naturalHeight === height",
                arg=image_height,
            )
            layout = page.eval_on_selector(
                "#share-dialog",
                """dialog => {
                  const bounds = dialog.getBoundingClientRect();
                  const viewport = window.visualViewport;
                  const top = viewport?.offsetTop ?? 0;
                  const bottom = top + (viewport?.height ?? window.innerHeight);
                  const controls = [
                    ".dialog-close", ".share-tabs", "#share-preview",
                    ".share-scan figure:first-child", ".share-scan figure:last-child",
                    "#share-save", "#share-status",
                  ];
                  if (dialog.querySelector("#share-native")) controls.push("#share-native");
                  const clipped = controls.filter(selector => {
                    const rect = dialog.querySelector(selector).getBoundingClientRect();
                    return rect.height === 0 || rect.top < bounds.top || rect.bottom > bounds.bottom
                      || rect.left < bounds.left || rect.right > bounds.right;
                  });
                  const buttons = [...dialog.querySelectorAll(".share-actions .button")]
                    .map(button => button.getBoundingClientRect());
                  const actionsLeft = Math.min(...buttons.map(rect => rect.left));
                  const actionsRight = Math.max(...buttons.map(rect => rect.right));
                  return {
                    onScreen: bounds.top >= top && bounds.bottom <= bottom,
                    overflow: dialog.scrollHeight - dialog.clientHeight,
                    previewHeight: Math.round(dialog.querySelector("#share-preview").getBoundingClientRect().height),
                    actionsCentered: Math.abs(actionsLeft + actionsRight - bounds.left - bounds.right) <= 2,
                    clipped,
                  };
                }""",
            )
            check(
                f"{width}×{height} {label}一屏可见且按钮居中",
                layout["onScreen"] and layout["overflow"] <= 1
                and layout["previewHeight"] >= 100 and layout["actionsCentered"] and not layout["clipped"],
                layout,
            )
    page.set_viewport_size({"width": 1280, "height": 900})
    page.click("#share-dialog .dialog-close")
    page.wait_for_selector("#share-dialog", state="hidden")

    print("\n【5】排行榜与数据页")
    page.locator("footer").get_by_role("link", name="排行榜").click()
    page.wait_for_selector(".board-list")
    check("榜单有记录", page.locator(".board-row").count() >= 1)
    check("排行榜隐藏数据看板入口", page.get_by_role("link", name="数据看板").count() == 0)
    page.goto(f"{BASE}/stats")
    page.wait_for_selector(".stats-block")
    check("数据页有六项能力", page.locator(".axis-row").count() == 6)
    analytics = page.get_by_role("region", name="行为埋点")
    week = analytics.get_by_role("link", name="近 7 天")
    check("看板默认显示近 7 天", week.get_attribute("aria-current") == "page")
    answers = analytics.get_by_role("row", name="提交答案").locator("td").inner_text()
    check("看板聚合实际答题事件", int(answers.replace(",", "")) >= 10, answers)
    analytics.get_by_text("查看每日明细").click()
    check("可展开每日数据", analytics.locator(".event-daily time:visible").count() == 7)
    analytics.get_by_role("link", name="近 30 天").click()
    page.wait_for_selector('.event-range a[href$="days=30"][aria-current="page"]')
    check("看板可切换近 30 天", analytics.locator(".event-chart-day").count() == 30)

    print("\n【6】手机版")
    mobile = ctx.new_page()
    mobile.set_viewport_size({"width": 1100, "height": 900})
    mobile.goto(f"{BASE}/mobile", wait_until="networkidle")
    check("手机版标记", mobile.eval_on_selector(".game-root", "el => el.dataset.edition") == "mobile")
    check("手机版隐藏数据看板入口", mobile.get_by_role("link", name="数据看板").count() == 0)
    mobile.click('[data-action="resume"]')
    mobile.wait_for_selector("#ending-title")
    mobile.evaluate("() => Object.defineProperty(navigator, 'share', { value: undefined })")
    mobile.click('[data-action="share-link"]')
    mobile.wait_for_function("document.querySelector('#copy-status')?.textContent.includes('已复制')")
    for width in (1100, 390):
        mobile.set_viewport_size({"width": width, "height": 844})
        layout = mobile.eval_on_selector(
            ".ending-actions",
            """actions => {
              const statusY = document.querySelector('#copy-status').getBoundingClientRect().top;
              const buttons = [...actions.querySelectorAll('button')];
              const rows = new Set(buttons.map(button => Math.round(button.getBoundingClientRect().top)));
              const oneLine = buttons.every(button => {
                const label = document.createRange();
                label.selectNodeContents(button);
                return label.getClientRects().length === 1;
              });
              return { rows: rows.size, oneLine, statusBelow: statusY >= actions.getBoundingClientRect().bottom };
            }""",
        )
        check(f"{width}px 复制反馈在两排按钮下方且按钮文字横排", layout == {
            "rows": 2, "oneLine": True, "statusBelow": True,
        }, layout)
    mobile.goto(f"{BASE}/mobile", wait_until="networkidle")
    mobile.click('[data-action="bosses"]')
    mobile.click(".challenge-card.hard")
    mobile.wait_for_selector("#mission-title")
    check("手机版进度条吸顶", mobile.eval_on_selector(".rail", "el => getComputedStyle(el).position") == "sticky")
    mobile.click(".choice-button")
    mobile.wait_for_selector("#feedback-title")
    check("手机版下一题浮底", mobile.eval_on_selector(".mission-bottom", "el => getComputedStyle(el).position") == "fixed")

    check("无前端异常", not errors, "; ".join(errors[:3]))
    ctx.close()
    browser.close()

print("\n" + ("全部通过" if not fails else f"{len(fails)} 项失败：" + "、".join(fails)))
sys.exit(0 if not fails else 1)
