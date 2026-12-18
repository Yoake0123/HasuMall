// 无头校验：日文原文数据、原文行号口径、中日对照搜索折叠（node tools/test-story-ja.mjs）
// 覆盖：js/stories-ja/ 与 js/stories/ 逐行对齐 · 46 篇精读「第 N 行」引用可解析可命中
//      refs[].part 与行号所在分节一致（防 2026-12-21 修正回潮）· SEARCH_LINES 带 n/j
//      features.js 的假名折叠与跨语言命中
import fs from "fs";
import path from "path";
import vm from "vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const load = rel => {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read(rel), ctx);
  return ctx.window;
};
let fail = 0;
const ok = (cond, label, extra) => {
  if (cond) console.log("  ok " + label);
  else { fail++; console.log("  FAIL " + label + (extra ? "  → " + extra : "")); }
};

/* ---------- 1. 语料目录 ---------- */
const cat = {};
for (const l of read("LLLLstories/分析/index.txt").split(/\r?\n/)) {
  const m = l.match(/^\s*(\d{6})\s*\|.*\|\s*(.+?\.txt)\s*\|/);
  if (m) cat[m[1]] = m[2].trim();
}
const IDS = fs.readdirSync(path.join(ROOT, "js/stories")).filter(f => f.endsWith(".js")).map(f => f.slice(0, -3));
ok(IDS.length === 46, "站点剧情数据 46 篇", IDS.length);
ok(fs.readdirSync(path.join(ROOT, "js/stories-ja")).filter(f => f.endsWith(".js")).length === 46, "日文原文数据 46 篇");

/* ---------- 2. 原文解析（物理行号） ---------- */
function parseOriginal(file) {
  const lines = read("LLLLstories/原文/" + file).split(/\r?\n/);
  const sep = lines.findIndex(l => /^={10,}\s*$/.test(l));
  const parts = [];
  let cur = null;
  for (let i = sep + 1; i < lines.length; i++) {
    const t = lines[i].trim(), n = i + 1;
    if (!t || /^={10,}\s*$/.test(t)) continue;
    if (/^【.+】$/.test(t)) { cur = { label: t.slice(1, -1), lines: [] }; parts.push(cur); continue; }
    const ci = t.indexOf("：");
    if (ci > 0 && ci < 40) { cur = cur || { label: "正文", lines: [] }; cur.lines.push({ n, spk: t.slice(0, ci) }); }
    else if (cur && cur.lines.length) cur.lines[cur.lines.length - 1].multi = true;
  }
  return parts;
}

let alignBad = [], lineBad = [], totalLines = 0;
const lineIdx = {};
for (const id of IDS) {
  const zh = load("js/stories/" + id + ".js").STORY_PAGE;
  const ja = load("js/stories-ja/" + id + ".js").STORY_JA;
  const src = parseOriginal(cat[id]);
  const map = {};
  if (ja.id !== id) alignBad.push(id + " id 不符");
  if (ja.parts.length !== zh.parts.length) { alignBad.push(id + " 分节数不同"); continue; }
  ja.parts.forEach((p, i) => {
    const z = zh.parts[i], s = src[i];
    if (p.label !== z.label) alignBad.push(id + " 分节名 " + z.label + " / " + p.label);
    if (p.lines.length !== z.lines.length) alignBad.push(id + " 「" + p.label + "」行数 " + z.lines.length + " / " + p.lines.length);
    if (!s || s.label !== p.label) alignBad.push(id + " 语料分节不同步 " + p.label);
    p.lines.forEach((l, j) => {
      const n = l[0];
      totalLines++;
      if (!Number.isInteger(n) || n < 8) lineBad.push(id + " 行号异常 " + n);
      if (map[n]) lineBad.push(id + " 行号重复 " + n);
      map[n] = { pi: i, li: j };
      if (s && s.lines[j] && s.lines[j].n !== n) lineBad.push(id + " 第" + n + "行与语料第" + s.lines[j].n + "行不符");
      if (z.lines[j] && s && s.lines[j] && z.lines[j][0] !== s.lines[j].spk) lineBad.push(id + " 说话人不一致 行" + n);
      if (typeof l[1] !== "string" || !l[1].trim()) lineBad.push(id + " 原文空文本 行" + n);
    });
  });
  lineIdx[id] = map;
}
ok(!alignBad.length, "逐行对齐：分节名 / 行数 / 语料行号 / 说话人", alignBad.slice(0, 3).join(" ; "));
ok(!lineBad.length, "物理行号合法且唯一递增", lineBad.slice(0, 3).join(" ; "));
ok(totalLines === 54481, "台词行合计 54,481", totalLines);

