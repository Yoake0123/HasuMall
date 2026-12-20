// 无头校验：story-detail 渲染（node tools/test-story-detail.mjs）
// 用最小 DOM stub 跑 js/main.js 的 initStoryDetail，对样例话做标签配平与结构检查。
import fs from "fs";
import path from "path";
import vm from "vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");

function makeEl(id) {
  const listeners = {};
  const el = {
    id, _html: "", hidden: false, children: [], _q: {},
    set innerHTML(v) { this._html = v; },
    get innerHTML() { return this._html; },
    textContent: "",
    addEventListener(t, fn) { (listeners[t] = listeners[t] || []).push(fn); },
    fire(t, ev) { (listeners[t] || []).forEach(fn => fn(ev)); },
    querySelector(sel) { return this._q[sel] || (this._q[sel] = makeEl(id + " " + sel)); },
    scrollIntoView() {},
    setAttribute() {}, getAttribute() { return null; },
    appendChild(c) { this.children.push(c); if (c.tagName === "SCRIPT") c._attach && c._attach(); },
  };
  return el;
}

function runDetail(id, throwHistory) {
  const root = makeEl("story-detail-root");
  const byId = { "story-detail-root": root };
  const docListeners = {};
  const createdScripts = [];
  const document = {
    readyState: "loading",
    addEventListener(t, fn) { (docListeners[t] = docListeners[t] || []).push(fn); },
    getElementById(x) { return byId[x] || (byId[x] = makeEl(x)); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) {
      const el = makeEl("new"); el.tagName = tag.toUpperCase();
      if (tag === "script") {
        let src = "";
        Object.defineProperty(el, "src", {
          set(v) { src = v; }, get() { return src; },
        });
        el._attach = () => {
          const code = read(src);
          vm.runInContext(code, ctx);
          el.onload && el.onload();
        };
        createdScripts.push(el);
      }
      return el;
    },
    body: makeEl("body"),
    documentElement: makeEl("html"),
    head: makeEl("head"),
  };
  const location = { search: "?id=" + id, href: "story-detail.html?id=" + id };
  const window = {
    location, scrollTo() {}, addEventListener: document.addEventListener, dispatchEvent() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  };
  // throwHistory 模拟 Chrome/Edge 在 file:// 下对 pushState 抛 SecurityError
  const history = throwHistory
    ? { pushState() { throw new Error("SecurityError: origin null"); }, replaceState() {} }
    : { pushState() {}, replaceState() {} };
  const ctx = vm.createContext({
    window, document, location, console, history,
    Event: class { constructor(t) { this.type = t; } },
    setTimeout: fn => { try { fn(); } catch (e) {} return 0; },
  });
  ctx.global = ctx; ctx.self = window;
  vm.runInContext(read("js/main.js"), ctx);
  (docListeners["DOMContentLoaded"] || []).forEach(fn => fn());
  return { html: root._html, root, byId, scripts: createdScripts };
}

/* 标签配平检查 */
const VOID = new Set(["meta", "link", "br", "img", "hr", "input"]);
function tagBalance(html) {
  const stack = [];
  const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)[^>]*?>/g;
  let m;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    if (VOID.has(tag) || m[0].endsWith("/>")) continue;
    if (m[0][1] === "/") {
      if (stack.pop() !== tag) return "mismatch at " + tag + " pos " + m.index;
    } else stack.push(tag);
  }
  return stack.length ? "unclosed: " + stack.join(",") : "ok";
}

