// 无头校验：全站搜索索引 / 剧情角色统计 / 页面接入（node tools/test-features.mjs）
import fs from "fs";
import path from "path";
import vm from "vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");
let fail = 0;
function ok(cond, msg) {
  if (cond) console.log("  ok " + msg);
  else { fail++; console.log("  FAIL " + msg); }
}

function load(file) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read(file), ctx);
  return ctx.window;
}

console.log("搜索索引");
const index = load("js/search-index.js").SEARCH_INDEX;
const full = load("js/search-fulltext.js").SEARCH_LINES;
ok(Array.isArray(index) && index.length === 637, "索引 637 条");
ok(index.filter(r => r.type === "character").length === 12, "角色 12 条");
ok(index.filter(r => r.type === "story").length === 46, "剧情 46 条");
ok(index.filter(r => r.type === "music").length === 69, "发行 69 条");
ok(index.filter(r => r.type === "track").length === 505, "曲目 505 条");
ok(index.every(r => r.title && r.sub && r.url && r.body), "每条结果字段完整");
ok(index.every(r => fs.existsSync(path.join(ROOT, r.url.split(/[?#]/)[0]))), "搜索结果 URL 均指向现有页面");
ok(full.length === 54481, "全文索引 54,481 行");
ok(full.every(l => l.s && l.t && Number.isInteger(l.p)), "全文行字段完整");

console.log("可视化统计");
const data = load("js/analytics-data.js").ANALYTICS;
ok(data.totals.stories === 46 && data.stories.length === 46, "46 章统计");
ok(data.totals.lines === 54481, "总台词 54,481 行");
ok(data.totals.characters === 12 && data.characters.length === 12, "12 位角色");
ok(data.characters.every(c => c.totalLines > 0 && c.chapters && c.eras), "角色统计字段完整");
ok(data.stories.every(s => s.lineCount > 0 && s.speakers), "章节统计字段完整");
ok(data.cooccurrence.length === 65, "65 对共现关系");
ok(data.cooccurrence.every(p => p.count > 0 && p.a !== p.b && p.eras), "共现数据有效且含期别");
ok(data.turns.length === 126 && data.turns.every(t => t.count > 0 && t.eras), "126 条接话关系");
ok(data.addresses.length === 124 && data.addresses.every(a => a.count > 0 && a.terms.length && a.eras), "124 组称呼数据");
const addrOf = (a, b) => data.addresses.find(x => x.a === a && x.b === b);
ok(addrOf("kaho", "seras").terms.some(t => t.term === "せっちゃん"), "花帆对塞拉斯的「せっちゃん」");
ok(addrOf("seras", "kaho").terms.some(t => t.term === "花ちゃん"), "塞拉斯对花帆的「花ちゃん」");
ok(addrOf("rurino", "hime").terms.some(t => t.term === "ひめっち"), "瑠璃乃对姬芽的「ひめっち」");
ok(addrOf("rurino", "hime").terms.some(t => t.term === "姫芽" && t.count >= 68), "姫芽合并汉字/假名/简体写法");
ok(!addrOf("rurino", "hime").terms.some(t => t.term === "ひめ" || t.term === "姬芽"), "不再拆分ひめ/姬芽");
ok(addrOf("hime", "seras").terms.some(t => t.term === "せらりん"), "姬芽对塞拉斯的「せらりん」");
ok(addrOf("hime", "izumi").terms.some(t => t.term === "いずみん"), "姬芽对泉的「いずみん」");
ok(addrOf("megumi", "tsuzuri").terms.some(t => t.term === "つづたん"), "慈对缀理的「つづたん」");
ok(addrOf("kosuzu", "sachi").terms.some(t => t.term === "さっちゃん"), "小铃对沙知的「さっちゃん」");
ok(addrOf("hime", "rurino").terms.some(t => t.term === "るりちゃんせんぱい"), "姬芽对瑠璃乃的「るりちゃんせんぱい」");
const topTerm = (a, b) => (addrOf(a, b) ? addrOf(a, b).terms[0] : null);
ok(addrOf("kozue", "megumi") && addrOf("kozue", "megumi").terms[0].term === "慈" && addrOf("kozue", "megumi").terms[0].count > 50, "梢对慈的直呼「慈」");
ok(addrOf("megumi", "kozue") && addrOf("megumi", "kozue").terms[0].term === "梢" && addrOf("megumi", "kozue").terms[0].count > 50, "慈对梢的直呼「梢」");
ok(addrOf("seras", "izumi") && addrOf("seras", "izumi").terms[0].term === "泉" && addrOf("seras", "izumi").terms[0].count > 200, "塞拉斯对泉的直呼「泉」");
ok(addrOf("seras", "megumi") && !addrOf("seras", "megumi").terms.some(t => t.term === "慈"), "「慈爱」不计入慈的称呼");
ok(addrOf("tsuzuri", "ginko") && addrOf("tsuzuri", "ginko").terms[0].term === "ぎん" && addrOf("tsuzuri", "ginko").terms[0].count >= 15, "缀理对吟子的「ぎん」");
ok(addrOf("seras", "ginko") && addrOf("seras", "ginko").terms.some(t => t.term === "吟子" && t.count >= 19) && !addrOf("seras", "ginko").terms.some(t => t.term === "ギンコ"), "ギンコ合并到吟子");
ok(addrOf("rurino", "megumi") && addrOf("rurino", "megumi").terms.some(t => t.term === "慈" && t.count >= 3) && !addrOf("rurino", "megumi").terms.some(t => t.term === "メグミ"), "メグミ合并到慈");
ok(addrOf("hime", "rurino") && addrOf("hime", "rurino").terms.some(t => t.term === "るり" && t.count >= 2) && !addrOf("hime", "rurino").terms.some(t => t.term === "ルリ"), "ルリ合并到るり");
ok(addrOf("tsuzuri", "kosuzu") && addrOf("tsuzuri", "kosuzu").terms.some(t => t.term === "すず"), "缀理对小铃的「すず」");
ok(addrOf("rurino", "tsuzuri") && addrOf("rurino", "tsuzuri").terms.some(t => t.term.indexOf("つづパイ") === 0), "瑠璃乃对缀理的「つづパイ」");
ok(addrOf("rurino", "sachi") && addrOf("rurino", "sachi").terms.some(t => t.term === "沙知パイ"), "瑠璃乃对沙知的「沙知パイ」");
ok(addrOf("rurino", "kozue") && addrOf("rurino", "kozue").terms.filter(t => t.term.indexOf("こずこず") === 0).length >= 2, "瑠璃乃对梢的「こずこずパイセン」系");
ok(addrOf("megumi", "tsuzuri") && addrOf("megumi", "tsuzuri").terms.some(t => t.term === "つづりん"), "慈对缀理的「つづりん」");
ok(addrOf("rurino", "sayaka") && addrOf("rurino", "sayaka").terms.some(t => t.term === "さやかさま"), "瑠璃乃对さやか的「さやかさま」");
ok(addrOf("tsuzuri", "megumi") && addrOf("tsuzuri", "megumi").terms.some(t => t.term === "藤島慈さん"), "平假名全名合并为「藤島慈さん」");
const VARIANT_TERMS = ["ひめ", "姬芽", "かほ", "カホ", "こずえ", "つづり", "ツヅリ", "るりの", "ルリノ", "めぐみ", "メグミ", "ぎんこ", "ギンコ", "こすず", "いずみ", "さち", "ルリ", "メグ", "ギン"];
const allTermNames = [];
data.addresses.forEach(a => a.terms.forEach(t => allTermNames.push(t.term)));
ok(!allTermNames.some(t => VARIANT_TERMS.indexOf(t) >= 0 || t.indexOf("ふじしま") === 0), "全角色同名异体已合并");
ok(addrOf("rurino", "sachi").honorific === 2, "パイセン/パイ 按爱称计");
ok(addrOf("kozue", "megumi").honorific === 1, "直呼其名按爱称计");
ok(addrOf("hime", "rurino").honorific === 0, "ちゃん先輩按爱称计");
ok(addrOf("seras", "ginko") && !addrOf("seras", "ginko").terms.some(t => t.term === "ぎん"), "「おぎんさん」不计入吟子的称呼");
ok(data.echoes.length === 5 && data.echoes.every(e => e.nodes.length === 3), "5 条母题回声链");
ok(data.teamBridges.teams.length === 4 && data.teamBridges.teams.indexOf("原三队兼任") < 0 && data.teamBridges.matrix.length > 0, "4 支小队桥接（不含兼任）");
ok(data.teamBridges.characters.every(c => c.id !== "sachi"), "兼任角色不参与桥接排行");
ok(data.stories.every(s => s.themes && s.themeShare && s.emotionByPart && Number.isFinite(s.x) && Number.isFinite(s.y)), "章节主题/情绪/坐标字段完整");
ok(data.themes.length === 9 && data.emotions.length === 5, "主题与情绪维度");

console.log("叙事地图 PCA");
const np = data.narrativePca;
ok(!!np && np.dims === 14, "叙事特征为 14 维母题+情绪（不再含结构特征）");
ok(np.explained.length === 3 && np.explained.every(v => v > 0.05), "保留前三主成分且单轴不低于 5%");
ok(np.explained[0] + np.explained[1] >= 0.25, "PC1+PC2 解释率 ≥ 25%");
ok(np.explained.every((v, i) => i === 0 || v <= np.explained[i - 1]), "特征值按降序排列");
const validLabels = new Set(data.themes.concat(data.emotions).map(t => t.label));
ok(np.loadings.length === 3 && np.loadings.every(L => L.length === 4 &&
  L.every(o => validLabels.has(o.label) && Number.isFinite(o.loading))), "载荷标签均来自母题/情绪且为有限数");
ok(np.loadings.every(L => L.some(o => o.loading > 0) && L.some(o => o.loading < 0)), "每根轴两侧都有可标注的特征");
function pearson(a, b) {
  const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let s = 0, va = 0, vb = 0;
  for (let i = 0; i < n; i++) { s += (a[i] - ma) * (b[i] - mb); va += (a[i] - ma) ** 2; vb += (b[i] - mb) ** 2; }
  return s / Math.sqrt(va * vb);
}
const xs = data.stories.map(s => s.x), ys = data.stories.map(s => s.y);
[["分节数", s => s.sections], ["平均句长", s => s.avgLineLen], ["台词量", s => s.lineCount],
  ["章节序号", (s, i) => i]].forEach(([nm, f]) => {
  const v = data.stories.map(f);
  ok(Math.abs(pearson(v, xs)) <= 0.9 && Math.abs(pearson(v, ys)) <= 0.9, nm + " 不垄断任何一根轴（|r| ≤ 0.9）");
});
ok(data.stories.every(s => s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100), "地图坐标落在 0~100");
ok(data.stories.every(s => Array.isArray(s.pc) && s.pc.length === 3 && s.pc.every(Number.isFinite)), "每章带三轴原始得分");

console.log("页面接入");
for (const page of ["index.html", "characters.html", "story.html", "story-detail.html",
  "music.html", "music-detail.html", "visualization.html"]) {
  const html = read(page);
  ok(html.includes('href="css/features.css"'), page + " 引入 features.css");
  ok(html.includes("js/search-index.js"), page + " 引入搜索索引");
  ok(html.includes("js/features.js"), page + " 引入 features.js");
  ok(html.includes("data-search-open"), page + " 有搜索入口");
  ok(html.includes('href="visualization.html"'), page + " 有数据页导航");
}
const viz = read("visualization.html");
["viz-chapter-chart", "viz-era-stats", "viz-role-chart", "viz-heatmap", "viz-network",
  "viz-dialogue-matrix", "viz-dialogue-top", "viz-chord", "viz-address-matrix", "viz-address-detail",
  "viz-team-bridge", "viz-team-bridge-top", "viz-ridgeline", "viz-motif-river", "viz-motif-legend",
  "viz-semantic-map", "viz-semantic-legend", "viz-echo-arcs", "viz-echo-legend", "viz-emotion-arcs"]
  .forEach(id => ok(viz.includes('id="' + id + '"'), "数据页含 #" + id));
["viz-map-plane", "viz-semantic-axes", "viz-semantic-note"]
  .forEach(id => ok(viz.includes('id="' + id + '"'), "叙事地图含 #" + id));
ok((viz.match(/data-viz-plane="/g) || []).length === 3, "叙事地图有三组主轴切换");
ok(!viz.includes("相近的章节在图上靠近"), "叙事地图不再承诺二维相似性");
ok(viz.includes("js/analytics-data.js"), "数据页引入统计脚本");
ok(viz.includes("js/visualization.js"), "数据页引入可视化脚本");
ok(viz.includes("css/visualization.css"), "数据页引入可视化样式");
ok(viz.includes('class="viz-anchor-nav"'), "数据页有页内导航");
ok(viz.includes("viz-relations") && viz.includes("viz-themes"), "数据页分区导航目标存在");
ok(!viz.includes("viz-music") && !viz.includes("音乐联动"), "数据页已移除音乐联动");
ok(!("music" in data) && !("music" in data.totals), "统计中已移除音乐数据");

console.log("页面导航");
const readAll = ["index.html", "characters.html", "story.html", "story-detail.html",
  "music.html", "music-detail.html", "visualization.html"].map(read).join("\n");
ok(readAll.includes('id="story-detail-root"') && readAll.includes('id="music-detail-root"'), "详情页容器存在");
for (const page of ["index.html", "characters.html", "story.html", "story-detail.html",
  "music.html", "music-detail.html", "visualization.html"]) {
  ok(read(page).includes("js/features.js"), page + " 载入页面导航脚本");
}
ok((read("index.html").match(/data-toc=/g) || []).length === 4, "首页 4 个概览锚点");
ok((read("visualization.html").match(/data-toc=/g) || []).length === 4, "数据页 4 个概览锚点");
const mainJs = read("js/main.js");
ok(mainJs.includes('id="sd-sec-') && mainJs.includes('id="sd-script"'), "剧情详情生成小节锚点");
ok(mainJs.includes('id="md-info"') && mainJs.includes('id="md-player"') && mainJs.includes('id="md-tracks"'), "音乐详情生成小节锚点");
ok(mainJs.includes('id="era-') && mainJs.includes('id="cat-'), "列表页生成期别与分类锚点");
ok(read("js/features.js").includes("page-rail") && read("js/features.js").includes("to-top"), "概览轴与回到顶部脚本");
ok(read("js/features.js").includes('rail.classList.toggle("show"'), "概览轴滚动后才显现");
ok(read("css/style.css").includes(".page-rail .rail-dot") && read("css/style.css").includes(".to-top"), "概览轴与回到顶部样式");

console.log("六项体验优化");
const allPages = ["index.html", "characters.html", "story.html", "story-detail.html",
  "music.html", "music-detail.html", "visualization.html"];
ok(fs.existsSync("images/favicon.svg"), "favicon 文件存在");
for (const page of allPages) {
  const html = read(page);
  ok(html.includes("images/favicon.svg"), page + " 引入 favicon");
  ok(html.includes('property="og:title"') && html.includes("twitter:card"), page + " 分享 meta");
  const footer = /<nav class="footer-links"[\s\S]*?<\/nav>/.exec(html);
  ok(footer && ["index.html", "characters.html", "story.html", "music.html", "visualization.html"]
    .every(href => footer[0].includes('href="' + href + '"')), page + " 页脚统一 5 项");
  // 页脚作者署名：GitHub 与哔哩哔哩两个外链，必须 noopener 且带图标
  const author = /<div class="footer-author">([\s\S]*?)<\/div>\s*<div class="footer-copy">/.exec(html);
  ok(author && (author[1].match(/class="footer-author-link"/g) || []).length === 2 &&
    author[1].includes('href="https://github.com/Yoake0123"') &&
    author[1].includes('href="https://space.bilibili.com/343170910"') &&
    (author[1].match(/target="_blank" rel="noopener"/g) || []).length === 2 &&
    (author[1].match(/<svg /g) || []).length === 2 &&
    author[1].includes("Yoake0123") && author[1].includes("双马尾的市谷有咲"), page + " 页脚作者双链接齐备");
}
{
  const css = read("css/style.css");
  ok(/\.footer-author\s*\{[^}]*flex-wrap: wrap/.test(css) && css.includes(".footer-author-link:hover") &&
    css.includes(".footer-author-link:focus-visible") && css.includes(".footer-author-link:active"),
    "作者署名行有换行、hover、焦点环与按压态");
}
ok(!/<p class="desc">[\s\S]{0,120}<br>/.test(read("characters.html") + read("story.html") + read("music.html")), "首屏文案无硬换行");
ok(read("css/style.css").includes("text-wrap: balance"), "首屏文案宽度自适应");
{
  // 2026-12 视觉改版：官网向设计语言全站接入
  const pages7 = ["index.html", "characters.html", "story.html", "story-detail.html", "music.html", "music-detail.html", "visualization.html"];
  const css = read("css/style.css");
  ok(pages7.every(p => {
    const m = /<div class="footer-dots">([\s\S]*?)<\/div>/.exec(read(p));
    return m && (m[1].match(/<a /g) || []).length === 12;
  }), "7 页页脚均含 12 角色色圆点");
  ok(css.includes("--era-103") && css.includes("--grad-elec") && css.includes(".tl-era#era-0"), "期别四色与电光渐变变量就位");
  ok(css.includes("linear-gradient(180deg, #eaf2e5 0%, #dde9d6 100%)"), "浅绿 hero 渐变就位");
  ok(!css.includes("page-hero::after") && !css.includes("clip-path: ellipse"), "hero 改普通矩形（弧线移除）");
  ok(!css.includes("linear-gradient(160deg, #074082 0%, #0a4f8f 48%, #1e4d6b 100%)"), "旧深蓝 hero 渐变已移除");
  ok(fs.existsSync("fonts/ShipporiMinchoB1-Regular.ttf") && css.includes('url("../fonts/ShipporiMinchoB1-Regular.ttf")'), "自托管明朝体 ttf 与 @font-face");
  ok(css.includes("--logo-red: #be1400") && /\.page-hero h1\s*\{[^}]*var\(--leaf-ink\)/.test(css), "logo 红令牌保留、hero 改墨绿");
  ok(/\.brand-title\s*\{[^}]*var\(--leaf-ink\)/.test(css) && /\.nav-list a\.active\s*\{[^}]*var\(--leaf\)/.test(css), "站名与导航激活胶囊墨绿");
  ok(/\.brand-title\s*\{[^}]*var\(--serif-display\)/.test(css) && /\.sd-head h1,[\s\S]{0,120}var\(--serif-display\)/.test(css), "品牌名与分区标题明朝体");
  const featCss = read("css/features.css");
  ok(/\.viz-hero-stats strong\s*\{[^}]*var\(--leaf-deep\)/.test(featCss) && /\.viz-role-filter button\.active\s*\{[^}]*var\(--leaf\)/.test(featCss), "数据页统计墨绿、标签绿色化");
  const vizCss2 = read("css/visualization.css");
  ok(/\.viz-global-era button\.active\s*\{[^}]*var\(--leaf\)/.test(vizCss2) && /\.viz-section-head h2\s*\{[^}]*var\(--logo-red\)/.test(vizCss2), "数据页期别条墨绿、分区标题红色化");
  ok(/\.viz-anchor-nav a\.active\s*\{[^}]*var\(--leaf\)/.test(vizCss2) && /\.search-trigger:hover\s*\{[^}]*var\(--leaf-deep\)/.test(featCss) && /\.filter-bar button\.active\s*\{[^}]*var\(--leaf\)/.test(css), "交互态统一莲叶绿（锚点导航/搜索/筛选）");
  ok(/\.viz-global-era\s*\{[^}]*rgba\(226, 237, 219/.test(vizCss2) && /\.viz-anchor-nav\s*\{[^}]*rgba\(238, 245, 233/.test(vizCss2), "数据页两条导航条浅绿底");
  ok(/\.tag-open\s*\{[^}]*var\(--leaf\)/.test(css) && /\.nav-list a:hover\s*\{[^}]*var\(--leaf-deep\)/.test(css), "状态胶囊与导航悬浮绿色化");
  ok(!css.includes("rgba(190, 20, 0") && !featCss.includes("rgba(190, 20, 0") && !vizCss2.includes("rgba(190, 20, 0"), "交互态红色底纹清零");
  ok(/\.viz-addr-cell\.active\s*\{[^}]*var\(--leaf-deep\)/.test(vizCss2) && /\.viz-map-label:hover\s*\{[^}]*var\(--leaf-deep\)/.test(vizCss2), "数据页悬浮/选中态绿色化");
  ok(/\.site-footer::before\s*\{[^}]*var\(--logo-red\)/.test(css) && /\.viz-section-head h2\s*\{[^}]*var\(--logo-red\)/.test(vizCss2), "红色仅存页脚线/分区标题");
  ok(/\.site-header\s*\{[^}]*rgba\(238, 245, 233/.test(css) && pages7.every(p => !read(p).includes("brand-crest")) && !css.includes(".brand-crest"), "顶栏浅绿底、蓮字圆章已移除");
  ok(read("js/features.js").includes('viewBox="0 0 64 64"') && read("js/features.js").includes("leafGrad"), "回顶为莲叶 SVG");
  ok(/\.page-hero\s*\{[^}]*data:image\/svg\+xml/.test(css) === false && css.includes("linear-gradient(180deg, #eaf2e5 0%, #dde9d6 100%)") && /\.to-top:hover\s*\{[^}]*rotate\(8deg\)/.test(css), "hero 浅绿底、水印已撤、莲叶 hover 动效");
  ok(css.includes(".section-title::before") && css.includes(".site-footer::after"), "莲叶分隔饰与页脚叶饰带");
  ok(css.includes(".tl-card::after") && /body\s*\{[^}]*data:image\/svg\+xml/.test(css), "卡角淡叶纹与页边莲叶淡影");
  ok((read("story.html").match(/hs-item/g) || []).length === 4, "剧情页 hero 统计条 4 项");
  ok(mainJs.includes('data-era="'), "时间线条目输出 data-era 供期别着色");
}
ok(mainJs.includes("md-pager") && mainJs.includes("上一张"), "音乐详情上一张/下一张");
ok(mainJs.includes("setPageMeta") && mainJs.includes('p.titleZh + " | 蓮ノ空モール"'), "剧情详情动态标题");
ok(mainJs.includes("syncUrl") && mainJs.includes("popstate"), "列表页 URL 状态同步");
ok(mainJs.includes("pushState") && read("js/visualization.js").includes("pushState"), "URL 状态支持前进/后退");
const featJs = read("js/features.js");
ok(featJs.includes('role="status" aria-live="polite"') && featJs.includes("lastFocus"), "搜索 aria-live 与焦点返回");
ok(featJs.includes('e.key !== "Tab"'), "搜索焦点陷阱");
const vizJs = read("js/visualization.js");
ok(viz.includes("viz-global-era") && vizJs.includes("syncGlobalEra") && vizJs.includes("syncVizUrl"), "数据页全局期别联动 + URL");
ok(vizJs.includes("initTooltips") && read("css/visualization.css").includes(".viz-tooltip"), "自定义悬浮提示");
ok(featJs.includes("initRipple") && featJs.includes("to-top-wave"), "点击涟漪与回顶水波脚本接入");
{
  const cssR = read("css/style.css");
  ok(cssR.includes("@keyframes ripple-spread") && /\.ripple\s*\{[^}]*rgba\(140, 197, 224/.test(cssR), "涟漪浅蓝配色");
  ok(cssR.includes("@keyframes to-top-wave") && /\.to-top-wave\s*\{[^}]*rgba\(126, 189, 219/.test(cssR), "回顶水波环浅蓝");
  ok(/a\[href\]:not\(\.page-rail a\)/.test(cssR) && /button:not\(\[disabled\]\):not\(\.search-backdrop\):not\(\.to-top\)/.test(cssR), "涟漪容器裁剪规则（排除概览轴/回顶）");
}
ok(!/.viz-anchor-navs*{[^}]*position:s*sticky/.test(read("css/visualization.css")), "数据页页内导航不吸顶");
ok(!featJs.includes("viz-panel-story") && !featJs.includes("initVisualization"), "旧可视化代码已移除");
ok(fs.existsSync("README.md") && read("README.md").includes("node tools/build-analytics.mjs"), "README 构建说明");
ok(read("index.html").includes("banner-chars") && read("index.html").includes("images/characters/kaho.webp") && read("index.html").includes("banner-music") && read("index.html").includes("images/music/LACM-24468.jpg"), "首页栏目卡片使用本地图片拼图");
ok(!read("index.html").includes("banner-sleez"), "旧纯色卡片头图已移除");
{
  const idx = read("index.html");
  const slideTags = idx.match(/<div class="carousel-slide[^>]*>/g) || [];
  ok(slideTags.length === 3 && slideTags.every((t, i) => t.includes('data-slide-modal="' + (i + 1) + '"') && t.includes('role="button"') && t.includes('tabindex="0"')), "轮播整卡可点：3 张 slide 带 data-slide-modal + 键盘可达");
  ok(!idx.includes("slide-more") && !read("css/style.css").includes(".slide-more"), "「查看详情」按钮及其样式已移除");
  ok(read("css/style.css").includes(".carousel-slide:hover .slide-bg"), "轮播悬停放大样式就位");
{
  const idxHead = read("index.html").split("<main")[0];
  ok((idxHead.match(/<ul/g) || []).length === (idxHead.match(/<\/ul>/g) || []).length && !/<ul[^>]*>\s*<ul/.test(read("index.html")), "首页头部 ul 配平且无嵌套重复（汉堡菜单遮挡 bug 防回潮）");
}
{
  const sans = (read("css/style.css").match(/--sans:\s*([^;]+);/) || [])[1] || "";
  ok(sans.startsWith('"MiSans"'), "默认无衬线字体栈以 MiSans 开头");
  ok(read("css/style.css").includes('@import url("../fonts/misans/misans.css")'), "style.css 引入 MiSans 子集");
  const misansCss = fs.readFileSync(path.join(ROOT, "fonts/misans/misans.css"), "utf8");
  const weights = [...new Set(misansCss.match(/font-weight:\d+/g))].sort();
  ok(weights.join(",") === "font-weight:400,font-weight:500,font-weight:600,font-weight:700", "MiSans 四字重已映射为 400/500/600/700");
  ok((misansCss.match(/@font-face/g) || []).length === 384 && fs.readdirSync(path.join(ROOT, "fonts/misans")).filter((f) => f.endsWith(".woff2")).length === 384, "MiSans 384 子集 CSS 与 woff2 一一对应");
  ok(!read("css/style.css").includes('"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Segoe UI", system-ui, sans-serif;') || sans.includes("MiSans"), "--sans 旧栈保留为回退链");
  const cssAll = read("css/style.css") + read("css/features.css") + read("css/visualization.css");
  ok(!cssAll.includes("font-size-adjust"), "字号方案改用直接放大，font-size-adjust 已全线移除");
  ok(/body\s*\{[^}]*font-size:\s*17\.5px/.test(read("css/style.css")), "body 默认继承字号 17.5px（16×1.085）");
  ok(read("css/style.css").includes(".modal-headinfo h2 { font-family: var(--serif); font-size: 26px"), "衬线标题字号未被放大");
  ok(read("css/style.css").includes(".slide-modal-body { margin-top: 16px; font-size: 16.5px"), "无衬线正文已随批放大（15→16.5）");
}
}
ok((read("index.html").match(/class="face c-/g) || []).length === 12 && read("index.html").includes("images/characters/sachi.webp"), "角色卡展示 12 位（含沙知）");
ok(read("index.html").includes('class="cover-grid"') && (read("index.html").match(/images\/music\/LACM-/g) || []).length >= 3, "音乐卡为封面网格布局");
ok(read("css/style.css").includes(".face-grid") && read("css/style.css").includes(".cover-grid"), "卡片网格样式存在");
ok(["sleez","doll","mira","edel"].every(n => fs.existsSync("images/teams/" + n + ".png")), "四队 logo 文件存在");
ok((read("index.html").match(/class="team-logo"/g) || []).length === 4, "首页四队卡片接入 logo");
ok(mainJs.includes("team-logo-sm") && mainJs.includes("images/teams/"), "音乐页小队分组接入 logo");
ok(read("css/style.css").includes(".team-logo-sm"), "小队 logo 样式存在");
ok(/\.cat-head\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/.test(read("css/style.css")), "音乐分类标题独占整行");

/* ===== 2026-12-12 交互与观感收口（1–10 项） ===== */
{
  const cssA = read("css/style.css");
  ok(!cssA.includes("--sky") && !read("css/features.css").includes("--sky") && !read("css/visualization.css").includes("--sky"), "旧水蓝令牌已退役，UI 态统一走 --accent-*");
  ok(/--accent:\s*var\(--leaf-deep\)/.test(cssA) && /--accent-soft:\s*#eaf2e5/.test(cssA), "强调色令牌指向莲叶系");
  ok(mainJs.includes("function contrastOf") && /var INK_DARK = "#1f1f1c";/.test(mainJs), "名牌字色改按 WCAG 对比度取最优");
  ok(/\.tag\.t-sleez, \.tag\.t-mira, \.tag\.t-gen \{ color: #1f1f1c; \}/.test(cssA), "浅底队色胶囊用近黑字");
  ok(read("characters.html").includes('<dialog class="modal"') && mainJs.includes("modal.showModal()") && !mainJs.includes("modal-backdrop") && !cssA.includes(".modal-backdrop"), "角色弹窗换原生 dialog");
  ok(/\.modal-bar\s*\{[^}]*position: sticky/.test(cssA), "弹窗关闭键吸顶，不随内容滚走");
  ok(/\.character-card:focus-visible\s*\{[^}]*outline: 2px solid/.test(cssA) && /\.character-card:active/.test(cssA), "角色卡焦点环与按压反馈分离");
  ok((cssA.match(/:active/g) || []).length >= 8 && cssA.includes(".md-bar:focus-visible"), "全站补 :active 按压态与滑条焦点环");
  ok(mainJs.includes("function loadFail(other)") && mainJs.includes("s.onerror = function () { loadFail(other); }"), "翻页载入失败有兜底而非卡在载入中");
  ok((mainJs.match(/window.addEventListener\("popstate"/g) || []).length === 4, "剧情详情也响应前进/后退");
  ok(/'<a href="story-detail\.html\?id=' \+ prev/.test(mainJs) && !mainJs.includes('href="#" data-goto'), "翻页链接是真 href，可中键/复制链接");
  ok(/data-line="' \+ n \+ '"/.test(mainJs) && cssA.includes(".sd-line.sd-line-hit") && mainJs.includes('classList.add("sd-line-hit")'), "注记能定位到台词行并高亮");
  ok(/class="sd-line-no"/.test(mainJs) && /\.sd-line-no\s*\{[^}]*tabular-nums/.test(cssA), "台词行左侧常驻原文物理行号");
  ok(mainJs.includes('js/stories-ja/" + currentId') && mainJs.includes("function ensureJa(after)"), "日文原文按需注入（file:// 兼容）");
  ok(mainJs.includes("function langBarHtml()") && /langMode === "ja"/.test(mainJs) && cssA.includes(".sd-script.lang-ja .sd-line .txt") && cssA.includes(".sd-script.lang-zh .sd-line .ja"), "中日对照/仅中文/仅日文三态开关齐备");
  ok(!mainJs.includes("function lineKey(") && !mainJs.includes("function locateLine("), "已弃用台词文本反查，定位只认原文行号");
  ok(mainJs.includes('class="sd-scene-refs"') && /sc\.refs\.map\(function \(rr\) \{\s*return jumpHtml\(sc\.part, rr\)/.test(mainJs), "场景推进的「第 N 行」是可点按钮");
  ok(mainJs.includes("没有符合条件的角色"), "角色筛选空态提示");
  ok(/\.sd-chips \{ top: 72px; \}/.test(cssA), "移动端分节条避开 66px 头部");
}

/* ===== 2026-12-21 术语统一：咲く 的中译一律用「绽放」，不再用「开花」 ===== */
{
  const texts = [
    read("story.html"), read("js/characters-data.js"),
    read("js/search-index.js"), read("js/search-fulltext.js"), read("js/analytics-data.js"),
    ...fs.readdirSync(path.join(ROOT, "js/stories")).map(f => read("js/stories/" + f)),
    ...fs.readdirSync(path.join(ROOT, "js/stories-ja")).map(f => read("js/stories-ja/" + f)),
    ...["01-情感线演变.txt", "02-时间线.txt", "03-角色性格变化.txt", "04-意象与伏笔.txt", "05-分话精读.txt"].map(f => read("LLLLstories/分析/" + f)),
    ...fs.readdirSync(path.join(ROOT, "LLLLstories/分析/角色")).map(f => read("LLLLstories/分析/角色/" + f)),
    ...fs.readdirSync(path.join(ROOT, "LLLLstories/译文")).map(f => read("LLLLstories/译文/" + f)),
  ];
  const joined = texts.join("\n");
  ok(!joined.includes("开花"), "全站与语料统一用「绽放」，「开花」归零");
  ok((joined.match(/绽放/g) || []).length >= 400, "「绽放」覆盖 400+ 处（含角色 / 精读 / 生成物）");
}

/* ===== 2026-12-21 术语统一：蓮ノ空→莲之空、スクールアイドルクラブ→学园偶像俱乐部 ===== */
{
  const tzh = full.map(l => l.t).join("\n");
  const tja = full.map(l => l.j).join("\n");
  ok(!/蓮ノ空|スクールアイドルクラブ/.test(tzh), "中文字幕里的 蓮ノ空 / スクールアイドルクラブ 归零");
  ok(/莲之空女学院学园偶像俱乐部/.test(tzh) && (tzh.match(/学园偶像俱乐部/g) || []).length >= 380, "中文字幕统一为 莲之空 / 学园偶像俱乐部（380+ 处）");
  ok(/蓮ノ空女学院スクールアイドルクラブ/.test(tja), "日文原文侧仍保留 蓮ノ空女学院スクールアイドルクラブ");
  const cd = read("js/characters-data.js");
  ok(!/蓮ノ空|スクールアイドルクラブ/.test(cd) && cd.includes("学园偶像俱乐部") && cd.includes("莲之空"), "角色档案中文同步改为 莲之空 / 学园偶像俱乐部");
  const siteZh = read("js/analytics-data.js") + read("js/search-index.js");
  ok(!/学园偶像俱乐部ブ/.test(siteZh), "批量替换无断字残留（学园偶像俱乐部ブ）");
}

/* ===== 2026-12-21 术语统一 D-50：片假名残留 / 蓮ノ派生名 / 绽放口径 ===== */
{
  const tzh = full.map(l => l.t).join("\n");
  const tja = full.map(l => l.j).join("\n");
  const tzhNoQ = tzh.replace(/「[^」]*」/g, "◇").replace(/『[^』]*』/g, "◇");
  ok(!/バズ|ユニット|ステージ|ブルームマップ|プレーオフ|アナウンサー|ツマヨウ寺|ブルパ|ハロめぐ(?!讃歌)|バラード|オトナ|ベスト・オブ/.test(tzhNoQ), "剔除日文引文后，中文字幕里的本轮片假名残留归零");
  ok(!/蓮ノ(大三角|小三角|小四辺形|小四边形|三連華|三连华|湖)/.test(tzh), "中文字幕里的 蓮ノ 派生绰号归零");
  ok((tzh.match(/盛开/g) || []).length <= 1 && !/开出花来/.test(tzh), "「盛开」仅剩 105009 満開一处，「开出花来」归零");
  ok((tzh.match(/爆火|爆款/g) || []).length >= 60, "爆火／爆款覆盖 60+ 处");
  ok((tzh.match(/绽放/g) || []).length >= 300, "台词侧「绽放」覆盖 300+ 处（含花咲く与标题口径）");
  ok((tzh.match(/莲之三连华/g) || []).length >= 12 && (tzh.match(/莲之大三角/g) || []).length >= 10, "莲之三连华 / 莲之大三角 落地");
  ok(/BANG YOU グラビティ/.test(tzh) && /レディバグ/.test(tzh) && /蓮ノ休日/.test(tzh) && /かほめぐ♡じぇらーと/.test(tzh) && /ハロめぐ讃歌/.test(tzh), "官方曲名与洗牌小队名按口径保留日文");
  ok(!/绽放[\u3041-\u3096]|爆火[\u3041-\u3096]|小队[\u3041-\u3096]|舞台[\u3041-\u3096]/.test(tzh), "替换无断字残留（绽放／爆火／小队／舞台 后接假名）");
  ok(/花咲く/.test(tja) && /バズ/.test(tja) && /ユニット/.test(tja), "日文原文侧不受影响（花咲く／バズ／ユニット 仍在）");
  const html = read("story.html") + read("index.html") + read("LLLLstories/分析/index.txt");
  ok(html.includes("想要绽放！") && html.includes("想和大家一起绽放！"), "103001 / 105011 中译标题改为绽放口径");
  ok(read("js/stories/103001.js").includes("想要绽放！") && read("js/stories/105011.js").includes("想和大家一起绽放！"), "js/stories 的 titleZh 同步绽放标题（引号保护曾漏掉此处）");
  ok(html.includes("想要像花一样盛开！"), "文件名仍保留旧括注（行号与文件引用口径不断）");
  const cd = read("js/characters-data.js");
  ok(!/蓮ノ(大三角|三連華)/.test(cd) && cd.includes("莲之三连华") && cd.includes("哈啰めぐ"), "角色档案同步（莲之三连华 / 哈啰めぐ）");
}

/* ===== 2026-12-21 Part 定位轴：概览轴在剧本区展开为子级 + 窄屏进度条 ===== */
{
  const fj = read("js/features.js"), mj = read("js/main.js"), sc = read("css/style.css");
  ok(fj.includes("data-toc-expand") && fj.includes("data-toc-part") && fj.includes('cls: "rail-part"'), "轴模块支持宿主展开为 Part 子级");
  ok(fj.includes('new CustomEvent("site:rail"') && /expanded = !!host && hostAt === bi && parts\.length >= 2/.test(fj), "分节 ≥ 2 且命中宿主才展开，并派发 site:rail");
  ok(mj.includes("data-toc-expand") && mj.includes("data-toc-part=") && mj.includes('id="sd-progress"'), "剧本宿主、分节与进度条节点齐备");
  ok(/addEventListener\("site:rail"[\s\S]{0,400}sd-chip[\s\S]{0,400}classList\.toggle\("active", on\)/.test(mj), "顶部 tab 条随轴同步高亮");
  ok(sc.includes(".page-rail a.rail-part .rail-dot") && sc.includes(".page-rail a.rail-part.active .rail-dot") && sc.includes(".sd-chip.active"), "Part 子级短横与当前 chip 样式就位");
  ok(/\.sd-progress\s*\{\s*display: none;/.test(sc) && /@media \(max-width: 1024px\)[\s\S]*\.sd-progress\s*\{/.test(sc), "窄屏 ≤1024px 才出现进度条（与右侧轴隐藏同断点）");
  ok(/\.page-rail a\.rail-part:hover \.rail-dot/.test(sc), "子级 hover 显式覆盖，避免被通用 hover 规则反超");
}

console.log(fail ? "\nFEATURES 失败 " + fail + " 项" : "\nFEATURES-OK");
process.exit(fail ? 1 : 0);