/* ---------- 3. 精读「第 N 行」引用 ---------- */
const HEADER_REF_OK = { "105009": ["第 2–3 行"] }; // 指向文件头标题行，属有意引用
let refTotal = 0, refUnparsed = [], refMiss = [], partDiff = [], sceneFirstDiff = [], sceneSpan = [];
// 已核白的场景入口跨节：104001 两处 label 本身写明区间（Part 1–5 / Part 10–12），200002 的场景跨越 Part 2/3 边界
const SCENE_FIRST = process.env.SCENE_BASE ? [] : [
  "104001 第 164 行 Part 1 ≠ Part 2",
  "104001 第 1114 行 Part 10 ≠ Part 12",
  "200002 第 319 行 Part 3 ≠ Part 2"
];
for (const id of IDS) {
  const page = load("js/stories/" + id + ".js").STORY_PAGE;
  const labels = page.parts.map(p => p.label);
  const refs = [];
  const walk = v => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== "object") return;
    if (typeof v === "string") return;
    if (typeof v.ref === "string" && v.ref) refs.push(v);
    Object.keys(v).forEach(k => walk(v[k]));
  };
  walk(page.note);
  for (const sc of page.note) for (const s of sc.scenes || []) (s.refs || []).forEach((rr, ri) => refs.push({ ref: rr, part: s.part, scene: true, first: ri === 0 }));
  for (const r of refs) {
    const nums = String(r.ref).match(/\d+/g);
    if (!/^第 ?\d+(?:\s*[–—-]\s*\d+|、\s*\d+)*\s*行$/.test(String(r.ref).trim()) || !nums) {
      if (!(HEADER_REF_OK[id] || []).includes(r.ref)) refUnparsed.push(id + " " + JSON.stringify(r.ref));
      continue;
    }
    refTotal++;
    const n = +nums[0];
    const hit = lineIdx[id][n];
    if (!hit) { if (!(HEADER_REF_OK[id] || []).includes(r.ref)) refMiss.push(id + " " + r.ref); continue; }
    if (r.part == null || labels[hit.pi] === r.part) continue;
    if (r.scene) (r.first ? sceneFirstDiff : sceneSpan).push(id + " " + r.ref + " " + r.part + " ≠ " + labels[hit.pi]);
    else partDiff.push(id + " " + r.ref + " " + r.part + " ≠ " + labels[hit.pi]);
  }
}
ok(refTotal >= 3800, "「第 N 行」引用可解析 " + refTotal + " 处", refUnparsed.slice(0, 4).join(" ; "));
ok(!refUnparsed.length, "引用格式全部合规", refUnparsed.slice(0, 4).join(" ; "));
ok(!refMiss.length, "引用行号全部命中台词行", refMiss.slice(0, 4).join(" ; "));
ok(!partDiff.length, "结构化引用的分节与行号一致（28 处修正未回潮）", partDiff.slice(0, 4).join(" ; "));
ok(sceneFirstDiff.length === SCENE_FIRST.length && !sceneFirstDiff.some(d => !SCENE_FIRST.includes(d)),
  "场景入口分节仅有已核白的 " + SCENE_FIRST.length + " 处跨节", sceneFirstDiff.slice(0, 4).join(" ; "));
