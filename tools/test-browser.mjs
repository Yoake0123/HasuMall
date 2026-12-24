// 浏览器级全站巡检：无头 Chrome + CDP，走 file:// 双击场景
// 检查每个页面的 JS 异常、console 错误、失败请求、关键 DOM 计数与音频播放
// 用法：node tools/test-browser.mjs
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME_CANDIDATES = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];
import fs from "node:fs";
const CHROME = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!CHROME) { console.log("!! 未找到 Chrome/Edge"); process.exit(1); }

const PORT = 9334;
const BASE = pathToFileURL(ROOT + "/").href;

const cases = [
  { name: "index", url: BASE + "index.html", checks: [["轮播图", ".slide-bg img", 3], ["入口卡", ".entrance-card", 3]] },
  { name: "characters", url: BASE + "characters.html", checks: [["角色卡", ".character-card", 12], ["筛选按钮", ".filter-bar button", 4]] },
  { name: "story", url: BASE + "story.html", checks: [["期别/时间线节点", "[data-era]", 40]] },
  { name: "story-detail 103001", url: BASE + "story-detail.html?id=103001", checks: [["精读小节", ".sd-sec", 3], ["译本分节", ".sd-part", 3]], expand: true, checksAfterExpand: [["带行号台词", ".sd-line[data-line]", 50]] },
  { name: "story-detail 105012", url: BASE + "story-detail.html?id=105012", checks: [["精读小节", ".sd-sec", 3]], expand: true, checksAfterExpand: [["带行号台词", ".sd-line[data-line]", 50]] },
  { name: "music", url: BASE + "music.html", checks: [["专辑卡", ".music-card", 60], ["分类标签", ".filter-bar button", 11]] },
  { name: "music 小队锚点", url: BASE + "music.html#team-sleez", checks: [["小队分节", "[id^=team-]", 4]] },
  { name: "music-detail", url: BASE + "music-detail.html?id=LACM-24836", checks: [["播放列表行", ".md-track", 3]], audio: true },
  { name: "visualization", url: BASE + "visualization.html", checks: [["图表卡", ".viz-card", 14], ["期别按钮", ".viz-global-era button", 4]] },
];

function makeConn(url) {
  const sock = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const events = [];
  sock.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method) events.push(msg);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      sock.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  const open = new Promise((r) => sock.addEventListener("open", r));
  return { send, events, open };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = path.join(ROOT, ".tmp-chrome-cdp").replace(/\\/g, "/");

const proc = spawn(CHROME, [
  "--headless=new",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--disable-gpu",
  "--autoplay-policy=no-user-gesture-required",
  "about:blank",
], { stdio: "ignore" });

let browser = null;
for (let i = 0; i < 60; i++) {
  await sleep(300);
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
    browser = makeConn((await r.json()).webSocketDebuggerUrl);
    await browser.open;
    break;
  } catch {}
}
if (!browser) { console.log("!! Chrome 未能启动"); proc.kill(); process.exit(1); }

