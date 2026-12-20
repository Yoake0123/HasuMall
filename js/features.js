/* ============================================================
   蓮ノ空モール · 全站搜索 + 页面导航
   依赖：js/search-index.js；数据页另需 js/analytics-data.js
   ============================================================ */
(function () {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function num(n) {
    return String(n == null ? 0 : n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function norm(s) {
    var t = String(s == null ? "" : s);
    if (t.normalize) t = t.normalize("NFKC");
    return t.toLowerCase();
  }
  function tokensOf(q) {
    return norm(q).split(/\s+/).filter(Boolean);
  }
  /* ---------- 日文假名折叠：全角→半角（NFKC）、片假名→平假名、清音化、长音与标点剥离 ----------
     让「ワタシ / わたし / 私」这类写法差异都能命中同一条原文；比较两侧都走同一折叠。 */
  var FOLD_MAP = (function () {
    var pairs = [
      ["がぎぐげご", "かきくけこ"], ["ざじずぜぞ", "さしすせそ"],
      ["だぢづでど", "たちつてと"], ["ばびぶべぼ", "はひふへほ"],
      ["ぱぴぷぺぽ", "はひふへほ"], ["ヴ", "う"],
      ["ぁぃぅぇぉっゃゅょゎ", "あいうえおつやゆよわ"],
    ];
    var m = {};
    pairs.forEach(function (pr) {
      if (pr[0].length !== pr[1].length) throw new Error("FOLD_MAP 映射表长短不齐");
      for (var i = 0; i < pr[0].length; i++) m[pr[0].charAt(i)] = pr[1].charAt(i);
    });
    // 片假名 → 平假名（U+30A1–U+30F6 与 U+3041–U+3096 相差 0x60）
    for (var c = 0x30a1; c <= 0x30f6; c++) {
      var kata = String.fromCharCode(c);
      m[kata] = m[kata] || String.fromCharCode(c - 0x60);
    }
    return m;
  })();
  var FOLD_DROP = /[\sー〜～‐‑‒―–—・··：:；;，,。.、！!？?「」『』【】（）()《》〈〉“”"'‘’…＊*~_\-]/;
  var NFoldCache = {};
  // 逐字归一化：NFKC 会把「…」展成「...」，整串处理会让高亮下标错位，所以一个字一个字折
  function foldChar(ch) {
    var v = NFoldCache[ch];
    if (v !== undefined) return v;
    var t = ch;
    if (t.normalize) t = t.normalize("NFKC");
    t = t.toLowerCase();
    var out = "";
    for (var i = 0; i < t.length; i++) {
      var c = t.charAt(i);
      if (FOLD_DROP.test(c)) continue;
      var k = FOLD_MAP[c] || c;
      out += FOLD_MAP[k] || k;
    }
    NFoldCache[ch] = out;
    return out;
  }
  function foldParts(s) {
    var raw = String(s == null ? "" : s);
    var out = "", st = [], en = [];
    for (var i = 0; i < raw.length; i++) {
      var seg = foldChar(raw.charAt(i));
      if (!seg) continue;
      out += seg;
      for (var k = 0; k < seg.length; k++) { st.push(i); en.push(i + 1); }
    }
    return { s: out, st: st, en: en };
  }
  function fold(s) { return foldParts(s).s; }
  // 折叠命中后按源码区间回切原文，保证 <mark> 落在真实字符上
  function highlightFold(raw, foldedTokens) {
    var fp = foldParts(raw);
    var spans = [];
    foldedTokens.forEach(function (tk) {
      if (!tk) return;
      var at = fp.s.indexOf(tk);
      if (at < 0) return;
      var a = fp.st[at], b = fp.en[Math.min(at + tk.length - 1, fp.en.length - 1)];
      if (b > a) spans.push([a, b]);
    });
    if (!spans.length) return esc(raw);
    spans.sort(function (x, y) { return x[0] - y[0]; });
    var out = "", last = 0;
    spans.forEach(function (sp) {
      if (sp[0] < last) return;
      out += esc(raw.slice(last, sp[0])) + "<mark>" + esc(raw.slice(sp[0], sp[1])) + "</mark>";
      last = sp[1];
    });
    return out + esc(raw.slice(last));
  }
  function escapeReg(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function highlight(text, tokens) {
    var raw = String(text == null ? "" : text);
    if (!tokens.length) return esc(raw);
    var sorted = tokens.slice().sort(function (a, b) { return b.length - a.length; });
    var re = new RegExp("(" + sorted.map(escapeReg).join("|") + ")", "gi");
    var parts = raw.split(re);
    var out = "";
    for (var i = 0; i < parts.length; i++) {
      out += i % 2 ? "<mark>" + esc(parts[i]) + "</mark>" : esc(parts[i]);
    }
    return out;
  }
  function snippet(text, tokens, radius) {
    var raw = String(text == null ? "" : text);
    var lower = raw.toLowerCase();
    var at = -1, len = 0;
    for (var i = 0; i < tokens.length; i++) {
      var hit = lower.indexOf(tokens[i]);
      if (hit >= 0 && (at < 0 || hit < at)) { at = hit; len = tokens[i].length; }
    }
    if (at < 0) return raw.slice(0, radius * 2);
    var start = Math.max(0, at - radius);
    var end = Math.min(raw.length, at + len + radius);
    return (start > 0 ? "…" : "") + raw.slice(start, end) + (end < raw.length ? "…" : "");
  }

  var TYPE = {
    character: { label: "角色", cls: "character" },
    story: { label: "剧情", cls: "story" },
    music: { label: "发行", cls: "music" },
    track: { label: "曲目", cls: "track" },
    page: { label: "页面", cls: "page" },
    line: { label: "全文", cls: "line" }
  };
  var GROUP_ORDER = ["character", "story", "music", "track", "page", "line"];
  var GROUP_LABEL = { character: "角色", story: "剧情", music: "音乐发行", track: "曲目", page: "页面", line: "剧情全文" };

  /* ============================ 搜索 ============================ */
  function initSearch() {
    if (window.__siteSearchReady) return;
    window.__siteSearchReady = true;

    var overlay = null, input = null, results = null, meta = null;
    var fullBtn = null, fullStatus = null;
    var fullState = "idle";
    var active = [], activeIndex = -1;
    var timer = null;
    var lastFocus = null;

    function ensure() {
      if (overlay) return;
      overlay = document.createElement("div");
      overlay.className = "search-overlay";
      overlay.hidden = true;
      overlay.innerHTML =
        '<button class="search-backdrop" type="button" data-search-close aria-label="关闭搜索"></button>' +
        '<div class="search-panel" role="dialog" aria-modal="true" aria-labelledby="search-title">' +
          '<div class="search-head">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>' +
            '<input class="search-input" id="search-title" type="search" autocomplete="off" spellcheck="false" placeholder="搜索角色、剧情、音乐、页面…">' +
            '<button class="search-esc" type="button" data-search-close>Esc</button>' +
          "</div>" +
          '<div class="search-meta" id="search-meta" role="status" aria-live="polite"></div>' +
          '<div class="search-results" id="search-results" role="listbox" aria-label="搜索结果"></div>' +
          '<div class="search-fullbar">' +
            '<button type="button" id="search-full">搜索剧情全文</button>' +
            '<span id="search-full-status" role="status" aria-live="polite"></span>' +
          "</div>" +
          '<div class="search-foot"><span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>' +
            '<span>轻量索引 <span id="search-count"></span> 条</span></div>' +
        "</div>";
      document.body.appendChild(overlay);

      input = overlay.querySelector(".search-input");
      results = overlay.querySelector(".search-results");
      meta = overlay.querySelector(".search-meta");
      fullBtn = overlay.querySelector("#search-full");
      fullStatus = overlay.querySelector("#search-full-status");
      overlay.querySelector("#search-count").textContent = num((window.SEARCH_INDEX || []).length);

      overlay.addEventListener("keydown", function (e) {
        if (e.key !== "Tab") return;
        var panel = overlay.querySelector(".search-panel");
        var list = panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
        if (!list.length) return;
        var first = list[0], last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });

      input.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(render, 110);
      });
      input.addEventListener("keydown", onInputKey);
      results.addEventListener("click", function (e) {
        var quick = e.target.closest("[data-search-quick]");
        if (quick) {
          input.value = quick.getAttribute("data-search-quick");
          render();
          input.focus();
          return;
        }
        if (e.target.closest(".search-result")) close();
      });
      fullBtn.addEventListener("click", function () {
        if (fullState === "loading" || window.SEARCH_LINES) return;
        loadFull(function () {
          updateFullUI();
          render();
        });
      });
      updateFullUI();
    }

    function open() {
      ensure();
      if (overlay.hidden) lastFocus = document.activeElement;
      overlay.hidden = false;
      document.body.style.overflow = "hidden";
      input.value = "";
      render();
      updateFullUI();
      setTimeout(function () { input.focus(); }, 20);
    }
    function close() {
      if (!overlay || overlay.hidden) return;
      overlay.hidden = true;
      document.body.style.overflow = "";
      active = [];
      activeIndex = -1;
      if (lastFocus && lastFocus.focus) {
        try { lastFocus.focus(); } catch (err) { /* ignore */ }
      }
      lastFocus = null;
    }

    function loadFull(done) {
      if (window.SEARCH_LINES) { fullState = "ready"; done(true); return; }
      if (fullState === "loading") return;
      fullState = "loading";
      updateFullUI();
      var s = document.createElement("script");
      s.src = "js/search-fulltext.js";
      s.onload = function () {
        if (window.SEARCH_LINES) { fullState = "ready"; done(true); }
        else { fullState = "error"; done(false); }
        updateFullUI();
      };
      s.onerror = function () {
        fullState = "error";
        updateFullUI();
        done(false);
      };
      document.body.appendChild(s);
    }

    function updateFullUI() {
      if (!fullBtn) return;
      if (window.SEARCH_LINES) {
        fullBtn.disabled = true;
        fullBtn.textContent = "全文已载入";
        fullStatus.textContent = "可检索 " + num(window.SEARCH_LINES.length) + " 行剧情台词（中译 + 日文原文，按原文行号定位）。";
      } else if (fullState === "loading") {
        fullBtn.disabled = true;
        fullBtn.textContent = "正在载入…";
        fullStatus.textContent = "首次深搜约加载 8 MB 中日台词索引，请稍候。";
      } else if (fullState === "error") {
        fullBtn.disabled = false;
        fullBtn.textContent = "重试全文搜索";
        fullStatus.textContent = "全文索引载入失败，请确认 js/search-fulltext.js 存在。";
      } else {
        fullBtn.disabled = false;
        fullBtn.textContent = "搜索剧情全文";
        fullStatus.textContent = "轻量索引不含全部台词；首次深搜约加载 8 MB。";
      }
    }

    function scoreRecord(r, tokens) {
      var title = norm(r.title), sub = norm(r.sub), body = norm(r.body || "");
      var score = 0;
      for (var i = 0; i < tokens.length; i++) {
        var t = tokens[i];
        var it = title.indexOf(t), is = sub.indexOf(t), ib = body.indexOf(t);
        if (it < 0 && is < 0 && ib < 0) return -1;
        if (title === t) score += 1000;
        else if (it === 0) score += 700;
        else if (it > 0) score += 450;
        if (is >= 0) score += 150;
        if (ib >= 0) score += 60;
      }
      return score + Math.max(0, 60 - title.length);
    }

    function searchMeta(tokens) {
      var rows = [];
      var src = window.SEARCH_INDEX || [];
      for (var i = 0; i < src.length; i++) {
        var score = scoreRecord(src[i], tokens);
        if (score >= 0) rows.push({ r: src[i], score: score });
      }
      rows.sort(function (a, b) { return b.score - a.score || a.r.title.length - b.r.title.length; });
      return rows;
    }

    // 折叠后的台词文本只在首次深搜时算一次（5.4 万行 × 中日两侧），之后每次键入直接复用
    var lineFold = null;
    function prepareLines() {
      var L = window.SEARCH_LINES;
      if (!L || !L.length) return;
      if (lineFold && lineFold.src === L) return;
      var a = new Array(L.length), b = new Array(L.length);
      for (var i = 0; i < L.length; i++) { a[i] = fold(L[i].t); b[i] = fold(L[i].j || ""); }
      lineFold = { src: L, t: a, j: b };
    }

    function searchFull(tokens) {
      var lines = window.SEARCH_LINES || [];
      if (!lines.length) return [];
      prepareLines();
      if (!lineFold) return [];
      var ft = tokens.map(fold).filter(Boolean);
      if (!ft.length) return [];
      var rows = [];
      var titles = {};
      (window.SEARCH_INDEX || []).forEach(function (r) {
        if (r.type === "story") titles[r.id] = r.title;
      });
      for (var i = 0; i < lines.length; i++) {
        var zh = lineFold.t[i], ja = lineFold.j[i];
        var score = 0, ok = true, hitZh = false, hitJa = false;
        for (var j = 0; j < ft.length; j++) {
          var a = zh.indexOf(ft[j]), b = ja.indexOf(ft[j]);
          if (a < 0 && b < 0) { ok = false; break; }
          if (a >= 0) hitZh = true;
          if (b >= 0) hitJa = true;
          score += (a === 0 ? 30 : a > 0 ? 12 : 0) + (b === 0 ? 30 : b > 0 ? 12 : 0);
        }
        if (!ok) continue;
        var line = lines[i];
        var onlyJa = hitJa && !hitZh;
        rows.push({
          r: {
            type: "line",
            folded: ft,
            title: titles[line.s] || line.s,
            sub: (line.sp ? line.sp + " · " : "") + "第 " + (line.p + 1) + " 节 · 第 " + line.n + " 行 · " +
              (onlyJa ? "日文原文" : hitJa ? "中译＋原文" : "中译"),
            body: onlyJa ? line.j : line.t,
            url: "story-detail.html?id=" + line.s + "&part=" + line.p + "&line=" + line.n
          },
          score: score
        });
      }
      rows.sort(function (a, b) { return b.score - a.score; });
      return rows;
    }

    function resultHTML(r, tokens) {
      var metaType = TYPE[r.type] || TYPE.page;
      return '<a class="search-result" href="' + esc(r.url) + '" role="option">' +
        '<span class="search-type search-type-' + metaType.cls + '">' + metaType.label + "</span>" +
        '<span class="search-result-main">' +
          '<span class="search-result-title">' + highlight(r.title, tokens) + "</span>" +
          '<span class="search-result-sub">' + highlight(r.sub, tokens) + "</span>" +
          '<span class="search-result-body">' +
            (r.folded ? highlightFold(r.body, r.folded) : highlight(snippet(r.body, tokens, 42), tokens)) +
          "</span>" +
        "</span></a>";
    }

    function render() {
      if (!results) return;
      var q = input.value.trim();
      var tokens = tokensOf(q);
      active = [];
      activeIndex = -1;

      if (!tokens.length) {
        meta.textContent = "输入关键词开始搜索；支持中文译词、日文原文台词、罗马字与品番。";
        results.innerHTML =
          '<div class="search-empty"><div class="big">⌕</div>搜索角色、剧情、音乐或页面</div>' +
          '<div class="search-quick">' +
            ["花帆", "毕业", "Link to the FUTURE", "105012", "みらくらぱーく！", "沙知"]
              .map(function (w) { return '<button type="button" data-search-quick="' + esc(w) + '">' + esc(w) + "</button>"; }).join("") +
          "</div>";
        return;
      }

      var rows = searchMeta(tokens);
      var groups = {};
      rows.forEach(function (row) {
        (groups[row.r.type] = groups[row.r.type] || []).push(row);
      });

      if (window.SEARCH_LINES) {
        var fullRows = searchFull(tokens);
        if (fullRows.length) groups.line = fullRows.slice(0, 30);
      }

      var total = 0;
      GROUP_ORDER.forEach(function (type) {
        if (groups[type]) total += Math.min(groups[type].length, type === "line" ? 30 : 8);
      });

      if (!total) {
        meta.textContent = "未找到「" + q + "」相关结果";
        results.innerHTML = '<div class="search-empty"><div class="big">？</div>没有匹配结果，试试更短的关键词。' +
          (window.SEARCH_LINES ? "" : "<br>也可以点击下方按钮搜索剧情全文。") + "</div>";
        return;
      }

      meta.textContent = "显示 " + total + " 条结果" + (window.SEARCH_LINES ? "（含剧情全文）" : "");
      var html = "";
      GROUP_ORDER.forEach(function (type) {
        var list = groups[type];
        if (!list || !list.length) return;
        var limit = type === "line" ? 30 : 8;
        var shown = Math.min(list.length, limit);
        html += '<div class="search-group"><div class="search-group-title">' +
          GROUP_LABEL[type] + " · " + (shown < list.length ? "显示 " + shown + " / " + list.length : list.length) + "</div>";
        for (var i = 0; i < shown; i++) {
          html += resultHTML(list[i].r, tokens);
        }
        html += "</div>";
      });
      results.innerHTML = html;

      var nodes = results.querySelectorAll(".search-result");
      for (var i = 0; i < nodes.length; i++) {
        active.push(nodes[i]);
        nodes[i].addEventListener("mouseenter", function () { setActive(active.indexOf(this)); });
      }
    }

    function setActive(n) {
      if (!active.length) return;
      if (activeIndex >= 0 && active[activeIndex]) active[activeIndex].classList.remove("active");
      activeIndex = (n + active.length) % active.length;
      active[activeIndex].classList.add("active");
      active[activeIndex].setAttribute("aria-selected", "true");
      active[activeIndex].scrollIntoView({ block: "nearest" });
    }

    function onInputKey(e) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(activeIndex + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(activeIndex - 1); }
      else if (e.key === "Enter" && activeIndex >= 0 && active[activeIndex]) {
        e.preventDefault();
        active[activeIndex].click();
      }
    }

    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-search-open]")) { e.preventDefault(); open(); }
      else if (e.target.closest("[data-search-close]")) { e.preventDefault(); close(); }
    });
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k") {
        e.preventDefault();
        open();
      } else if (e.key === "Escape") {
        close();
      }
    });
  }

  /* ---------- 回到顶部 + 右侧页面概览 ---------- */
  function initPageNav() {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

    var topBtn = document.createElement("button");
    topBtn.type = "button";
    topBtn.className = "to-top";
    topBtn.setAttribute("aria-label", "回到顶部");
    topBtn.title = "回到顶部";
    topBtn.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true">' +
      '<defs><linearGradient id="leafGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#4a9a6c"/><stop offset="1" stop-color="#2f7a52"/>' +
      '</linearGradient></defs>' +
      '<g transform="rotate(-25 32 32)">' +
      '<path fill="url(#leafGrad)" stroke="none" d="M32 32 L59.6 27.1 A28 28 0 1 0 59.6 36.9 Z"/>' +
      '<g stroke="rgba(255,255,255,0.40)" stroke-width="1.3" stroke-linecap="round" fill="none">' +
      '<path d="M37.4 36.5 L50.4 47.4"/><path d="M33.2 38.9 L36.2 55.6"/>' +
      '<path d="M28.5 38.1 L20 52.8"/><path d="M25.4 34.4 L9.4 40.2"/>' +
      '<path d="M25.4 29.6 L9.4 23.8"/><path d="M28.5 25.9 L20 11.2"/>' +
      '<path d="M33.2 25.1 L36.2 8.4"/><path d="M37.4 27.5 L50.4 16.6"/>' +
      '</g>' +
      '</g>' +
      '<g stroke="#ffffff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none">' +
      '<path d="M32 41 V25"/><path d="M24.5 32.5 L32 25 L39.5 32.5"/>' +
      '</g>' +
      '</svg>';
    document.body.appendChild(topBtn);
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion && reduceMotion.matches ? "auto" : "smooth" });
    });

    var rail = document.createElement("nav");
    rail.className = "page-rail";
    rail.setAttribute("aria-label", "页面概览");
    document.body.appendChild(rail);

    var targets = [];
    var links = [];
    var ticking = false;
    var expanded = false;
    var sig = "";
    var activeEl = null;

    function labelOf(el) {
      var label = el.getAttribute("data-toc-part") || el.getAttribute("data-toc");
      if (!label) {
        var h = el.querySelector("h2, h3");
        label = h ? h.textContent : "";
      }
      return label.replace(/\s+/g, " ").trim();
    }

    function visible(el) { return el.getClientRects().length > 0; }

    function blockNodes() {
      var out = [];
      var nodes = document.querySelectorAll("[data-toc]");
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (el.hasAttribute("data-toc-part") || !visible(el) || !labelOf(el)) continue;
        if (!el.id) el.id = "page-toc-" + i;
        out.push(el);
      }
      return out;
    }

    function partNodes(host) {
      var out = [];
      if (!host) return out;
      var kids = host.querySelectorAll("[data-toc-part]");
      for (var i = 0; i < kids.length; i++) if (visible(kids[i])) out.push(kids[i]);
      return out;
    }

    function pickIndex(els) {
      var active = 0;
      for (var i = 0; i < els.length; i++) {
        if (els[i].getBoundingClientRect().top <= 140) active = i;
      }
      return active;
    }

    function render(list) {
      rail.innerHTML = "";
      links = [];
      targets = [];
      for (var i = 0; i < list.length; i++) {
        var a = document.createElement("a");
        a.href = "#" + list[i].el.id;
        a.setAttribute("aria-label", list[i].label);
        if (list[i].cls) a.className = list[i].cls;
        a.innerHTML = '<span class="rail-label">' + esc(list[i].label) + '</span><i class="rail-dot" aria-hidden="true"></i>';
        rail.appendChild(a);
        targets.push(list[i].el);
        links.push(a);
      }
      rail.classList.toggle("on", list.length >= 3);
    }

    function setActive() {
      ticking = false;
      var blocks = blockNodes();
      if (!blocks.length) { rail.classList.remove("on"); return; }
      var host = null, hostAt = -1;
      for (var h = 0; h < blocks.length; h++) {
        if (blocks[h].hasAttribute("data-toc-expand")) { host = blocks[h]; hostAt = h; break; }
      }
      var parts = partNodes(host);
      var bi = pickIndex(blocks);
      expanded = !!host && hostAt === bi && parts.length >= 2;

      var list = [];
      if (expanded) {
        for (var k = 0; k < hostAt; k++) list.push({ el: blocks[k], label: labelOf(blocks[k]) });
        for (var p = 0; p < parts.length; p++) list.push({ el: parts[p], label: labelOf(parts[p]), cls: "rail-part" });
        for (var m = hostAt + 1; m < blocks.length; m++) list.push({ el: blocks[m], label: labelOf(blocks[m]) });
      } else {
        for (var n = 0; n < blocks.length; n++) list.push({ el: blocks[n], label: labelOf(blocks[n]) });
      }
      var nextSig = expanded ? "e" + parts.length + "/" + blocks.length : "b" + blocks.length;
      if (nextSig !== sig) { sig = nextSig; render(list); }
      if (!links.length) return;

      var idx = expanded ? hostAt + pickIndex(parts) : bi;
      if (idx >= links.length) idx = links.length - 1;
      for (var i = 0; i < links.length; i++) {
        var on = i === idx;
        links[i].classList.toggle("active", on);
        if (on) links[i].setAttribute("aria-current", "true");
        else links[i].removeAttribute("aria-current");
      }
      var el = targets[idx];
      if (el !== activeEl) {
        activeEl = el;
        window.dispatchEvent(new CustomEvent("site:rail", {
          detail: { id: el.id, label: labelOf(el), part: el.getAttribute("data-toc-part") || null }
        }));
      }
    }

    function requestSpy() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(setActive);
    }

    function onScroll() {
      topBtn.classList.toggle("show", window.scrollY > 480);
      rail.classList.toggle("show", window.scrollY > 200);
      requestSpy();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", requestSpy);
    window.addEventListener("site:toc", function () { sig = ""; activeEl = null; requestSpy(); });
    window.addEventListener("hashchange", requestSpy);
    requestSpy();
    onScroll();
  }

  /* ---------- 点击涟漪 + 回顶水波 ---------- */
  function initRipple() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

    function spawnRipple(host, x, y) {
      var d = Math.max(host.offsetWidth, host.offsetHeight) * 2.2;
      var span = document.createElement("span");
      span.className = "ripple";
      span.style.width = d + "px";
      span.style.height = d + "px";
      span.style.left = (x - d / 2) + "px";
      span.style.top = (y - d / 2) + "px";
      span.addEventListener("animationend", function () { span.remove(); });
      host.appendChild(span);
    }

    function spawnWave(btn) {
      for (var i = 0; i < 3; i++) {
        var ring = document.createElement("span");
        ring.className = "to-top-wave";
        ring.style.animationDelay = i * 130 + "ms";
        ring.addEventListener("animationend", function (e) { e.target.remove(); });
        btn.appendChild(ring);
      }
    }

    document.addEventListener("click", function (e) {
      if (reduce && reduce.matches) return;
      if (!e.target.closest) return;
      var top = e.target.closest(".to-top");
      if (top) { spawnWave(top); return; }
      var host = e.target.closest("a[href], button:not([disabled])");
      if (!host || host.closest(".page-rail") || host.classList.contains("search-backdrop")) return;
      var rect = host.getBoundingClientRect();
      var x = e.detail === 0 ? rect.width / 2 : e.clientX - rect.left;
      var y = e.detail === 0 ? rect.height / 2 : e.clientY - rect.top;
      spawnRipple(host, x, y);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initSearch();
    initPageNav();
    initRipple();
  });
})();
