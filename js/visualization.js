/* ============================================================
   蓮ノ空モール · 数据可视化
   依赖：js/analytics-data.js（由 tools/build-analytics.mjs 生成）
   ============================================================ */
(function () {
  "use strict";

  var ERA_COLOR = { "103期": "#5aa8cc", "104期": "#e7609e", "105期": "#d9ad4e", "特别篇": "#9d8de2" };
  var TEAM_COLOR = {
    "スリーズブーケ": "#68be8d",
    "DOLLCHESTRA": "#5383c3",
    "みらくらぱーく！": "#e7609e",
    "Edel Note": "#9d8de2",
    "原三队兼任": "#b08968",
    "俱乐部": "#d9ad4e",
    "其他": "#8fa3ad"
  };
  var TEAM_SHORT = {
    "スリーズブーケ": "スリーズ",
    "DOLLCHESTRA": "DOLCHESTRA",
    "みらくらぱーく！": "みらくら",
    "Edel Note": "Edel Note",
    "原三队兼任": "兼任",
    "俱乐部": "俱乐部",
    "其他": "其他"
  };
  var SHORT = {
    kaho: "花帆", sayaka: "さやか", kozue: "梢", tsuzuri: "綴理",
    rurino: "瑠璃乃", megumi: "慈", ginko: "吟子", kosuzu: "小鈴",
    hime: "姫芽", seras: "セラス", izumi: "泉", sachi: "沙知"
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function num(n) {
    return String(n == null ? 0 : n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function rgb(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex || "")) return [143, 184, 216];
    return [parseInt(hex.substr(1, 2), 16), parseInt(hex.substr(3, 2), 16), parseInt(hex.substr(5, 2), 16)];
  }
  function rgba(hex, a) {
    var c = rgb(hex);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }
  function shortName(c) {
    if (SHORT[c.id]) return SHORT[c.id];
    return String(c.name || c.id).split(/\s+/)[0];
  }
  function shortTitle(s) {
    var t = String(s.titleZh || s.titleJa || s.id).replace(/^第\d+話『?/, "").replace(/』$/, "");
    return t.length > 14 ? t.slice(0, 13) + "…" : t;
  }
  function maxOf(arr, fn) {
    var max = 0;
    for (var i = 0; i < arr.length; i++) {
      var v = fn(arr[i]);
      if (v > max) max = v;
    }
    return max;
  }
  function curveSegments(points) {
    var d = "";
    for (var i = 1; i < points.length; i++) {
      var p0 = points[i - 1], p1 = points[i];
      var mx = (p0.x + p1.x) / 2;
      d += " C " + mx.toFixed(1) + " " + p0.y.toFixed(1) +
        " " + mx.toFixed(1) + " " + p1.y.toFixed(1) +
        " " + p1.x.toFixed(1) + " " + p1.y.toFixed(1);
    }
    return d;
  }
  function smoothPath(points) {
    if (!points.length) return "";
    return "M " + points[0].x.toFixed(1) + " " + points[0].y.toFixed(1) + curveSegments(points);
  }
  function hull(points) {
    if (points.length < 3) return points.slice();
    var pts = points.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var cross = function (o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); };
    var lower = [];
    for (var i = 0; i < pts.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) lower.pop();
      lower.push(pts[i]);
    }
    var upper = [];
    for (var j = pts.length - 1; j >= 0; j--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[j]) <= 0) upper.pop();
      upper.push(pts[j]);
    }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  var data, characters, charById, stories, storyById;
  var turnIndex = {};
  var coIndex = {};
  var roleEra = "all";
  var dialogueEra = "all";
  var chordEra = "all";
  var teamEra = "all";
  var addressKey = null;

  function validEra(value, allowSpecial) {
    if (value === "all" || value === "103期" || value === "104期" || value === "105期") return value;
    if (allowSpecial && value === "特别篇") return value;
    return "all";
  }
  function setFilterActive(containerId, attr, value) {
    var box = document.getElementById(containerId);
    if (!box) return;
    var buttons = box.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle("active", buttons[i].getAttribute(attr) === value);
    }
  }
  function syncGlobalEra() {
    var values = [roleEra, dialogueEra, chordEra, teamEra];
    var same = true;
    for (var i = 1; i < values.length; i++) {
      if (values[i] !== values[0]) { same = false; break; }
    }
    var active = same ? values[0] : null;
    var bar = document.querySelector(".viz-global-era");
    if (!bar) return;
    var buttons = bar.querySelectorAll("button[data-global-era]");
    for (var k = 0; k < buttons.length; k++) {
      buttons[k].classList.toggle("active", active !== null && buttons[k].getAttribute("data-global-era") === active);
    }
  }
  function syncVizUrl(push) {
    if (!window.history || !history.pushState) return;
    var params = new URLSearchParams(location.search);
    var map = { role: roleEra, dialogue: dialogueEra, chord: chordEra, team: teamEra };
    Object.keys(map).forEach(function (key) {
      if (map[key] === "all") params.delete(key);
      else params.set(key, map[key]);
    });
    var qs = params.toString();
    var url = location.pathname + (qs ? "?" + qs : "") + (location.hash || "");
    if (push && url === location.pathname + location.search + location.hash) return;
    try { (push ? history.pushState : history.replaceState).call(history, null, "", url); } catch (err) { /* file:// */ }
  }
  function renderLinkedCharts() {
    renderRoleShare();
    renderDialogueMatrix();
    renderChord();
    renderTeamBridge();
  }
  function applyVizUrl() {
    if (!data) return;
    var q = new URLSearchParams(location.search);
    roleEra = validEra(q.get("role"), true);
    dialogueEra = validEra(q.get("dialogue"), false);
    chordEra = validEra(q.get("chord"), false);
    teamEra = validEra(q.get("team"), false);
    setFilterActive("viz-role-filter", "data-viz-era", roleEra);
    setFilterActive("viz-dialogue-filter", "data-viz-dialogue-era", dialogueEra);
    setFilterActive("viz-chord-filter", "data-viz-chord-era", chordEra);
    setFilterActive("viz-team-filter", "data-viz-team-era", teamEra);
    renderLinkedCharts();
    syncGlobalEra();
  }

  function init() {
    data = window.ANALYTICS;
    if (!data) {
      var main = document.querySelector("main");
      if (main) main.innerHTML = '<div class="viz-card viz-empty">统计数据尚未载入，请确认 js/analytics-data.js 存在。</div>';
      return;
    }
    characters = data.characters.slice();
    stories = data.stories.slice();
    charById = {};
    storyById = {};
    characters.forEach(function (c) { charById[c.id] = c; });
    stories.forEach(function (s) { storyById[s.id] = s; });
    (data.turns || []).forEach(function (t) { turnIndex[t.a + "|" + t.b] = t.count; });
    (data.cooccurrence || []).forEach(function (p) {
      coIndex[p.a + "|" + p.b] = p.count;
      coIndex[p.b + "|" + p.a] = p.count;
    });

    var q = new URLSearchParams(location.search);
    roleEra = validEra(q.get("role"), true);
    dialogueEra = validEra(q.get("dialogue"), false);
    chordEra = validEra(q.get("chord"), false);
    teamEra = validEra(q.get("team"), false);

    renderTotals();
    initAnchorNav();
    renderChapterChart();
    renderEraStats();
    renderRoleShare();
    renderHeatmap();
    renderNetwork();
    renderDialogueMatrix();
    renderChord();
    renderAddressMatrix();
    renderRidgeline();
    renderMotifRiver();
    renderSemanticMap();
    renderEchoArcs();
    renderEmotionArcs();
    renderTeamBridge();

    setFilterActive("viz-role-filter", "data-viz-era", roleEra);
    setFilterActive("viz-dialogue-filter", "data-viz-dialogue-era", dialogueEra);
    setFilterActive("viz-chord-filter", "data-viz-chord-era", chordEra);
    setFilterActive("viz-team-filter", "data-viz-team-era", teamEra);
    syncGlobalEra();
    var globalBar = document.querySelector(".viz-global-era");
    if (globalBar) {
      globalBar.addEventListener("click", function (e) {
        var btn = e.target.closest("button[data-global-era]");
        if (!btn) return;
        var value = btn.getAttribute("data-global-era");
        roleEra = dialogueEra = chordEra = teamEra = value;
        setFilterActive("viz-role-filter", "data-viz-era", roleEra);
        setFilterActive("viz-dialogue-filter", "data-viz-dialogue-era", dialogueEra);
        setFilterActive("viz-chord-filter", "data-viz-chord-era", chordEra);
        setFilterActive("viz-team-filter", "data-viz-team-era", teamEra);
        renderLinkedCharts();
        syncGlobalEra();
        syncVizUrl(true);
      });
    }
    window.addEventListener("popstate", applyVizUrl);
    initTooltips();
  }

  function renderTotals() {
    document.querySelectorAll("[data-viz-total-stories]").forEach(function (el) { el.textContent = num(data.totals.stories); });
    document.querySelectorAll("[data-viz-total-lines]").forEach(function (el) { el.textContent = num(data.totals.lines); });
    document.querySelectorAll("[data-viz-total-characters]").forEach(function (el) { el.textContent = num(data.totals.characters); });
    document.querySelectorAll("[data-viz-total-words]").forEach(function (el) {
      el.textContent = Math.round(data.totals.words / 10000) + "万+";
    });
  }

  function eraGroups() {
    var out = [], map = {};
    stories.forEach(function (s) {
      if (!map[s.era]) { map[s.era] = { era: s.era, list: [] }; out.push(map[s.era]); }
      map[s.era].list.push(s);
    });
    return out;
  }

  function initAnchorNav() {
    var links = Array.prototype.slice.call(document.querySelectorAll("[data-viz-anchor]"));
    var sections = links.map(function (a) { return document.getElementById(a.getAttribute("data-viz-anchor")); });
    if (!links.length) return;
    function update() {
      var y = window.scrollY + 150;
      var current = sections[0];
      sections.forEach(function (s) { if (s && s.offsetTop <= y) current = s; });
      links.forEach(function (a) {
        a.classList.toggle("active", !!current && a.getAttribute("data-viz-anchor") === current.id);
      });
    }
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  /* 章节体量 */
  function renderChapterChart() {
    var box = document.getElementById("viz-chapter-chart");
    if (!box) return;
    var W = 920, H = 330, L = 46, R = 14, T = 18, B = 48;
    var iw = W - L - R, ih = H - T - B;
    var n = stories.length;
    var max = maxOf(stories, function (s) { return s.lineCount; });
    max = Math.ceil(max / 300) * 300;
    var step = iw / n;
    var barW = Math.max(5, step * 0.64);
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="46 章剧情台词行数趋势图">';
    for (var g = 0; g <= 4; g++) {
      var gy = T + ih - ih * g / 4;
      svg += '<line class="viz-grid-line" x1="' + L + '" y1="' + gy + '" x2="' + (W - R) + '" y2="' + gy + '"></line>';
      svg += '<text class="viz-axis-text" x="' + (L - 8) + '" y="' + (gy + 3) + '" text-anchor="end">' + num(Math.round(max * g / 4)) + "</text>";
    }
    svg += '<line class="viz-axis-line" x1="' + L + '" y1="' + (T + ih) + '" x2="' + (W - R) + '" y2="' + (T + ih) + '"></line>';

    stories.forEach(function (s, i) {
      var h = s.lineCount / max * ih;
      var x = L + i * step + (step - barW) / 2;
      var y = T + ih - h;
      var color = ERA_COLOR[s.era] || "#8fb8d8";
      var title = s.titleZh + " · " + num(s.lineCount) + " 句";
      svg += '<a href="story-detail.html?id=' + encodeURIComponent(s.id) + '" aria-label="' + esc(title) + '">' +
        '<rect class="viz-bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) +
        '" height="' + h.toFixed(1) + '" rx="2" fill="' + color + '" tabindex="0"><title>' +
        esc(title + " · " + s.date) + "</title></rect></a>";
    });

    var groups = eraGroups();
    var cursor = 0;
    groups.forEach(function (grp) {
      var start = L + cursor * step;
      var width = grp.list.length * step;
      svg += '<text class="viz-era-label" x="' + (start + width / 2).toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle">' +
        esc(grp.era) + "</text>";
      svg += '<line class="viz-axis-line" x1="' + start.toFixed(1) + '" y1="' + (T + ih) + '" x2="' + start.toFixed(1) + '" y2="' + (T + ih + 5) + '"></line>';
      cursor += grp.list.length;
    });
    svg += "</svg>";
    box.innerHTML = svg;

    var legend = document.getElementById("viz-chapter-legend");
    if (legend) {
      legend.innerHTML = groups.map(function (grp) {
        return "<span><i style=\"background:" + (ERA_COLOR[grp.era] || "#8fb8d8") + "\"></i>" + esc(grp.era) + "</span>";
      }).join("") + '<span>柱高 = 台词行数</span>';
    }
  }

  /* 期别概览 */
  function renderEraStats() {
    var box = document.getElementById("viz-era-stats");
    if (!box) return;
    var groups = eraGroups();
    box.innerHTML = groups.map(function (grp) {
      var lines = grp.list.reduce(function (n, s) { return n + s.lineCount; }, 0);
      var sections = grp.list.reduce(function (n, s) { return n + (s.sections || 0); }, 0);
      return '<div class="viz-stat" style="border-top:3px solid ' + (ERA_COLOR[grp.era] || "#8fb8d8") + '">' +
        "<strong>" + num(lines) + "</strong><span>" + esc(grp.era) + " · " + grp.list.length + " 章 · " + num(sections) + " 节台词量</span></div>";
    }).join("");
  }

  /* 角色台词份额 */
  function renderRoleShare() {
    var box = document.getElementById("viz-role-chart");
    if (!box) return;
    var rows = characters.map(function (c) {
      var value = roleEra === "all" ? c.totalLines : (c.eras[roleEra] || 0);
      return { c: c, value: value };
    }).sort(function (a, b) { return b.value - a.value; });
    var max = rows.length ? rows[0].value : 1;
    box.innerHTML = rows.map(function (row) {
      var pct = max ? row.value / max * 100 : 0;
      return '<div class="viz-role-row" title="' + esc(row.c.name + " · " + num(row.value) + " 句") + '">' +
        '<span class="viz-role-name"><i style="background:' + esc(row.c.color) + '"></i>' + esc(shortName(row.c)) + "</span>" +
        '<span class="viz-role-track"><span class="viz-role-fill" style="width:' + pct.toFixed(1) + "%;background:" + esc(row.c.color) + '"></span></span>' +
        '<span class="viz-role-val">' + num(row.value) + "</span></div>";
    }).join("");
  }
  var roleFilter = document.getElementById("viz-role-filter");
  if (roleFilter) {
    roleFilter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-viz-era]");
      if (!btn) return;
      roleEra = btn.getAttribute("data-viz-era");
      var buttons = roleFilter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("active", buttons[i] === btn);
      renderRoleShare();
      syncGlobalEra();
      syncVizUrl(true);
    });
  }

  /* 角色 × 章节热力图 */
  function renderHeatmap() {
    var box = document.getElementById("viz-heatmap");
    if (!box) return;
    var groups = eraGroups();
    var html = '<table class="viz-heatmap"><thead><tr><th rowspan="2"></th>';
    groups.forEach(function (grp) {
      html += '<th class="viz-era-head" colspan="' + grp.list.length + '">' + esc(grp.era) + "</th>";
    });
    html += "</tr><tr>";
    stories.forEach(function (s, i) {
      html += '<th title="' + esc(s.id + " · " + s.titleZh) + '">' + (i + 1) + "</th>";
    });
    html += "</tr></thead><tbody>";

    characters.forEach(function (c) {
      var vals = stories.map(function (s) { return c.chapters[s.id] || 0; });
      var max = Math.max.apply(null, vals) || 1;
      html += '<tr><th><i style="background:' + esc(c.color) + '"></i>' + esc(shortName(c)) + "</th>";
      stories.forEach(function (s) {
        var v = c.chapters[s.id] || 0;
        var a = v ? 0.12 + 0.8 * (v / max) : 0;
        var style = v ? ' style="background:' + rgba(c.color, a.toFixed(2)) + '"' : "";
        html += '<td><a class="viz-heat-cell' + (v ? " has" : "") + (s.era === "特别篇" ? " special" : "") +
          '" href="story-detail.html?id=' + encodeURIComponent(s.id) + '"' + style +
          ' title="' + esc(shortName(c) + " · " + s.titleZh + " · " + v + " 句") + '"></a></td>';
      });
      html += "</tr>";
    });
    html += "</tbody></table>";
    box.innerHTML = html;
  }

  /* 共现网络 */
  function renderNetwork() {
    var box = document.getElementById("viz-network");
    if (!box) return;
    var W = 680, H = 560, cx = W / 2, cy = H / 2, radius = 208;
    var nodes = [];
    var byId = {};
    var maxLines = maxOf(characters, function (c) { return c.totalLines; });
    characters.forEach(function (c, i) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / characters.length;
      var node = {
        c: c,
        x: cx + Math.cos(a) * radius,
        y: cy + Math.sin(a) * radius,
        a: a,
        r: 15 + Math.sqrt(c.totalLines / maxLines) * 17
      };
      nodes.push(node);
      byId[c.id] = node;
    });

    var edges = (data.cooccurrence || []).slice(0, 30);
    var maxEdge = edges.length ? edges[0].count : 1;
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="12 位角色同场共现关系图">';
    edges.forEach(function (edge) {
      var a = byId[edge.a], b = byId[edge.b];
      if (!a || !b) return;
      var p = edge.count / maxEdge;
      svg += '<line class="viz-edge" x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) +
        '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) +
        '" stroke-width="' + (1 + p * 4).toFixed(2) + '" stroke-opacity="' + (0.16 + p * 0.55).toFixed(2) + '">' +
        "<title>" + esc(shortName(a.c) + " × " + shortName(b.c) + " · " + edge.count + " 个同场 Part") + "</title></line>";
    });

    nodes.forEach(function (node) {
      var c = node.c;
      var cos = Math.cos(node.a), sin = Math.sin(node.a);
      var lx = node.x + cos * (node.r + 9);
      var ly = node.y + sin * (node.r + 9) + 4;
      var anchor = cos > 0.25 ? "start" : (cos < -0.25 ? "end" : "middle");
      svg += '<a class="viz-node" href="characters.html?open=' + encodeURIComponent(c.id) + '" aria-label="' + esc(c.name) + '">' +
        '<circle cx="' + node.x.toFixed(1) + '" cy="' + node.y.toFixed(1) + '" r="' + node.r.toFixed(1) +
        '" fill="' + esc(c.color) + '" fill-opacity=".9" stroke="rgba(255,255,255,.8)" stroke-width="1.5">' +
        "<title>" + esc(c.name + " · " + num(c.totalLines) + " 句") + "</title></circle>" +
        '<text class="viz-node-label" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + anchor + '">' +
        esc(shortName(c)) + "</text></a>";
    });
    svg += "</svg>";
    box.innerHTML = svg;
  }

  /* 对话流向矩阵 */
  function renderDialogueMatrix() {
    var box = document.getElementById("viz-dialogue-matrix");
    if (!box) return;
    var counts = {};
    data.turns.forEach(function (t) {
      var v = dialogueEra === "all" ? t.count : (t.eras[dialogueEra] || 0);
      if (v) counts[t.a + "|" + t.b] = v;
    });
    var max = 0;
    Object.keys(counts).forEach(function (k) { if (counts[k] > max) max = counts[k]; });
    max = max || 1;

    var html = '<table class="viz-matrix viz-dialogue-matrix"><thead><tr><th></th>';
    characters.forEach(function (c) {
      html += '<th title="' + esc(c.name) + '"><i style="background:' + esc(c.color) + '"></i>' + esc(shortName(c)) + "</th>";
    });
    html += "</tr></thead><tbody>";
    characters.forEach(function (a) {
      html += '<tr><th title="' + esc(a.name) + '"><i style="background:' + esc(a.color) + '"></i>' + esc(shortName(a)) + "</th>";
      characters.forEach(function (b) {
        if (a.id === b.id) { html += '<td class="diag"></td>'; return; }
        var v = counts[a.id + "|" + b.id] || 0;
        var alpha = v ? 0.08 + 0.72 * (v / max) : 0;
        html += '<td><span class="viz-matrix-cell' + (v ? " has" : "") + '" style="background:' +
          rgba("#5aa8cc", alpha.toFixed(2)) + '" title="' + esc(shortName(a) + " → " + shortName(b) + " · " + v + " 次接话") + '">' +
          (v ? v : "") + "</span></td>";
      });
      html += "</tr>";
    });
    html += "</tbody></table>";
    box.innerHTML = html;

    var out = {}, inn = {};
    Object.keys(counts).forEach(function (k) {
      var pair = k.split("|");
      out[pair[0]] = (out[pair[0]] || 0) + counts[k];
      inn[pair[1]] = (inn[pair[1]] || 0) + counts[k];
    });
    function ranking(map, label) {
      var rows = Object.keys(map).map(function (id) {
        return { c: charById[id], value: map[id] };
      }).sort(function (a, b) { return b.value - a.value; }).slice(0, 6);
      var maxV = rows.length ? rows[0].value : 1;
      return '<div class="viz-top-block"><h4>' + label + "</h4>" + rows.map(function (r) {
        return '<div class="viz-top-row"><span><i style="background:' + esc(r.c.color) + '"></i>' + esc(shortName(r.c)) + "</span>" +
          '<span class="viz-top-track"><span style="width:' + (r.value / maxV * 100).toFixed(1) + "%;background:" + esc(r.c.color) + '"></span></span>' +
          "<b>" + num(r.value) + "</b></div>";
      }).join("") + "</div>";
    }
    var top = document.getElementById("viz-dialogue-top");
    if (top) top.innerHTML = ranking(out, "主动接话最多") + ranking(inn, "最常被接话");
  }
  var dialogueFilter = document.getElementById("viz-dialogue-filter");
  if (dialogueFilter) {
    dialogueFilter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-viz-dialogue-era]");
      if (!btn) return;
      dialogueEra = btn.getAttribute("data-viz-dialogue-era");
      var buttons = dialogueFilter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("active", buttons[i] === btn);
      renderDialogueMatrix();
      syncGlobalEra();
      syncVizUrl(true);
    });
  }

  /* 关系演化弦图 */
  function renderChord() {
    var box = document.getElementById("viz-chord");
    if (!box) return;
    var W = 680, H = 560, cx = W / 2, cy = H / 2, radius = 208;
    var nodes = [];
    var byId = {};
    characters.forEach(function (c, i) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / characters.length;
      var node = { c: c, x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius, a: a };
      nodes.push(node);
      byId[c.id] = node;
    });

    var edges = data.cooccurrence.map(function (p) {
      return { a: p.a, b: p.b, count: chordEra === "all" ? p.count : (p.eras[chordEra] || 0) };
    }).filter(function (e) { return e.count > 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 36);
    var maxEdge = edges.length ? edges[0].count : 1;
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="角色关系演化弦图">';
    edges.forEach(function (edge) {
      var a = byId[edge.a], b = byId[edge.b];
      if (!a || !b) return;
      var p = edge.count / maxEdge;
      var c1x = a.x + (cx - a.x) * 0.55, c1y = a.y + (cy - a.y) * 0.55;
      var c2x = b.x + (cx - b.x) * 0.55, c2y = b.y + (cy - b.y) * 0.55;
      svg += '<path class="viz-chord-edge" d="M ' + a.x.toFixed(1) + " " + a.y.toFixed(1) +
        " C " + c1x.toFixed(1) + " " + c1y.toFixed(1) + " " + c2x.toFixed(1) + " " + c2y.toFixed(1) +
        " " + b.x.toFixed(1) + " " + b.y.toFixed(1) +
        '" stroke-width="' + (1 + p * 5).toFixed(2) + '" stroke-opacity="' + (0.12 + p * 0.5).toFixed(2) + '">' +
        "<title>" + esc(shortName(a.c) + " × " + shortName(b.c) + " · " + edge.count + " 个同场 Part") + "</title></path>";
    });

    nodes.forEach(function (node) {
      var c = node.c;
      var cos = Math.cos(node.a), sin = Math.sin(node.a);
      var lx = node.x + cos * 28;
      var ly = node.y + sin * 28 + 4;
      var anchor = cos > 0.25 ? "start" : (cos < -0.25 ? "end" : "middle");
      svg += '<a class="viz-node" href="characters.html?open=' + encodeURIComponent(c.id) + '" aria-label="' + esc(c.name) + '">' +
        '<circle cx="' + node.x.toFixed(1) + '" cy="' + node.y.toFixed(1) + '" r="15" fill="' + esc(c.color) +
        '" stroke="rgba(255,255,255,.8)" stroke-width="1.5"><title>' + esc(c.name) + "</title></circle>" +
        '<text class="viz-node-label" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + anchor + '">' +
        esc(shortName(c)) + "</text></a>";
    });
    svg += "</svg>";
    box.innerHTML = svg;
  }
  var chordFilter = document.getElementById("viz-chord-filter");
  if (chordFilter) {
    chordFilter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-viz-chord-era]");
      if (!btn) return;
      chordEra = btn.getAttribute("data-viz-chord-era");
      var buttons = chordFilter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("active", buttons[i] === btn);
      renderChord();
      syncGlobalEra();
      syncVizUrl(true);
    });
  }

  /* 称呼变化矩阵 */
  function renderAddressMatrix() {
    var box = document.getElementById("viz-address-matrix");
    if (!box) return;
    var lookup = {};
    data.addresses.forEach(function (a) { lookup[a.a + "|" + a.b] = a; });
    addressKey = addressKey || (data.addresses[0] ? data.addresses[0].a + "|" + data.addresses[0].b : null);

    var max = data.addresses.length ? data.addresses[0].count : 1;
    var html = '<table class="viz-matrix viz-address-matrix"><thead><tr><th></th>';
    characters.forEach(function (c) {
      html += '<th title="' + esc(c.name) + '"><i style="background:' + esc(c.color) + '"></i>' + esc(shortName(c)) + "</th>";
    });
    html += "</tr></thead><tbody>";
    characters.forEach(function (a) {
      html += '<tr><th title="' + esc(a.name) + '"><i style="background:' + esc(a.color) + '"></i>' + esc(shortName(a)) + "</th>";
      characters.forEach(function (b) {
        if (a.id === b.id) { html += '<td class="diag"></td>'; return; }
        var rec = lookup[a.id + "|" + b.id];
        if (!rec) {
          var mt = turnIndex[a.id + "|" + b.id] || 0;
          var mc = coIndex[a.id + "|" + b.id] || 0;
          html += '<td><button type="button" class="viz-addr-cell empty' +
            (addressKey === a.id + "|" + b.id ? " active" : "") + '" data-addr="' + esc(a.id + "|" + b.id) +
            '" title="' + esc(shortName(a) + " → " + shortName(b) + " · 无直接称呼 · 接话 " + mt + " 次 · 共现 " + mc + " 次") +
            '">–</button></td>';
          return;
        }
        var ratio = rec.count ? rec.honorific / rec.count : 0;
        var alpha = 0.1 + 0.52 * Math.sqrt(rec.count / max);
        var bg = ratio >= 0.5 ? rgba("#5383c3", alpha) : rgba("#e7609e", alpha);
        var top = rec.terms[0];
        var turn = turnIndex[a.id + "|" + b.id] || 0;
        var co = coIndex[a.id + "|" + b.id] || 0;
        var extra = "";
        if (turn) extra += " · 接话 " + turn + " 次";
        if (co) extra += " · 共现 " + co + " 次";
        html += '<td><button type="button" class="viz-addr-cell' + (addressKey === a.id + "|" + b.id ? " active" : "") +
          '" data-addr="' + esc(a.id + "|" + b.id) + '" style="background:' + bg +
          '" title="' + esc(shortName(a) + " → " + shortName(b) + " · " + (top ? top.term : "") + " ×" + (top ? top.count : 0) + extra) + '">' +
          esc(top ? top.term : "") + "</button></td>";
      });
      html += "</tr>";
    });
    html += "</tbody></table>";
    box.innerHTML = html;
    renderAddressDetail(addressKey);

    box.addEventListener("click", function (e) {
      var cell = e.target.closest("[data-addr]");
      if (!cell) return;
      addressKey = cell.getAttribute("data-addr");
      box.querySelectorAll(".viz-addr-cell.active").forEach(function (el) { el.classList.remove("active"); });
      cell.classList.add("active");
      renderAddressDetail(addressKey);
    });
  }
  function renderAddressDetail(key) {
    var box = document.getElementById("viz-address-detail");
    if (!box || !key) return;
    var rec = null;
    for (var i = 0; i < data.addresses.length; i++) {
      if (data.addresses[i].a + "|" + data.addresses[i].b === key) { rec = data.addresses[i]; break; }
    }
    if (!rec) {
      var ids = key.split("|");
      var ca = charById[ids[0]];
      var cb = charById[ids[1]];
      var mt = turnIndex[key] || 0;
      var mc = coIndex[key] || 0;
      box.innerHTML =
        '<div class="viz-addr-summary"><span class="viz-addr-pair">' +
          (ca ? '<i style="background:' + esc(ca.color) + '"></i>' + esc(shortName(ca)) : esc(ids[0])) +
          "<span>→</span>" +
          (cb ? '<i style="background:' + esc(cb.color) + '"></i>' + esc(shortName(cb)) : esc(ids[1])) +
        '</span><span class="viz-addr-meta">无直接称呼记录 · 接话 ' + mt + ' 次 · 共现 ' + mc + ' 次</span></div>' +
        '<p class="viz-note">两人在台词中没有直接叫到对方的名字或昵称；互动可能靠省略称呼、「先輩」等泛指完成。互动强度见上方的对话流转矩阵。</p>';
      return;
    }
    var a = charById[rec.a], b = charById[rec.b];
    var ratio = rec.count ? Math.round(rec.honorific / rec.count * 100) : 0;
    var turn = turnIndex[rec.a + "|" + rec.b] || 0;
    var co = coIndex[rec.a + "|" + rec.b] || 0;
    var cite = " · 接话 " + turn + " 次 · 共现 " + co + " 次";
    var eras = ["103期", "104期", "105期", "特别篇"].filter(function (era) { return rec.eras[era]; });
    var maxEra = 1;
    eras.forEach(function (era) { if (rec.eras[era].count > maxEra) maxEra = rec.eras[era].count; });
    box.innerHTML =
      '<div class="viz-addr-summary"><span class="viz-addr-pair"><i style="background:' + esc(a.color) + '"></i>' +
        esc(shortName(a)) + '<span>→</span><i style="background:' + esc(b.color) + '"></i>' + esc(shortName(b)) +
      '</span><span class="viz-addr-meta">' + rec.count + ' 次称呼 · 敬称比例 ' + ratio + '%' + cite + '</span></div>' +
      '<div class="viz-addr-eras">' + eras.map(function (era) {
        var r = rec.eras[era];
        return '<div class="viz-addr-era"><span>' + esc(era) + "</span>" +
          '<span class="viz-top-track"><span style="width:' + (r.count / maxEra * 100).toFixed(1) + "%;background:" + (ERA_COLOR[era] || "#8fb8d8") + '"></span></span>' +
          "<b>" + r.count + " 次 · 敬称 " + Math.round(r.honorific / r.count * 100) + "%</b></div>";
      }).join("") + "</div>" +
      '<div class="viz-addr-terms">' + rec.terms.slice(0, 10).map(function (t) {
        return '<span class="viz-term">' + esc(t.term) + "<b>" + t.count + "</b></span>";
      }).join("") + "</div>";
  }

  /* 角色戏份山脊图 */
  function renderRidgeline() {
    var box = document.getElementById("viz-ridgeline");
    if (!box) return;
    var W = 920, H = 650, L = 92, R = 20, T = 20, B = 58;
    var rows = characters.slice().sort(function (a, b) { return b.totalLines - a.totalLines; });
    var rowH = (H - T - B) / rows.length;
    var height = rowH * 0.66;
    var step = (W - L - R) / stories.length;
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="角色戏份山脊图">';
    for (var g = 0; g < stories.length; g += 5) {
      var gx = L + g * step;
      svg += '<line class="viz-grid-line" x1="' + gx.toFixed(1) + '" y1="' + T + '" x2="' + gx.toFixed(1) + '" y2="' + (H - B) + '"></line>';
    }

    rows.forEach(function (c, i) {
      var baseY = T + i * rowH + rowH * 0.82;
      var max = Math.max.apply(null, stories.map(function (s) { return c.chapters[s.id] || 0; })) || 1;
      var points = stories.map(function (s, j) {
        return { x: L + j * step + step / 2, y: baseY - (c.chapters[s.id] || 0) / max * height };
      });
      var d = smoothPath(points) + " L " + (L + (stories.length - 1) * step + step / 2).toFixed(1) + " " + baseY.toFixed(1) +
        " L " + (L + step / 2).toFixed(1) + " " + baseY.toFixed(1) + " Z";
      svg += '<path class="viz-ridge-area" d="' + d + '" fill="' + rgba(c.color, 0.18) +
        '" stroke="' + esc(c.color) + '" stroke-width="1.4"><title>' + esc(c.name + " · 峰值 " + max + " 句/章") + "</title></path>";
      svg += '<text class="viz-ridge-label" x="' + (L - 12) + '" y="' + (baseY + 4).toFixed(1) + '" text-anchor="end">' +
        esc(shortName(c)) + "</text>";
    });

    var groups = eraGroups();
    var cursor = 0;
    groups.forEach(function (grp) {
      var start = L + cursor * step;
      var width = grp.list.length * step;
      svg += '<text class="viz-era-label" x="' + (start + width / 2).toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle">' +
        esc(grp.era) + "</text>";
      cursor += grp.list.length;
    });
    for (var k = 0; k < stories.length; k += 5) {
      svg += '<text class="viz-axis-text" x="' + (L + k * step + step / 2).toFixed(1) + '" y="' + (H - 36) + '" text-anchor="middle">' + (k + 1) + "</text>";
    }
    svg += "</svg>";
    box.innerHTML = svg;
  }

  /* 母题河流 */
  function renderMotifRiver() {
    var box = document.getElementById("viz-motif-river");
    if (!box) return;
    var themes = data.themes.filter(function (t) { return t.id !== "graduation"; });
    var W = 920, H = 430, L = 60, R = 150, T = 24, B = 52;
    var iw = W - L - R, ih = H - T - B;
    var n = stories.length;
    var step = iw / n;
    var layers = themes.map(function (t) { return { theme: t, points: [] }; });

    stories.forEach(function (s, j) {
      var cumulative = 0;
      var x = L + j * step + step / 2;
      layers.forEach(function (layer) {
        var share = s.themeShare[layer.theme.id] || 0;
        var h = share * ih;
        var yBottom = T + ih - cumulative;
        var yTop = yBottom - h;
        layer.points.push({ x: x, yTop: yTop, yBottom: yBottom, share: share });
        cumulative += h;
      });
    });

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="母题河流图">';
    for (var g = 0; g <= 4; g++) {
      var gy = T + ih - ih * g / 4;
      svg += '<line class="viz-grid-line" x1="' + L + '" y1="' + gy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + gy.toFixed(1) + '"></line>';
    }
    layers.forEach(function (layer) {
      if (!layer.points.length) return;
      var top = layer.points.map(function (p) { return { x: p.x, y: p.yTop }; });
      var bottom = layer.points.slice().reverse().map(function (p) { return { x: p.x, y: p.yBottom }; });
      var d = smoothPath(top) + " L " + bottom[0].x.toFixed(1) + " " + bottom[0].y.toFixed(1) + curveSegments(bottom) + " Z";
      svg += '<path d="' + d + '" fill="' + layer.theme.color + '" fill-opacity=".82"><title>' +
        esc(layer.theme.label + " · 峰值 " + Math.round(maxOf(layer.points, function (p) { return p.share; }) * 100) + "%") + "</title></path>";
    });

    var groups = eraGroups();
    var cursor = 0;
    groups.forEach(function (grp) {
      var start = L + cursor * step;
      var width = grp.list.length * step;
      svg += '<text class="viz-era-label" x="' + (start + width / 2).toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle">' +
        esc(grp.era) + "</text>";
      cursor += grp.list.length;
    });
    svg += "</svg>";
    box.innerHTML = svg;

    var legend = document.getElementById("viz-motif-legend");
    if (legend) {
      legend.innerHTML = themes.map(function (t) {
        return "<span><i style=\"background:" + t.color + "\"></i>" + esc(t.label) + "</span>";
      }).join("");
    }
  }

  /* 标签避让：按候选方位试位，越界或相撞就换，全失败则隐藏 */
  function declutterMapLabels(box, x0, y0, x1, y1) {
    var nodes = box.querySelectorAll(".viz-map-label");
    if (!nodes.length) return;
    var offsets = [
      [7, -7, "start"], [7, 13, "start"], [-7, -7, "end"], [-7, 13, "end"],
      [0, -14, "middle"], [0, 20, "middle"]
    ];
    var placed = [];
    for (var i = 0; i < nodes.length; i++) {
      var t = nodes[i];
      var ax = parseFloat(t.getAttribute("data-ax"));
      var ay = parseFloat(t.getAttribute("data-ay"));
      var shown = false;
      for (var k = 0; k < offsets.length; k++) {
        var o = offsets[k];
        t.setAttribute("x", (ax + o[0]).toFixed(1));
        t.setAttribute("y", (ay + o[1]).toFixed(1));
        t.setAttribute("text-anchor", o[2]);
        var b = t.getBBox();
        if (b.x < x0 || b.x + b.width > x1 || b.y < y0 || b.y + b.height > y1) continue;
        var clash = false;
        for (var p = 0; p < placed.length; p++) {
          var q = placed[p];
          if (b.x < q.x + q.width && q.x < b.x + b.width && b.y < q.y + q.height && q.y < b.y + b.height) {
            clash = true;
            break;
          }
        }
        if (clash) continue;
        placed.push({ x: b.x, y: b.y, width: b.width, height: b.height });
        shown = true;
        break;
      }
      t.style.display = shown ? "" : "none";
    }
  }

  /* 章节叙事地图 */
  var mapPlane = [0, 1];
  function pcaMeta() {
    return (data && data.narrativePca) || null;
  }
  function axisSide(idx, sign) {
    var meta = pcaMeta();
    if (!meta || !meta.loadings || !meta.loadings[idx]) return "";
    var picked = [];
    meta.loadings[idx].forEach(function (o) {
      if (picked.length < 2 && Math.sign(o.loading) === sign) picked.push(o.label);
    });
    return picked.join(" · ");
  }
  function axisName(idx) {
    var meta = pcaMeta();
    var pct = meta && meta.explained ? Math.round(meta.explained[idx] * 1000) / 10 : 0;
    return "叙事特征 " + (idx + 1) + "（" + pct.toFixed(1) + "%）";
  }
  function renderSemanticMap() {
    var box = document.getElementById("viz-semantic-map");
    if (!box) return;
    var W = 920, H = 560, L = 60, R = 170, T = 30, B = 50;
    var iw = W - L - R, ih = H - T - B;
    var sx = function (x) { return L + x / 100 * iw; };
    var sy = function (y) { return T + (100 - y) / 100 * ih; };
    var groups = eraGroups();
    var pa = mapPlane[0], pb = mapPlane[1];

    function norm(arr) {
      var mn = Math.min.apply(null, arr), mx = Math.max.apply(null, arr);
      return arr.map(function (v) { return mx === mn ? 50 : (v - mn) / (mx - mn) * 100; });
    }
    var px = norm(stories.map(function (s) { return s.pc ? s.pc[pa] : 0; }));
    var py = norm(stories.map(function (s) { return s.pc ? s.pc[pb] : 0; }));
    var coord = {};
    stories.forEach(function (s, i) { coord[s.id] = { x: px[i], y: py[i] }; });

    var maxLen = maxOf(stories, function (s) { return s.avgLineLen || 0; });
    var minLen = Math.min.apply(null, stories.map(function (s) { return s.avgLineLen || 0; }));
    var lenSpan = (maxLen - minLen) || 1;
    var themeLabel = {};
    (data.themes || []).forEach(function (t) { themeLabel[t.id] = t.label; });

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="章节母题与情绪主成分地图">';
    svg += '<rect x="' + L + '" y="' + T + '" width="' + iw + '" height="' + ih + '" rx="14" fill="rgba(246,251,254,.55)" stroke="rgba(109,179,210,.18)"></rect>';
    svg += '<text class="viz-axis-label" x="' + (L + iw / 2) + '" y="' + (H - 14) + '" text-anchor="middle">' + esc(axisName(pa)) + "</text>";
    svg += '<text class="viz-axis-label" x="18" y="' + (T + ih / 2) + '" transform="rotate(-90 18 ' + (T + ih / 2) + ')" text-anchor="middle">' + esc(axisName(pb)) + "</text>";

    var path = "";
    stories.forEach(function (s, i) {
      var c = coord[s.id];
      path += (i ? " L " : "M ") + sx(c.x).toFixed(1) + " " + sy(c.y).toFixed(1);
    });
    svg += '<path d="' + path + '" fill="none" stroke="rgba(61,127,166,.2)" stroke-width="1.2" stroke-dasharray="4 5"></path>';

    groups.forEach(function (grp) {
      var pts = grp.list.map(function (s) { var c = coord[s.id]; return { x: sx(c.x), y: sy(c.y) }; });
      var hp = hull(pts);
      if (hp.length >= 4) {
        var d = "M " + hp[0].x.toFixed(1) + " " + hp[0].y.toFixed(1);
        for (var i = 1; i < hp.length; i++) d += " L " + hp[i].x.toFixed(1) + " " + hp[i].y.toFixed(1);
        d += " Z";
        svg += '<path d="' + d + '" fill="' + rgba(ERA_COLOR[grp.era] || "#8fb8d8", 0.08) +
          '" stroke="' + rgba(ERA_COLOR[grp.era] || "#8fb8d8", 0.25) + '" stroke-width="1"></path>';
      }
    });

    var key = {};
    groups.forEach(function (grp) {
      key[grp.list[0].id] = true;
      key[grp.list[grp.list.length - 1].id] = true;
    });
    [px, py].forEach(function (arr) {
      var order = stories.map(function (s, i) { return { id: s.id, v: arr[i] }; })
        .sort(function (a, b) { return a.v - b.v; });
      key[order[0].id] = true;
      key[order[order.length - 1].id] = true;
    });

    var labels = "";
    stories.forEach(function (s) {
      var c = coord[s.id];
      var x = sx(c.x), y = sy(c.y);
      var r = 3.5 + Math.sqrt((s.avgLineLen - minLen) / lenSpan) * 4.5;
      var color = ERA_COLOR[s.era] || "#8fb8d8";
      var top = Object.keys(s.themeShare || {}).map(function (k) {
        return { k: k, v: s.themeShare[k] || 0 };
      }).sort(function (a, b) { return b.v - a.v; }).slice(0, 2)
        .map(function (o) { return (themeLabel[o.k] || o.k) + " " + Math.round(o.v * 100) + "%" }).join("，");
      svg += '<a href="story-detail.html?id=' + encodeURIComponent(s.id) + '" aria-label="' + esc(s.titleZh) + '">' +
        '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + color +
        '" fill-opacity=".88" stroke="#fff" stroke-width="1"><title>' +
        esc(s.titleZh + " · " + s.era + " · " + num(s.lineCount) + " 句 · 句均长 " + (s.avgLineLen || 0).toFixed(1) + " · 母题：" + top) +
        "</title></circle></a>";
      if (key[s.id]) {
        labels += '<text class="viz-map-label" data-ax="' + x.toFixed(1) + '" data-ay="' + y.toFixed(1) +
          '" x="' + (x + 7).toFixed(1) + '" y="' + (y - 7).toFixed(1) + '">' + esc(shortTitle(s)) + "</text>";
      }
    });
    svg += labels + "</svg>";
    box.innerHTML = svg;
    declutterMapLabels(box, L, T, L + iw, T + ih);

    var caption = document.getElementById("viz-semantic-axes");
    if (caption) {
      function side(idx) {
        var pos = axisSide(idx, 1), neg = axisSide(idx, -1);
        if (!pos && !neg) return "";
        return "<b>" + esc(axisName(idx)) + "</b><span>" + esc(pos || "—") + "</span>" +
          "<i>↔</i><span>" + esc(neg || "—") + "</span>";
      }
      caption.innerHTML = '<div class="viz-axis-chip">' + side(pa) + "</div>" +
        '<div class="viz-axis-chip">' + side(pb) + "</div>";
    }

    var legend = document.getElementById("viz-semantic-legend");
    if (legend) {
      legend.innerHTML = groups.map(function (grp) {
        return "<span><i style=\"background:" + (ERA_COLOR[grp.era] || "#8fb8d8") + "\"></i>" + esc(grp.era) + "</span>";
      }).join("") + "<span>圆点大小 = 平均句长</span><span>虚线 = 阅读顺序</span>";
    }

    var note = document.getElementById("viz-semantic-note");
    if (note) {
      var meta = pcaMeta();
      if (meta && meta.explained) {
        var sum2 = (meta.explained[pa] + meta.explained[pb]) * 100;
        var sum3 = meta.explained.reduce(function (a, b) { return a + b; }, 0) * 100;
        note.textContent = "特征为每章的 " + meta.dims + " 维母题与情绪占比；" + meta.method +
          "，取前三主成分。当前平面保留 " + sum2.toFixed(1) + "% 的差异，三轴累计 " + sum3.toFixed(1) +
          "%——剩下的差异投到二维里放不下，所以点距近不代表两章相似，此图用于看离群章节与整体梯度。" +
          "底色凸包只表示该期点集的外轮廓。点击圆点进入章节详情。";
      } else {
        note.textContent = "坐标只表示相对位置。点击圆点进入章节详情。";
      }
    }
  }
  var mapPlaneFilter = document.getElementById("viz-map-plane");
  if (mapPlaneFilter) {
    mapPlaneFilter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-viz-plane]");
      if (!btn) return;
      var parts = btn.getAttribute("data-viz-plane").split(",");
      mapPlane = [parseInt(parts[0], 10), parseInt(parts[1], 10)];
      var buttons = mapPlaneFilter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("active", buttons[i] === btn);
      renderSemanticMap();
    });
  }

  /* 母题回声 */
  function renderEchoArcs() {
    var box = document.getElementById("viz-echo-arcs");
    if (!box) return;
    var W = 920, H = 430, L = 60, R = 20, T = 30, B = 62;
    var iw = W - L - R;
    var n = stories.length;
    var x = function (i) { return L + i * iw / (n - 1); };
    var baseY = H - B - 22;
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="母题回声图">';
    svg += '<line class="viz-axis-line" x1="' + L + '" y1="' + baseY + '" x2="' + (W - R) + '" y2="' + baseY + '"></line>';
    for (var g = 0; g < n; g += 5) {
      svg += '<line class="viz-grid-line" x1="' + x(g).toFixed(1) + '" y1="' + (T + 10) + '" x2="' + x(g).toFixed(1) + '" y2="' + baseY + '"></line>';
    }

    data.echoes.forEach(function (echo, m) {
      var lift = 48 + m * 34;
      echo.arcs.forEach(function (arc) {
        var i1 = storyById[arc.from] ? storyById[arc.from].index : 0;
        var i2 = storyById[arc.to] ? storyById[arc.to].index : 0;
        var x1 = x(i1), x2 = x(i2);
        var mx = (x1 + x2) / 2;
        svg += '<path d="M ' + x1.toFixed(1) + " " + baseY + " Q " + mx.toFixed(1) + " " + (baseY - lift).toFixed(1) +
          " " + x2.toFixed(1) + " " + baseY + '" fill="none" stroke="' + echo.color + '" stroke-width="2.2" stroke-opacity=".75"></path>';
      });
      var midNode = echo.nodes[1];
      var midX = x(midNode.chapterIndex);
      svg += '<text class="viz-echo-label" x="' + midX.toFixed(1) + '" y="' + (baseY - lift - 8).toFixed(1) + '" text-anchor="middle" fill="' + echo.color + '">' +
        esc(echo.label) + "</text>";
      echo.nodes.forEach(function (node) {
        var nx = x(node.chapterIndex);
        svg += '<a href="story-detail.html?id=' + encodeURIComponent(node.chapter) + '" aria-label="' + esc(node.text) + '">' +
          '<circle cx="' + nx.toFixed(1) + '" cy="' + baseY + '" r="5.5" fill="' + echo.color + '" stroke="#fff" stroke-width="1.5">' +
          "<title>" + esc(node.chapter + " · " + node.speaker + "「" + node.text + "」") + "</title></circle>" +
          '<text class="viz-echo-node" x="' + nx.toFixed(1) + '" y="' + (baseY + 16).toFixed(1) + '" text-anchor="middle">' + node.chapter.slice(-3) + "</text></a>";
      });
    });

    var groups = eraGroups();
    var cursor = 0;
    groups.forEach(function (grp) {
      var start = L + cursor * (iw / n);
      var width = grp.list.length * (iw / n);
      svg += '<text class="viz-era-label" x="' + (start + width / 2).toFixed(1) + '" y="' + (H - 18) + '" text-anchor="middle">' +
        esc(grp.era) + "</text>";
      cursor += grp.list.length;
    });
    svg += "</svg>";
    box.innerHTML = svg;

    var legend = document.getElementById("viz-echo-legend");
    if (legend) {
      legend.innerHTML = data.echoes.map(function (e) {
        return "<span><i style=\"background:" + e.color + "\"></i>" + esc(e.label) + "</span>";
      }).join("");
    }
  }

  /* 情绪弧线 */
  function renderEmotionArcs() {
    var box = document.getElementById("viz-emotion-arcs");
    if (!box) return;
    var emotionIds = ["hope", "tension", "sadness"];
    var emotionColor = { hope: "#d9ad4e", tension: "#d9534f", sadness: "#5383c3" };
    var maxBy = {};
    emotionIds.forEach(function (id) {
      maxBy[id] = maxOf(stories, function (s) {
        return maxOf(s.emotionByPart, function (p) { return p.emotions[id] || 0; });
      }) || 1;
    });

    var html = "";
    stories.forEach(function (s) {
      var parts = s.emotionByPart || [];
      var W = 160, H = 54, pad = 4;
      var x = function (i) { return pad + i * (W - pad * 2) / Math.max(1, parts.length - 1); };
      var lines = emotionIds.map(function (id) {
        var pts = parts.map(function (p, i) {
          return { x: x(i), y: H - pad - (p.emotions[id] || 0) / maxBy[id] * (H - pad * 2) };
        });
        return '<path d="' + smoothPath(pts) + '" fill="none" stroke="' + emotionColor[id] + '" stroke-width="1.25" stroke-linecap="round"></path>';
      }).join("");
      html += '<a class="viz-emotion-card" href="story-detail.html?id=' + encodeURIComponent(s.id) + '" title="' +
        esc(s.titleZh + " · " + s.era) + '">' +
        '<div class="viz-emotion-head"><span>' + esc(s.id.slice(-3)) + "</span><strong>" + esc(shortTitle(s)) + "</strong></div>" +
        '<svg viewBox="0 0 160 54" role="img" aria-label="' + esc(s.titleZh + "情绪弧线") + '">' + lines + "</svg></a>";
    });
    box.innerHTML = html;
  }

  /* 小队桥接 */
  function renderTeamBridge() {
    var box = document.getElementById("viz-team-bridge");
    if (!box) return;
    var teams = data.teamBridges.teams;
    var W = 680, H = 500, cx = W / 2, cy = H / 2, radius = 180;
    var nodes = teams.map(function (t, i) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / teams.length;
      return { t: t, x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius, a: a };
    });
    var byTeam = {};
    nodes.forEach(function (n) { byTeam[n.t] = n; });
    var edges = data.teamBridges.matrix.map(function (e) {
      return { a: e.a, b: e.b, count: teamEra === "all" ? e.count : (e.eras[teamEra] || 0) };
    }).filter(function (e) { return e.count > 0; });
    var maxEdge = edges.length ? Math.max.apply(null, edges.map(function (e) { return e.count; })) : 1;

    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="小队边界桥接图">';
    edges.forEach(function (edge) {
      var a = byTeam[edge.a], b = byTeam[edge.b];
      if (!a || !b) return;
      var p = edge.count / maxEdge;
      svg += '<path d="M ' + a.x.toFixed(1) + " " + a.y.toFixed(1) + " Q " + cx + " " + cy + " " + b.x.toFixed(1) + " " + b.y.toFixed(1) +
        '" fill="none" stroke="rgba(61,127,166,.35)" stroke-width="' + (1 + p * 6).toFixed(2) + '" stroke-opacity="' + (0.18 + p * 0.55).toFixed(2) + '">' +
        "<title>" + esc(edge.a + " ↔ " + edge.b + " · " + edge.count + " 次跨队接话") + "</title></path>";
    });
    nodes.forEach(function (node) {
      var color = TEAM_COLOR[node.t] || "#8fb8d8";
      var lx = node.x + Math.cos(node.a) * 28;
      var ly = node.y + Math.sin(node.a) * 28 + 4;
      var anchor = Math.cos(node.a) > 0.25 ? "start" : (Math.cos(node.a) < -0.25 ? "end" : "middle");
      svg += '<circle cx="' + node.x.toFixed(1) + '" cy="' + node.y.toFixed(1) + '" r="24" fill="' + color +
        '" fill-opacity=".85" stroke="#fff" stroke-width="1.5"><title>' + esc(node.t) + "</title></circle>" +
        '<text class="viz-team-label" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + anchor + '">' +
        esc(TEAM_SHORT[node.t] || node.t) + "</text>";
    });
    svg += "</svg>";
    box.innerHTML = svg;

    var rows = data.teamBridges.characters.map(function (c) {
      var value = teamEra === "all" ? c.count : (c.eras[teamEra] || 0);
      return { c: charById[c.id], value: value };
    }).sort(function (a, b) { return b.value - a.value; }).slice(0, 6);
    var maxV = rows.length ? rows[0].value : 1;
    var top = document.getElementById("viz-team-bridge-top");
    if (top) {
      top.innerHTML = '<h4>跨队桥接角色</h4>' + rows.map(function (r) {
        return '<div class="viz-top-row"><span><i style="background:' + esc(r.c.color) + '"></i>' + esc(shortName(r.c)) + "</span>" +
          '<span class="viz-top-track"><span style="width:' + (r.value / maxV * 100).toFixed(1) + "%;background:" + esc(r.c.color) + '"></span></span>' +
          "<b>" + num(r.value) + "</b></div>";
      }).join("");
    }
  }
  var teamFilter = document.getElementById("viz-team-filter");
  if (teamFilter) {
    teamFilter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-viz-team-era]");
      if (!btn) return;
      teamEra = btn.getAttribute("data-viz-team-era");
      var buttons = teamFilter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) buttons[i].classList.toggle("active", buttons[i] === btn);
      renderTeamBridge();
      syncGlobalEra();
      syncVizUrl(true);
    });
  }

  var tipEl = null;

  function enhanceTooltips(root) {
    if (!root) return;
    var withTitle = root.querySelectorAll("[title]");
    for (var i = 0; i < withTitle.length; i++) {
      var el = withTitle[i];
      var text = el.getAttribute("title");
      if (!text) continue;
      el.setAttribute("data-tip", text);
      if (!el.getAttribute("aria-label")) el.setAttribute("aria-label", text);
      el.removeAttribute("title");
    }
    var svgTitles = root.querySelectorAll("svg title");
    for (var j = 0; j < svgTitles.length; j++) {
      var t = svgTitles[j];
      var parent = t.parentNode;
      var tip = t.textContent.trim();
      if (parent && tip) {
        parent.setAttribute("data-tip", tip);
        if (!parent.getAttribute("aria-label")) parent.setAttribute("aria-label", tip);
      }
      if (parent) parent.removeChild(t);
    }
  }

  function ensureTip() {
    if (tipEl) return tipEl;
    tipEl = document.createElement("div");
    tipEl.className = "viz-tooltip";
    tipEl.setAttribute("role", "tooltip");
    document.body.appendChild(tipEl);
    return tipEl;
  }

  function positionTip(x, y) {
    if (!tipEl) return;
    var rect = tipEl.getBoundingClientRect();
    var pad = 8;
    var left = x + 14;
    var top = y + 16;
    if (left + rect.width > window.innerWidth - pad) left = x - rect.width - 14;
    if (top + rect.height > window.innerHeight - pad) top = y - rect.height - 14;
    tipEl.style.left = Math.max(pad, left) + "px";
    tipEl.style.top = Math.max(pad, top) + "px";
  }

  function showTip(el, x, y) {
    var text = el.getAttribute("data-tip");
    if (!text) return;
    ensureTip();
    tipEl.textContent = text;
    tipEl.classList.add("on");
    positionTip(x, y);
  }

  function hideTip() {
    if (tipEl) tipEl.classList.remove("on");
  }

  function initTooltips() {
    if (window.__vizTooltipsReady) return;
    window.__vizTooltipsReady = true;
    var main = document.querySelector("main");
    enhanceTooltips(main);

    document.addEventListener("mouseover", function (e) {
      var el = e.target.closest && e.target.closest("[data-tip]");
      if (!el) return;
      showTip(el, e.clientX, e.clientY);
    });
    document.addEventListener("mousemove", function (e) {
      if (tipEl && tipEl.classList.contains("on")) positionTip(e.clientX, e.clientY);
    });
    document.addEventListener("mouseout", function (e) {
      var el = e.target.closest && e.target.closest("[data-tip]");
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      hideTip();
    });
    document.addEventListener("focusin", function (e) {
      var el = e.target.closest && e.target.closest("[data-tip]");
      if (!el) return;
      var rect = el.getBoundingClientRect();
      showTip(el, rect.left + rect.width / 2, rect.bottom + 6);
    });
    document.addEventListener("focusout", function () { hideTip(); });

    if (main && window.MutationObserver) {
      var pending = false;
      var observer = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () {
          pending = false;
          enhanceTooltips(main);
        });
      });
      observer.observe(main, { childList: true, subtree: true });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