let fail = 0;
const ALL = fs.readdirSync(path.join(ROOT, "js/stories")).filter(f => f.endsWith(".js")).map(f => f.slice(0, -3));
const VERBOSE = process.argv.includes("--verbose");
for (const id of ALL) {
  const { html, byId } = runDetail(id);
  // 模拟点击「展开全文剧本」：openScript 会按需注入 js/stories-ja/<id>.js 并重排正文
  byId["sd-script-body"].hidden = true;
  byId["sd-toggle"].fire("click", { target: byId["sd-toggle"], preventDefault() {} });
  const bodyHtml = byId["sd-script-body"]._html || "";
  const checks = [
    ["非空", html.length > 1000],
    ["标题区", html.includes("sd-head") && html.includes("sd-meta")],
    ["精读区", id === "200002" ? true : html.includes("分话精读")],
    ["剧本区", html.includes("sd-script-body") && html.includes("sd-toggle")],
    ["翻页", html.includes("sd-pager")],
    // 注记按钮的属性必须正确闭合，且行号锚点写作 data-part / data-line 两个属性
    ["注记属性闭合", /data-part="\d+"( data-line="\d+")? title="/.test(html) && !/data-part="\d+ data-line/.test(html)],
    // 场景推进：每个分节胶囊都必须能定位（sc.part 与 parts[].label 逐字一致，否则退化成不可点的 span）
    ["分节可定位", (() => {
      const scenes = (html.match(/<li class="sd-scene"/g) || []).length;
      const jumpable = (html.match(/class="sd-scene-part" data-part="/g) || []).length;
      return scenes === jumpable;
    })()],
    // 展开后：原文物理行号 + 日文原文都到位（js/stories-ja/ 同步注入）
    ["台词行带行号", /class="sd-line[^"]*" data-line="\d+">/.test(bodyHtml)],
    ["行号可见", /class="sd-line-no">\d+</.test(bodyHtml)],
    ["日文原文可见", /class="ja" lang="ja">/.test(bodyHtml)],
    ["行号非旧口径", !/data-line="\d+-\d+"/.test(bodyHtml)],
    ["语言开关", html.includes('id="sd-lang"') && (html.match(/data-lang="/g) || []).length === 3],
    // Part 定位轴：宿主声明可展开，每个分节都带 data-toc-part，窄屏进度条节点存在
    ["Part 轴标注", html.includes("data-toc-expand") && html.includes('id="sd-progress"') &&
      (bodyHtml.match(/data-toc-part="/g) || []).length === (bodyHtml.match(/<section class="sd-part"/g) || []).length &&
      (bodyHtml.match(/data-toc-part="/g) || []).length > 0],
    ["场景行号可点", !html.includes('class="sd-scene-refs"') || /class="sd-scene-refs"><button type="button" class="sd-ref sd-ref-btn" data-part="\d+" data-line="\d+"/.test(html)],
    ["配平", tagBalance(html) === "ok"],
    // 12 名主要角色的名牌必须带内联代表色（未着色形态 = spk-xx">名字<）
    ["主角无漏色", !new RegExp('spk spk-\\w+">(日野下花帆|花帆|乙宗梢|梢|百生吟子|吟子|村野さやか|さやか|夕霧綴理|綴理|徒町小鈴|小鈴|大沢瑠璃乃|瑠璃乃|藤島慈|慈|安養寺姫芽|姫芽|セラス|桂城泉|泉|大賀美沙知|沙知)</span>').test(html)],
    // 出现角色名牌（非独白）时，至少有一枚带内联代表色；纯独白篇目不适用
    ["已着色行数>0", (() => {
      const chips = (html.match(/class="spk /g) || []).length - (html.match(/line-monologue/g) || []).length;
      const colored = (html.match(/style="background:#[0-9a-f]{6};color:/g) || []).length;
      return chips <= 0 || colored > 0;
    })()],
  ];
  const bad = checks.filter(c => !c[1]);
  if (bad.length) { fail++; console.log(id, "FAIL:", bad.map(b => b[0] + (b[0] === "配平" ? " " + tagBalance(html) : "")).join(" | ")); }
  else if (VERBOSE) console.log(id, "ok", "(", (html.length / 1024).toFixed(1), "KB )");
}
console.log("渲染全部", ALL.length, "篇：", fail ? "有失败" : "全部通过");

/* 无 id 参数时给出提示页 */
const htmlNoId = runDetail("").html;
if (!htmlNoId.includes("未指定话号")) { fail++; console.log("no-id FAIL: 未显示提示"); }
else console.log("no-id ok");

/* file:// 模拟：pushState 抛 SecurityError 时，翻页仍应加载下一话 */
{
  const r = runDetail("103001", true);
  const pager = r.root._q[".sd-pager"];
  const anchor = { getAttribute: k => (k === "data-goto" ? "103002" : null) };
  let threw = null;
  try {
    pager.fire("click", { target: { closest: () => anchor }, preventDefault() {} });
  } catch (e) { threw = e; }
  const loaded = r.scripts.some(s => s.src.endsWith("103002.js"));
  if (threw || !loaded) {
    fail++;
    console.log("pager-file:// FAIL", { threw: threw && threw.message, loaded });
  } else console.log("pager ok：pushState 抛异常时仍载入 103002");
}

console.log(fail ? "失败 " + fail + " 项" : "story-detail 渲染校验通过");
process.exit(fail ? 1 : 0);