let totalProblems = 0;
let cursor = 0;
for (const c of cases) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (m, p) => browser.send(m, p, sessionId);
  const problems = [];
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Network.setCacheDisabled", { cacheDisabled: true });

  const drain = () => {
    while (cursor < browser.events.length) {
      const { method, params, sessionId: sid } = browser.events[cursor++];
      if (sid !== sessionId) continue;
      if (method === "Runtime.exceptionThrown") {
        const d = params.exceptionDetails;
        problems.push("JS异常: " + String(d.exception?.description || d.text).split("\n")[0]);
      } else if (method === "Runtime.consoleAPICalled" && (params.type === "error" || params.type === "warning")) {
        const t = (params.args || []).map((a) => a.value ?? a.description ?? a.type).join(" ");
        if (!/favicon/i.test(t)) problems.push(`console.${params.type}: ${t.slice(0, 200)}`);
      } else if (method === "Network.loadingFailed") {
        if (!/ERR_ABORTED|Canceled/i.test(params.errorText || "")) problems.push(`请求失败: ${params.errorText}`);
      } else if (method === "Network.responseReceived" && params.type !== "Document") {
        if (params.response.status >= 400) problems.push(`HTTP ${params.response.status}: ${decodeURIComponent(params.response.url).replace(BASE, "")}`);
      }
    }
  };

  await send("Page.navigate", { url: c.url });
  const t0 = Date.now();
  let loaded = false;
  while (Date.now() - t0 < 20000) {
    await sleep(300);
    drain();
    const st = await send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
    if (st.result.value === "complete" && Date.now() - t0 > 2500) { loaded = true; break; }
  }
  await sleep(1500);
  drain();

  const checkResults = [];
  for (const [label, sel, min] of c.checks || []) {
    const r = await send("Runtime.evaluate", { expression: `document.querySelectorAll(${JSON.stringify(sel)}).length`, returnByValue: true });
    const n = r.result.value ?? -1;
    checkResults.push(`${label}=${n}${n >= min ? "" : `✗(需≥${min})`}`);
    if (!(n >= min)) problems.push(`DOM计数不符: ${label}=${n} 需≥${min}`);
  }
  if (c.expand) {
    await send("Runtime.evaluate", { expression: "var t=document.getElementById('sd-toggle'); if(t) t.click(); 'clicked'" });
    const t1 = Date.now();
    let n = 0;
    while (Date.now() - t1 < 15000) {
      await sleep(400);
      drain();
      const r = await send("Runtime.evaluate", { expression: "document.querySelectorAll('.sd-line[data-line]').length", returnByValue: true });
      n = r.result.value;
      if (n > 100) break;
    }
    checkResults.push("展开后行号台词=" + n);
    if (c.checksAfterExpand) for (const [label, sel, min] of c.checksAfterExpand) {
      if (label.startsWith("带行号台词")) { if (!(n >= min)) problems.push(`DOM计数不符: ${label}=${n} 需≥${min}`); }
      else {
        const r = await send("Runtime.evaluate", { expression: `document.querySelectorAll(${JSON.stringify(sel)}).length`, returnByValue: true });
        const v = r.result.value ?? -1;
        checkResults.push(`${label}=${v}`);
        if (!(v >= min)) problems.push(`DOM计数不符: ${label}=${v} 需≥${min}`);
      }
    }
  }
  if (c.audio) {
    const play = await send("Runtime.evaluate", {
      expression: `(async () => {
        const row = [...document.querySelectorAll('.md-track')].find(r => !r.classList.contains('disabled') && !r.querySelector('[disabled]'));
        if (!row) return 'no-track';
        row.click();
        const cur = document.getElementById('md-cur');
        const now = document.getElementById('md-now-t');
        for (let i = 0; i < 30; i++) {
          await new Promise(r => setTimeout(r, 200));
          if (cur && cur.textContent !== '0:00' && cur.textContent !== '--:--') return 'playing cur=' + cur.textContent + ' now=' + (now ? now.textContent : '?');
        }
        return '未播放 cur=' + (cur ? cur.textContent : 'nil') + ' playing行=' + document.querySelectorAll('.md-track.playing').length;
      })()`,
      awaitPromise: true, returnByValue: true,
    });
    const v = play.result?.value ?? "eval失败";
    checkResults.push("音频:" + v);
    if (!String(v).startsWith("playing")) problems.push("音频未能播放: " + v);
  }
  const uniq = [...new Set(problems)];
  totalProblems += uniq.length;
  console.log(`\n[${c.name}] ${loaded ? "加载完成" : "!! 超时"} | ${checkResults.join(" | ")}`);
  if (uniq.length) uniq.forEach((p) => console.log("   ⚠ " + p));
  else console.log("   无控制台错误、无失败请求");
  await browser.send("Target.closeTarget", { targetId }).catch(() => {});
  await sleep(300);
}

console.log("\nTOTAL_PROBLEMS=" + totalProblems);
if (totalProblems === 0) console.log("BROWSER-CHECK-OK");
await browser.send("Browser.close").catch(() => {});
proc.kill();
process.exit(totalProblems === 0 ? 0 : 1);
