// 生成全站搜索数据：
//   js/search-index.js  轻量索引（角色 / 剧情 / 发行 / 曲目 / 页面）
//   js/search-fulltext.js  可选全文台词索引（中译 + 日文原文 + 原文行号，约 8 MB，首次深搜时按需加载）
// 依赖：js/stories-ja/<ID>.js（先运行 node tools/build-story-ja.mjs）
// 运行：node tools/build-search-index.mjs
import fs from "fs";
import path from "path";
import vm from "vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
const write = (p, s) => fs.writeFileSync(path.join(ROOT, p), s);

function loadWindow(file) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read(file), ctx);
  return ctx.window;
}

const characters = loadWindow("js/characters-data.js").CHARACTERS_DATA || [];
const music = loadWindow("js/music-data.js").MUSIC_DATA || [];

const storyHtml = read("story.html");
const storyJson = storyHtml.match(/<script type="application\/json" id="story-data">([\s\S]*?)<\/script>/);
if (!storyJson) throw new Error("story.html 中未找到 story-data");
const stories = JSON.parse(storyJson[1]);

const index = [];

/* 角色 */
characters.forEach(c => {
  const quoteText = (c.quotes || []).map(q => q.text + " " + q.source).join(" ");
  index.push({
    type: "character",
    id: c.id,
    title: c.nameJa || c.name,
    sub: [c.reading, c.team, c.generation, "CV " + c.cv].filter(Boolean).join(" · "),
    url: "characters.html?open=" + encodeURIComponent(c.id),
    color: c.color || "",
    body: [
      c.name, c.nameJa, c.reading, c.team, c.generation, c.cv,
      c.tagline, c.catchphrase, c.personality, c.arc, c.notable, quoteText
    ].filter(Boolean).join(" ")
  });
});

/* 剧情：标题、摘要、精读小标题与首段 */
stories.forEach(it => {
  const page = loadWindow("js/stories/" + it.id + ".js").STORY_PAGE;
  const noteText = (page.note || []).map(sec => {
    const ps = (sec.ps || []).join(" ");
    return [sec.h, ps].filter(Boolean).join(" ");
  }).join(" ").slice(0, 1600);
  index.push({
    type: "story",
    id: it.id,
    title: it.titleZh,
    sub: [it.era, it.date, page.lineCount + " 句台词", it.sections + " 节"].join(" · "),
    url: "story-detail.html?id=" + encodeURIComponent(it.id),
    body: [it.titleJa, it.summary, it.era, page.eraLabel, noteText].filter(Boolean).join(" ")
  });
});

/* 音乐发行与曲目 */
music.forEach(s => {
  const tracks = s.tracks || [];
  index.push({
    type: "music",
    id: s.id,
    title: s.titleJa,
    sub: [s.date, s.catNo, s.cat, s.teams.join(" / ")].join(" · "),
    url: "music-detail.html?id=" + encodeURIComponent(s.id),
    body: [
      s.titleZh, s.no, s.cat, s.catNo, s.note,
      s.teams.join(" "),
      tracks.map(t => t.t + " " + (t.by || "") + " " + (t.orig || "")).join(" ")
    ].filter(Boolean).join(" ")
  });
  tracks.forEach((t, i) => {
    index.push({
      type: "track",
      id: s.id + "-" + i,
      title: t.t,
      sub: [s.titleJa, "第 " + (t.no || i + 1) + " 曲", t.by].filter(Boolean).join(" · "),
      url: "music-detail.html?id=" + encodeURIComponent(s.id) + "&track=" + i,
      body: [t.t, t.by, t.orig, s.titleJa, s.titleZh, s.catNo, s.cat].filter(Boolean).join(" ")
    });
  });
});

/* 固定页面 */
[
  ["home", "首页", "学院概览与栏目入口", "index.html", "蓮ノ空 莲之空 学院 首页 关于"],
  ["characters", "角色介绍", "12 位角色档案与代表台词", "characters.html", "角色 人物 小队 声优 台词 性格"],
  ["story", "剧情时间线", "46 篇活动记录时间线", "story.html", "剧情 故事 时间线 章节 活动记录"],
  ["music", "音乐作品", "69 张发行与 505 首曲目", "music.html", "音乐 歌曲 专辑 单曲 曲目 试听"],
  ["visualization", "数据可视化", "剧情与角色数据图表", "visualization.html", "数据 可视化 图表 统计 台词量 热力图 关系"]
].forEach(([id, title, sub, url, body]) => {
  index.push({ type: "page", id, title, sub, url, body });
});

write("js/search-index.js",
  "// 自动生成：全站轻量搜索索引。运行 node tools/build-search-index.mjs 更新。\n" +
  "window.SEARCH_INDEX = " + JSON.stringify(index) + ";\n");

/* 全文台词索引（可选加载）：中译 + 日文原文 + 原文物理行号 */
const lines = [];
stories.forEach(it => {
  const page = loadWindow("js/stories/" + it.id + ".js").STORY_PAGE;
  const ja = loadWindow("js/stories-ja/" + it.id + ".js").STORY_JA;
  if (!ja || ja.id !== it.id) throw new Error(it.id + " 日文原文缺失，请先运行 node tools/build-story-ja.mjs");
  if (ja.parts.length !== page.parts.length) throw new Error(it.id + " 中日分节数不一致");
  (page.parts || []).forEach((part, pi) => {
    const jaPart = ja.parts[pi];
    if (jaPart.label !== part.label) throw new Error(it.id + " 第 " + (pi + 1) + " 节分节名不一致：" + part.label + " / " + jaPart.label);
    (part.lines || []).forEach((line, li) => {
      const text = line[1] || "";
      if (!text) return;
      const src = jaPart.lines[li];
      if (!src) throw new Error(it.id + " 第 " + (pi + 1) + " 节第 " + (li + 1) + " 句缺原文");
      lines.push({ s: page.id, p: pi, n: src[0], sp: line[0] || "", t: text, j: src[1] || "" });
    });
  });
});

write("js/search-fulltext.js",
  "// 自动生成：剧情全文台词搜索索引（按需加载）。运行 node tools/build-search-index.mjs 更新。\n" +
  "window.SEARCH_LINES = " + JSON.stringify(lines) + ";\n");

console.log("search-index: " + index.length + " 条");
console.log("search-fulltext: " + lines.length + " 行");