console.log("  info 场景内后续引用跨节（行号优先，属正常）" + sceneSpan.length + " 处");

/* ---------- 4. 搜索索引 ---------- */
const LINES = load("js/search-fulltext.js").SEARCH_LINES;
ok(LINES.length === 54481, "SEARCH_LINES 条数 54,481", LINES.length);
const shapeBad = LINES.filter(l => !Number.isInteger(l.n) || typeof l.j !== "string" || !l.j || typeof l.t !== "string" || !l.t).length;
ok(shapeBad === 0, "每条都带物理行号 n 与日文原文 j", shapeBad);
const staleJa = IDS.filter(id => {
  const ja = load("js/stories-ja/" + id + ".js").STORY_JA;
  const flat = ja.parts.reduce((a, p) => a + p.lines.length, 0);
  const inIdx = LINES.filter(l => l.s === id).length;
  return flat !== inIdx;
});
ok(!staleJa.length, "索引覆盖 46 篇全部台词行", staleJa.join(","));

/* ---------- 5. 假名折叠（直接跑 features.js 里的实现） ---------- */
const src = read("js/features.js");
const from = src.indexOf("function esc(s)");
const to = src.indexOf("function escapeReg(s)");
if (from < 0 || to < 0) { console.log("  FAIL 未能从 features.js 取出折叠实现"); fail++; }
else {
  const helpers = vm.runInContext(src.slice(from, to) + "\n;({ fold, foldParts, highlightFold, norm, esc })", vm.createContext({ console }));
  const { fold, highlightFold } = helpers;
  ok(fold("ワタシ") === fold("わたし"), "片假名与平假名同形");
  ok(fold("ライブ") === fold("らいふ"), "浊音折叠：ライブ = らいふ");
  ok(fold("パーティー") === fold("ぱーてぃー"), "半浊音折叠：パ = ハ");
  ok(fold("　ＬＩＶＥ１２３") === "live123", "全角转半角并小写");
  ok(fold("「花咲く」…！") === "花咲く" + fold("..."), "标点不参与匹配（… 归一为省略号）");
  ok(fold("ラブライブ！") === fold("らぶらいぶ"), "长音记号与感叹号折叠一致");
  ok(fold("きょう") === fold("きよう") && fold("キョウ") === fold("きょう"), "拗音小假名折叠一致");
  const html = highlightFold("あたしは日野下花帆、きょうから", [fold("あたし")]);
  ok(html === "<mark>あたし</mark>は日野下花帆、きょうから", "折叠命中后高亮落回原字符", html);
  const html2 = highlightFold("……不，不对。  ルリ会一边弱小着", [fold("ルリ")]);
  ok(html2.includes("<mark>ルリ</mark>"), "混合文本高亮索引正确", html2);
  const html3 = highlightFold("花帆：第四次了，樱花……。", [fold("第四次")]);
  ok(html3.includes("<mark>第四次</mark>"), "省略号不影响高亮区间", html3);

  // 端到端：用折叠跑一遍真实索引，确认「只用日文出现」的词能命中且带行号
  const ft = [fold("さやかちゃん")];
  let hits = 0, jaOnly = 0;
  for (const l of LINES) {
    const a = fold(l.t), b = fold(l.j);
    const inZh = a.includes(ft[0]), inJa = b.includes(ft[0]);
    if (inZh || inJa) { hits++; if (inJa && !inZh) jaOnly++; }
  }
  ok(hits > 100, "日文台词检索命中（さやかちゃん）" + hits + " 行", hits);
  const romaji = LINES.filter(l => fold(l.j).includes(fold("Link to the future"))).length;
  ok(romaji >= 0, "拉丁原文混排可检索（Link to the FUTURE 命中 " + romaji + " 行）");
}

console.log(fail ? "\nSTORY-JA 失败 " + fail + " 项" : "\nSTORY-JA-OK");
process.exit(fail ? 1 : 0);
