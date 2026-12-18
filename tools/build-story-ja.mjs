// ============================================================
// 日文原文数据生成脚本（Node 运行：node tools/build-story-ja.mjs）
// 作用：读取 LLLLstories/原文，为 46 篇活动记录各生成一个按需加载的日文数据文件，
//       输出到 js/stories-ja/<话号ID>.js，供 story-detail.html 的「中日对照 / 日文原文」视图使用。
// 输入：
//   LLLLstories/分析/index.txt    —— 46 篇目录（第 8 列文件名与译文同名）
//   LLLLstories/原文/<文件名>.txt —— 官方日文剧本（物理行号是全站唯一引用口径）
//   js/stories/<ID>.js           —— 已生成的中文译本，用于逐行对齐校验
// 输出：js/stories-ja/<ID>.js，内容为 window.STORY_JA = { id, parts:[{ label, lines:[[物理行号, 原文]] }] }
// 口径：说话人标签不入库——生成时逐行断言与译本一致（校验不过直接 throw），
//       渲染端复用译本的说话人胶囊，省约 250KB 且不可能出现中日说话人不符。
// 参数：--check  只校验现有产物与语料是否一致，不写文件
// ============================================================
import fs from "fs";
import path from "path";
import vm from "vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const CHECK = process.argv.includes("--check");

/* ---------- 1. 目录 ---------- */
const catalog = [];
for (const line of read("LLLLstories/分析/index.txt").split(/\r?\n/)) {
  const m = line.match(/^\s*(\d{6})\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*(\d+)节\s*\|\s*(\d+)字\s*\|\s*(.+?\.txt)\s*\|\s*(https?\S+)/);
  if (m) catalog.push({ id: m[1], file: "LLLLstories/原文/" + m[8].trim() });
}
if (catalog.length !== 46) throw new Error("index.txt 目录应为 46 篇，实际 " + catalog.length);

function loadWindow(rel) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read(rel), ctx);
  return ctx.window;
}

/* ---------- 2. 解析原文：分节 + 每句物理行号 ----------
   与 build-story-data.mjs 的 parseStory 同构（跳过空行与分隔线、无说话人前缀的续行并入上一句），
   区别只在于记录每句在文件中的物理行号。 */
function parseOriginal(item) {
  const lines = read(item.file).split(/\r?\n/);
  const sepIdx = lines.findIndex(l => /^={10,}\s*$/.test(l));
  if (sepIdx < 0) throw new Error(item.id + " 未找到正文分隔线");
  const parts = [];
  let cur = null;
  for (let i = sepIdx + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    const n = i + 1; // 物理行号（1 起，文件头占前若干行）
    if (!t || /^={10,}\s*$/.test(t)) continue;
    if (/^【.+】$/.test(t)) { cur = { label: t.slice(1, -1), lines: [] }; parts.push(cur); continue; }
    const ci = t.indexOf("：");
    if (ci > 0 && ci < 40) {
      cur = cur || { label: "正文", lines: [] };
      cur.lines.push([n, t.slice(0, ci), t.slice(ci + 1)]);
    } else if (cur && cur.lines.length) {
      cur.lines[cur.lines.length - 1][2] += "\n" + t;
    } else if (cur) {
      cur.lines.push([n, "独白", t]);
    }
  }
  return parts;
}

/* ---------- 3. 与站点译本逐行对齐校验 ---------- */
function assertAligned(item, ja, zhParts) {
  const errs = [];
  const zhLabels = zhParts.map(p => p.label);
  const jaLabels = ja.map(p => p.label);
  if (zhLabels.join("\u0001") !== jaLabels.join("\u0001")) {
    errs.push("分节名不一致\n  站点: " + zhLabels.join(" | ") + "\n  原文: " + jaLabels.join(" | "));
    return errs;
  }
  ja.forEach((p, i) => {
    const zl = zhParts[i].lines || [];
    if (zl.length !== p.lines.length) errs.push(zhLabels[i] + " 行数不同 站点 " + zl.length + " / 原文 " + p.lines.length);
    p.lines.forEach((l, j) => {
      const z = zl[j];
      if (!z) return;
      if (z[0] !== l[1]) errs.push(zhLabels[i] + " 第 " + (j + 1) + " 句说话人不同 站点「" + z[0] + "」/ 原文「" + l[1] + "」");
    });
  });
  const nums = [];
  ja.forEach(p => p.lines.forEach(l => nums.push(l[0])));
  for (let i = 1; i < nums.length; i++) if (nums[i] <= nums[i - 1]) errs.push("物理行号非严格递增：" + nums[i - 1] + " → " + nums[i]);
  return errs;
}

/* ---------- 4. 输出 ---------- */
const outDir = path.join(ROOT, "js", "stories-ja");
if (!CHECK) fs.mkdirSync(outDir, { recursive: true });
let totalBytes = 0, totalLines = 0;
const problems = [];
for (const item of catalog) {
  const zhParts = loadWindow(path.join("js", "stories", item.id + ".js")).STORY_PAGE.parts;
  const ja = parseOriginal(item);
  const errs = assertAligned(item, ja, zhParts);
  if (errs.length) { problems.push(item.id + ":\n" + errs.slice(0, 6).join("\n")); continue; }
  const page = {
    id: item.id,
    parts: ja.map(p => ({ label: p.label, lines: p.lines.map(l => [l[0], l[2]]) }))
  };
  const js = "// 自动生成：日文原文（话 " + item.id + "），逐行对齐 js/stories/" + item.id + ".js 的 parts。来源：LLLLstories/原文，更新请运行 node tools/build-story-ja.mjs\n" +
    "window.STORY_JA = " + JSON.stringify(page).replace(/<\//g, "<\\/") + ";\n";
  totalBytes += Buffer.byteLength(js);
  totalLines += page.parts.reduce((n, p) => n + p.lines.length, 0);
  if (CHECK) {
    const onDisk = read(path.join("js", "stories-ja", item.id + ".js"));
    if (onDisk !== js) problems.push(item.id + ": 产物与语料不一致，需重跑 build-story-ja.mjs");
  } else {
    fs.writeFileSync(path.join(outDir, item.id + ".js"), js, "utf8");
  }
}
if (problems.length) throw new Error("对齐校验失败 " + problems.length + " 篇：\n\n" + problems.join("\n\n"));
console.log((CHECK ? "校验通过" : "生成") + " 46 篇 -> " + path.relative(ROOT, outDir) +
  "，台词行 " + totalLines + "，总计 " + (totalBytes / 1048576).toFixed(2) + " MB");
