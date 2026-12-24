/* ============================================================
   蓮ノ空女学院 · 公共脚本
   导航 / 轮播 / 滚动显现 / 图片占位探测 / 角色弹窗 / 时间线
   ============================================================ */
(function () {
  "use strict";

  /* ---------- 小队元信息 ---------- */
  var TEAMS = {
    "スリーズブーケ": { key: "sleez", zh: "樱色花束" },
    "DOLLCHESTRA": { key: "doll", zh: "人偶乐队" },
    "みらくらぱーく！": { key: "mira", zh: "奇迹公园" },
    "Edel Note": { key: "edel", zh: "高岭之音" }
  };
  function teamKey(name) {
    return TEAMS[name] ? TEAMS[name].key : "gen"; 
  }

  /* ---------- 角色代表色（数据见 characters-data.js 的 color 字段） ---------- */
  var HEX6 = /^#[0-9a-fA-F]{6}$/;
  function rgbOf(hex) {
    return [parseInt(hex.substr(1, 2), 16), parseInt(hex.substr(3, 2), 16), parseInt(hex.substr(5, 2), 16)];
  }
  // WCAG 相对亮度与对比度：官方色不能改，能改的只有字色
  function relLum(hex) {
    var c = rgbOf(hex);
    for (var i = 0; i < 3; i++) {
      var v = c[i] / 255;
      c[i] = v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrastOf(a, b) {
    var l1 = relLum(a), l2 = relLum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  // 名牌/首字用哪种字色：取白与近黑里对比度更高的一方
  var INK_DARK = "#1f1f1c";
  function inkOn(hex) {
    if (!HEX6.test(hex || "")) return INK_DARK;
    return contrastOf(hex, INK_DARK) >= contrastOf(hex, "#ffffff") ? INK_DARK : "#ffffff";
  }
  // 向白色混合得到柔和底色（p 越大越浅）
  function tint(hex, p) {
    var c = rgbOf(hex);
    var m = function (v) { return Math.round(v + (255 - v) * p); };
    return "rgb(" + m(c[0]) + "," + m(c[1]) + "," + m(c[2]) + ")";
  }
  function avatarStyle(c) {
    if (!HEX6.test(c.color || "")) return "";
    return ' style="background:linear-gradient(160deg, rgba(255,255,255,.5), rgba(255,255,255,.06) 55%), ' + c.color + '"';
  }
  function initialStyle(c) {
    if (!HEX6.test(c.color || "")) return "";
    return ' style="color:' + inkOn(c.color) + ';text-shadow:0 4px 14px rgba(55,71,79,.25)"';
  }

  function setPageMeta(title, desc) {
    document.title = title;
    var ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", title);
    if (desc) {
      var ogDesc = document.querySelector('meta[property="og:description"]');
      if (ogDesc) ogDesc.setAttribute("content", desc);
      var metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute("content", desc);
    }
  }

  /* ---------- 移动端导航 ---------- */
  function initNav() {
    var toggle = document.querySelector(".nav-toggle");
    var list = document.querySelector(".nav-list");
    if (!toggle || !list) return;
    toggle.addEventListener("click", function () {
      var open = !list.classList.contains("open");
      toggle.classList.toggle("open", open);
      list.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "收起菜单" : "展开菜单");
    });
  }

  /* ---------- 首页轮播 ----------
     自动播放每 5s 一张；悬停 / 触摸 / 弹窗打开时暂停，并提供手动暂停按钮（WCAG 2.2.2）。
     非当前 slide 设 aria-hidden，读屏器只念当前一张。 */
  function initCarousel() {
    var root = document.querySelector("[data-carousel]");
    if (!root) return;
    var track = root.querySelector(".carousel-track");
    var slides = root.querySelectorAll(".carousel-slide");
    var dotsBox = root.querySelector(".carousel-dots");
    var total = slides.length;
    var index = 0;
    var timer = null;
    var paused = false;          // 用户手动暂停
    var INTERVAL = 5000;

    for (var i = 0; i < total; i++) {
      (function (n) {
        var b = document.createElement("button");
        b.setAttribute("aria-label", "切换到第" + (n + 1) + "张");
        b.addEventListener("click", function () { go(n); restart(); });
        dotsBox.appendChild(b);
      })(i);
    }
    var dots = dotsBox.querySelectorAll("button");

    // 暂停 / 播放按钮：放在圆点右侧
    var toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "carousel-toggle";
    toggleBtn.setAttribute("aria-label", "暂停自动播放");
    toggleBtn.textContent = "❙❙";
    toggleBtn.addEventListener("click", function () {
      paused = !paused;
      toggleBtn.classList.toggle("paused", paused);
      toggleBtn.textContent = paused ? "▶" : "❙❙";
      toggleBtn.setAttribute("aria-label", paused ? "恢复自动播放" : "暂停自动播放");
      if (paused) stop(); else start();
    });
    root.appendChild(toggleBtn);

    function render() {
      track.style.transform = "translateX(-" + index * 100 + "%)";
      for (var i = 0; i < dots.length; i++) {
        dots[i].classList.toggle("active", i === index);
        slides[i].setAttribute("aria-hidden", i === index ? "false" : "true");
      }
    }
    function go(n) { index = (n + total) % total; render(); }

    function start() {
      if (timer || paused) return;
      timer = setInterval(function () { go(index + 1); }, INTERVAL);
    }
    function stop() { clearInterval(timer); timer = null; }
    function restart() { stop(); start(); }

    root.querySelector(".carousel-btn.prev").addEventListener("click", function () { go(index - 1); restart(); });
    root.querySelector(".carousel-btn.next").addEventListener("click", function () { go(index + 1); restart(); });
    root.addEventListener("mouseenter", stop);
    root.addEventListener("mouseleave", start);

    var startX = null;
    var swiped = false;          // 滑动切图后的合成 click 不应打开弹窗
    root.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; stop(); }, { passive: true });
    root.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) {
        go(index + (dx < 0 ? 1 : -1));
        swiped = true;
        setTimeout(function () { swiped = false; }, 400);
      }
      startX = null;
      start();
    }, { passive: true });

    /* 整张幻灯片可点开「本站简介」弹窗（原生 dialog），三张图共用同一内容 */
    var modal = document.getElementById("slide-modal");
    var modalReturnFocus = null;
    root.addEventListener("click", function (e) {
      if (swiped) return;
      if (e.target.closest("[data-slide-modal]")) openSlideModal();
    });
    root.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      if (!e.target.closest("[data-slide-modal]")) return;
      e.preventDefault();
      openSlideModal();
    });
    function openSlideModal() {
      if (!modal || modal.open) return;
      stop();
      modalReturnFocus = document.activeElement;
      if (modal.showModal) modal.showModal();
      else modal.setAttribute("open", "");
    }
    function closeSlideModal() {
      if (!modal || !modal.open) return;
      if (modal.close) modal.close(); else modal.removeAttribute("open");
    }
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target.closest("[data-slide-modal-close]")) closeSlideModal();
      });
      modal.addEventListener("close", function () {
        // 关闭后把焦点还回触发按钮，并恢复自动播放（若用户没手动暂停）
        if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
        start();
      });
    }

    render();
    start();
    openSlideModal();   // 打开首页时先展示「本站简介」，关闭后轮播自动恢复
  }

  /* ---------- 滚动显现 ---------- */
  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      for (var i = 0; i < items.length; i++) items[i].classList.add("visible");
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("visible");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    for (var j = 0; j < items.length; j++) io.observe(items[j]);
  }

  /* ---------- 图片显示状态 ----------
     图片使用真实 src 与原生 loading="lazy"；加载成功后显示，失败时保留占位。 */
  function imageHolder(img) {
    return img.closest(".img-placeholder, .avatar, .cover, .modal-avatar, .slide-bg");
  }
  function markImageLoaded(img) {
    var holder = imageHolder(img);
    if (holder) holder.classList.add("has-img", "is-real");
  }
  function initImageStates() {
    if (window.__imageStatesReady) return;
    window.__imageStatesReady = true;
    document.addEventListener("load", function (e) {
      var img = e.target;
      if (img && img.tagName === "IMG" && img.naturalWidth) markImageLoaded(img);
    }, true);
    var imgs = document.querySelectorAll("img[src]");
    for (var i = 0; i < imgs.length; i++) {
      if (imgs[i].complete && imgs[i].naturalWidth) markImageLoaded(imgs[i]);
    }
  }

  /* ---------- 角色页：卡片渲染 + 弹窗 ---------- */
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // 小队/成员名 → 配色徽章（音乐页与播放页共用）
  function teamChip(name) {
    return '<span class="tchip tchip-' + teamKey(name) + '">' + esc(name) + "</span>";
  }

  function portraitImg(c, alt) {
    if (!c.portrait) return "";
    return '<img alt="' + esc(alt) + '" src="' + esc(c.portrait) + '" loading="lazy" decoding="async">';
  }

  function initCharactersPage() {
    var grid = document.getElementById("character-grid");
    if (!grid) return;
    var data = window.CHARACTERS_DATA;
    if (!Array.isArray(data) || !data.length) {
      grid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1"><div class="big">✿</div>角色数据尚未载入</div>';
      return;
    }

    function avatarClass(c) { return "av-" + teamKey(c.team); }

    function cardHTML(c) {
      var tk = teamKey(c.team);
      var colorAttr = HEX6.test(c.color || "") ? ' style="--char-color:' + esc(c.color) + '"' : "";
      return (
        '<button class="character-card reveal" data-id="' + esc(c.id) + '" type="button"' + colorAttr + '>' +
          '<div class="avatar ' + avatarClass(c) + '"' + avatarStyle(c) + '>' +
            '<span class="avatar-initial"' + initialStyle(c) + '>' + esc((c.nameJa || c.name || "?").trim().charAt(0)) + "</span>" +
            portraitImg(c, c.name) +
          "</div>" +
          '<div class="card-body">' +
            "<h3>" + esc(c.nameJa || c.name) + "</h3>" +
            '<div class="reading">' + esc(c.reading) + "</div>" +
            '<div class="meta-row">' +
              '<span class="tag team t-' + tk + '">' + esc(c.team) + "</span>" +
              '<span class="tag">' + esc(c.generation) + "</span>" +
            "</div>" +
            '<p class="tagline">' + esc(c.tagline) + "</p>" +
          "</div>" +
        "</button>"
      );
    }

    var BASE_TITLE = "角色介绍 | 蓮ノ空モール";
    var BASE_DESC = "蓮ノ空女学院スクールアイドルクラブ 101–105 期角色图鉴：小队、性格、代表台词与角色弧线。";
    var currentTeam = "all";
    var openId = null;
    var lastFocus = null;

    function readParam(name) {
      var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search || "");
      if (!m) return null;
      try { return decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (err) { return null; }
    }
    function syncUrl(push) {
      if (!window.history || !history.pushState) return;
      var params = [];
      if (currentTeam !== "all") params.push("team=" + encodeURIComponent(currentTeam));
      if (openId) params.push("open=" + encodeURIComponent(openId));
      var url = location.pathname + (params.length ? "?" + params.join("&") : "") + (location.hash || "");
      if (push && url === location.pathname + location.search + location.hash) return;
      try { (push ? history.pushState : history.replaceState).call(history, null, "", url); } catch (err) { /* file:// */ }
    }

    function render(list) {
      if (!list.length) {
        grid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1"><div class="big">✿</div>没有符合条件的角色，换个筛选试试。</div>';
        return;
      }
      grid.innerHTML = list.map(cardHTML).join("");
      initReveal();
    }

    var bar = document.querySelector("[data-team-filter]");
    var barButtons = bar ? bar.querySelectorAll("button") : [];
    function applyTeam(team, sync) {
      if (["all", "スリーズブーケ", "DOLLCHESTRA", "みらくらぱーく！", "Edel Note", "other"].indexOf(team) < 0) team = "all";
      currentTeam = team;
      for (var k = 0; k < barButtons.length; k++) {
        barButtons[k].classList.toggle("active", barButtons[k].getAttribute("data-team") === team);
      }
      var list;
      if (team === "all") list = data;
      else if (team === "other") list = data.filter(function (c) { return teamKey(c.team) === "gen"; });
      else list = data.filter(function (c) { return c.team === team; });
      render(list);
      if (sync) syncUrl(true);
    }
    if (bar) {
      for (var i = 0; i < barButtons.length; i++) {
        barButtons[i].addEventListener("click", function () {
          applyTeam(this.getAttribute("data-team"), true);
        });
      }
    }

    /* 弹窗 */
    var modal = document.getElementById("character-modal");
    var panel = modal.querySelector(".modal-panel");

    function openModal(c, quiet) {
      var tk = teamKey(c.team);
      var hasColor = HEX6.test(c.color || "");
      panel.style.setProperty("--char-color", hasColor ? c.color : "");
      panel.style.setProperty("--char-soft", hasColor ? tint(c.color, 0.86) : "");
      var quotes = (c.quotes || []).map(function (q) {
        return '<div class="modal-quote">「' + esc(q.text) + "」<span class='src'>—— " + esc(q.source) + "</span></div>";
      }).join("");
      panel.innerHTML =
        '<div class="modal-bar"><button class="modal-close" type="button" aria-label="关闭">✕</button></div>' +
        '<div class="modal-head">' +
          '<div class="modal-avatar ' + avatarClass(c) + '"' + avatarStyle(c) + '>' +
            '<span class="avatar-initial"' + initialStyle(c) + '>' + esc((c.nameJa || c.name || "?").trim().charAt(0)) + "</span>" +
            portraitImg(c, c.name) +
          "</div>" +
          '<div class="modal-headinfo">' +
            "<h2>" + esc(c.nameJa || c.name) + "</h2>" +
            '<div class="reading">' + esc(c.reading) + "　CV：" + esc(c.cv) + "</div>" +
            '<div class="meta-row">' +
              '<span class="tag team t-' + tk + '">' + esc(c.team) + "</span>" +
              '<span class="tag">' + esc(c.generation) + "</span>" +
              (c.catchphrase ? '<span class="tag">口癖：' + esc(c.catchphrase) + "</span>" : "") +
            "</div>" +
            '<p class="tagline">' + esc(c.tagline) + "</p>" +
          "</div>" +
        "</div>" +
        '<div class="modal-body">' +
          "<h4>性格与语言特征</h4><p>" + esc(c.personality) + "</p>" +
          "<h4>角色弧线</h4><p>" + esc(c.arc) + "</p>" +
          (c.notable ? "<h4>更多信息</h4><p>" + esc(c.notable) + "</p>" : "") +
          (quotes ? "<h4>代表台词</h4>" + quotes : "") +
        "</div>";
      openId = c.id;
      lastFocus = grid.querySelector('.character-card[data-id="' + c.id + '"]') || document.activeElement;
      modal.setAttribute("aria-label", (c.nameJa || c.name) + " 角色详情");
      setPageMeta((c.nameJa || c.name) + " | 角色介绍 | 蓮ノ空モール", (c.tagline || "") + "｜" + c.team + " · " + c.generation);
      // 原生 dialog：Esc 关闭、焦点陷阱、背景 inert 都由浏览器负责
      if (modal.showModal) {
        if (!modal.open) modal.showModal();
      } else {
        modal.setAttribute("open", "");
      }
      var closeBtn = panel.querySelector(".modal-close");
      if (closeBtn) closeBtn.addEventListener("click", function () { closeModal(); });
      if (!quiet) syncUrl(true);
    }

    function afterClose() {
      modal.setAttribute("aria-label", "角色详情");
      openId = null;
      setPageMeta(BASE_TITLE, BASE_DESC);
      syncUrl(true);
      if (lastFocus && lastFocus.focus) {
        try { lastFocus.focus(); } catch (err) { /* ignore */ }
      }
      lastFocus = null;
    }

    function closeModal() {
      if (modal.close) modal.close();
      else { modal.removeAttribute("open"); afterClose(); }
    }

    grid.addEventListener("click", function (e) {
      var card = e.target.closest(".character-card");
      if (!card) return;
      var c = data.find(function (x) { return x.id === card.getAttribute("data-id"); });
      if (c) openModal(c);
    });
    // 点在面板外的遮罩区域（dialog 自身）关闭；面板内点击冒泡到 dialog 时 target 是子元素
    modal.addEventListener("click", function (e) {
      if (e.target === modal) closeModal();
    });
    modal.addEventListener("close", afterClose);

    applyTeam(readParam("team") || "all", false);

    function applyFromUrl() {
      applyTeam(readParam("team") || "all", false);
      var id = readParam("open");
      var c = id ? data.find(function (x) { return x.id === id; }) : null;
      if (c) { if (openId !== c.id) openModal(c, true); }
      else if (modal.open) closeModal();
    }
    window.addEventListener("popstate", applyFromUrl);
    var initialOpen = readParam("open");
    var initialChar = initialOpen ? data.find(function (x) { return x.id === initialOpen; }) : null;
    if (initialChar) openModal(initialChar, true);
  }

  /* ---------- 音乐页 ---------- */
  function coverImg(id, alt) {
    var src = (window.MUSIC_COVERS || {})[id];
    if (!src) return "";
    return '<img alt="' + esc(alt) + '" src="' + esc(src) + '" loading="lazy" decoding="async">';
  }

  function initMusicPage() {
    var grid = document.getElementById("music-grid");
    if (!grid) return;
    var data = window.MUSIC_DATA;
    if (!Array.isArray(data) || !data.length) {
      grid.innerHTML =
        '<div class="empty-hint" style="grid-column:1/-1">' +
          '<div class="big">♪</div>' +
          "曲目资料整理中——待 <code>js/music-data.js</code> 数据载入后自动展示。<br>" +
          "你可将曲目清单提供给开发者，卡片版式已就绪。" +
        "</div>";
      return;
    }

    var CAT_ORDER = ["编号单曲", "迷你专辑", "编号专辑", "小队单曲", "小队合发单曲",
      "剧场版", "电视动画相关", "成员独唱专辑", "配信限定", "系列合同曲", "翻唱曲目"];
    var CAT_DESC = {
      "编号单曲": "俱乐部名义的编号单曲",
      "迷你专辑": "Dream Believers 系列迷你专辑",
      "编号专辑": "全辑与石川联动特别专辑",
      "小队单曲": "四支小队各自的正式单曲",
      "小队合发单曲": "多小队同张发行，含 shuffle 临时小队",
      "剧场版": "映画「Bloom Garden Party」插入曲 / 特典曲 / 原声盘",
      "电视动画相关": "2027 年 TV 动画主题曲等",
      "成员独唱专辑": "毕业纪念独唱专辑（Solo Ver. + 新曲）",
      "配信限定": "重录合集与游戏内限定音源",
      "系列合同曲": "Love Live! 系列跨团合作曲目",
      "翻唱曲目": "学園アイドルステージ公开翻唱曲（按小队分组）"
    };

    function cardHTML(s) {
      // 单一演唱方用小队配色封面，团体/合发用俱乐部配色
      var tk = s.teams.length === 1 ? teamKey(s.teams[0]) : "gen";
      var teamRow = s.teams.length > 1
        ? '<div class="artist">' + s.teams.map(teamChip).join("") + "</div>"
        : '<div class="artist">' + teamChip(s.teams[0]) + "</div>";
      // 封面来自 js/music-covers.js；无封面条目不发起图片请求。
      return (
        '<a class="music-card reveal" href="music-detail.html?id=' + encodeURIComponent(s.id) + '">' +
          '<div class="cover av-' + tk + '">' +
            '<span class="note">♪</span>' +
            coverImg(s.id, s.titleJa) +
            '<span class="rel-no">' + esc(s.no) + "</span>" +
          "</div>" +
          '<div class="info">' +
            "<h3>" + esc(s.titleJa) + "</h3>" +
            (s.titleZh ? '<div class="title-zh">' + esc(s.titleZh) + "</div>" : "") +
            teamRow +
            '<div class="date">' + esc(s.dateLabel || s.date + " 发售") + " ｜ " + esc(s.catNo) + "</div>" +
            (s.note ? '<div class="note-text">' + esc(s.note) + "</div>" : "") +
            (Array.isArray(s.tracks) && s.tracks.length
              ? '<div class="track-count">♪ 全 ' + s.tracks.length + " 曲 · 点击进入播放页试听 →</div>"
              : "") +
          "</div>" +
        "</a>"
      );
    }

    // 小队单曲按四队分节，每节带 id 供首页小队卡片直达（music.html#team-sleez 等）
    var TEAM_ORDER = ["スリーズブーケ", "DOLLCHESTRA", "みらくらぱーく！", "Edel Note"];
    function teamGroupsHTML(list, withToc) {
      var html = "";
      for (var i = 0; i < TEAM_ORDER.length; i++) {
        var t = TEAM_ORDER[i], k = teamKey(t);
        var sub = list.filter(function (s) { return s.teams.length === 1 && s.teams[0] === t; });
        html +=
          '<div class="team-sub" id="team-' + k + '"' +
            (withToc && sub.length ? ' data-toc="' + esc(t) + '"' : "") + ">" +
            '<div class="team-sub-head">' +
              '<img class="team-logo-sm team-logo-' + k + '" src="images/teams/' + k + '.png" alt="' + esc(t) + '" loading="lazy" decoding="async">' +
              '<span class="cat-desc">' + sub.length + " 张正式小队单曲</span></div>" +
            sub.map(cardHTML).join("") +
          "</div>";
      }
      return html;
    }

    function renderCat(cat) {
      var list = cat === "all" ? data : data.filter(function (s) { return s.cat === cat; });
      if (cat === "all") {
        // 全部视图按分类分节展示
        var html = "";
        for (var c = 0; c < CAT_ORDER.length; c++) {
          var name = CAT_ORDER[c];
          var sub = list.filter(function (s) { return s.cat === name; });
          var body = name === "小队单曲" ? teamGroupsHTML(sub) : sub.map(cardHTML).join("");
          html +=
            '<div class="cat-block" id="cat-' + c + '"' +
              (sub.length ? ' data-toc="' + esc(name) + '"' : "") + ">" +
              '<div class="cat-head"><h2>' + esc(name) + "</h2>" +
              "<span class=\"cat-desc\">" + esc(CAT_DESC[name] || "") + "</span></div>" +
              body +
            "</div>";
        }
        grid.innerHTML = html;
      } else if (cat === "小队单曲") {
        grid.innerHTML = teamGroupsHTML(list, true);
      } else {
        grid.innerHTML = list.map(cardHTML).join("");
      }
      initReveal();
      window.dispatchEvent(new Event("site:toc"));
    }

    function readParam(name) {
      var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search || "");
      if (!m) return null;
      try { return decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (err) { return null; }
    }
    function syncUrl(push) {
      if (!window.history || !history.pushState) return;
      var qs = currentCat === "all" ? "" : "?cat=" + encodeURIComponent(currentCat);
      var url = location.pathname + qs + (location.hash || "");
      if (push && url === location.pathname + location.search + location.hash) return;
      try { (push ? history.pushState : history.replaceState).call(history, null, "", url); } catch (err) { /* file:// */ }
    }

    var bar = document.querySelector("[data-cat-filter]");
    var barButtons = bar ? bar.querySelectorAll("button") : [];
    var currentCat = "all";
    function setCat(cat, sync) {
      if (cat !== "all" && CAT_ORDER.indexOf(cat) < 0) cat = "all";
      currentCat = cat;
      for (var k = 0; k < barButtons.length; k++) {
        barButtons[k].classList.toggle("active", barButtons[k].getAttribute("data-cat") === cat);
      }
      renderCat(cat);
      if (sync) syncUrl(true);
    }
    if (bar) {
      for (var i = 0; i < barButtons.length; i++) {
        barButtons[i].addEventListener("click", function () {
          setCat(this.getAttribute("data-cat"), true);
        });
      }
    }
    setCat(readParam("cat") || "all", false);
    window.addEventListener("popstate", function () { setCat(readParam("cat") || "all", false); });

    // 首页小队卡片跳转：#team-<key> → 切到「小队单曲」标签并滚到对应小节
    var hashMatch = /^#team-(sleez|doll|mira|edel)$/.exec(location.hash || "");
    if (hashMatch) {
      var tabBtn = document.querySelector('[data-cat="小队单曲"]');
      if (tabBtn) tabBtn.click();
      var anchor = document.getElementById("team-" + hashMatch[1]);
      if (anchor) {
        var y = anchor.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - 90;
        window.scrollTo(0, y);
      }
    }
  }

  /* ---------- 剧情时间线页 ---------- */
  function initStoryPage() {
    var root = document.getElementById("timeline-root");
    if (!root) return;
    var source = document.getElementById("story-data");
    var entries;
    try {
      entries = JSON.parse(source.textContent);
    } catch (err) {
      root.innerHTML = '<div class="empty-hint">剧情数据解析失败</div>';
      return;
    }

    var eras = [];
    entries.forEach(function (it) {
      if (eras.indexOf(it.era) === -1) eras.push(it.era);
    });

    function itemHTML(it) {
      var special = it.era.indexOf("特别") !== -1;
      return (
        '<article class="tl-item reveal' + (special ? " tl-special" : "") + '" data-era="' + esc(it.era) + '">' +
          '<a class="tl-card" href="story-detail.html' + (it.id ? "?id=" + esc(it.id) : "") + '">' +
            '<div class="tl-date">' + esc(it.date) + "</div>" +
            "<h3>" + esc(it.titleZh) + "</h3>" +
            '<div class="tl-ja">' + esc(it.titleJa) + "</div>" +
            '<div class="tl-meta">' +
              '<span class="tag">' + esc(it.era) + "</span>" +
              (it.sections ? '<span class="tag">' + esc(it.sections) + " 节</span>" : "") +
              (it.words ? '<span class="tag">' + esc(it.words) + " 字</span>" : "") +
              '<span class="tag tag-open">精读 · 全文 →</span>' +
            "</div>" +
            (it.summary ? '<p class="tl-summary">' + esc(it.summary) + "</p>" : "") +
          "</a>" +
        "</article>"
      );
    }

    function render(filter) {
      var html = "";
      eras.forEach(function (era) {
        if (filter !== "all" && filter !== era) return;
        var eraClass = era.indexOf("特别") !== -1 ? " era-special" : "";
        html += '<div class="tl-era reveal' + eraClass + '" id="era-' + eras.indexOf(era) +
          '" data-toc="' + esc(era) + '">' + esc(era) + "</div>";
        html += entries.filter(function (it) { return it.era === era; }).map(itemHTML).join("");
      });
      root.innerHTML = html;
      initReveal();
      window.dispatchEvent(new Event("site:toc"));
    }

    function readParam(name) {
      var m = new RegExp("[?&]" + name + "=([^&]*)").exec(location.search || "");
      if (!m) return null;
      try { return decodeURIComponent(m[1].replace(/\+/g, " ")); } catch (err) { return null; }
    }
    function syncUrl(push) {
      if (!window.history || !history.pushState) return;
      var qs = currentEra === "all" ? "" : "?era=" + encodeURIComponent(currentEra);
      var url = location.pathname + qs + (location.hash || "");
      if (push && url === location.pathname + location.search + location.hash) return;
      try { (push ? history.pushState : history.replaceState).call(history, null, "", url); } catch (err) { /* file:// */ }
    }

    var bar = document.querySelector("[data-era-filter]");
    var barButtons = bar ? bar.querySelectorAll("button") : [];
    var currentEra = "all";
    function setEra(era, sync) {
      if (era !== "all" && eras.indexOf(era) < 0) era = "all";
      currentEra = era;
      for (var k = 0; k < barButtons.length; k++) {
        barButtons[k].classList.toggle("active", barButtons[k].getAttribute("data-era") === era);
      }
      render(era);
      if (sync) syncUrl(true);
    }
    if (bar) {
      for (var i = 0; i < barButtons.length; i++) {
        barButtons[i].addEventListener("click", function () {
          setEra(this.getAttribute("data-era"), true);
        });
      }
    }
    setEra(readParam("era") || "all", false);
    window.addEventListener("popstate", function () { setEra(readParam("era") || "all", false); });
  }

  /* ---------- 剧情详情子页（story-detail.html） ---------- */
  // 上一话/下一话的跳转顺序：与档案 index.txt 目录一致（102 特别篇在最前）
  var STORY_ORDER = ["102001",
    "103001","103002","103003","103004","103005","103006","103007","103008","103009","103010",
    "103011","103012","103013","103014","103015","103016","103017","103018",
    "104001","104002","104003","104004","104005","104006","104007","104008","104009","104010",
    "104011","104012","104013",
    "105001","105002","105003","105004","105005","105006","105007","105008","105009","105010",
    "105011","105012",
    "200001","200002"];
  // 说话人 → 小队配色（剧本内说话人用短名）
  var SPEAKER_TEAM = (function () {
    var map = {
      sleez: ["日野下花帆", "花帆", "乙宗梢", "梢", "百生吟子", "吟子"],
      doll:  ["村野さやか", "さやか", "夕霧綴理", "綴理", "徒町小鈴", "小鈴"],
      mira:  ["大沢瑠璃乃", "瑠璃乃", "藤島慈", "慈", "安養寺姫芽", "姫芽"],
      edel:  ["桂城泉", "泉", "セラス", "セラス・柳田・リリエンフェルト"]
    };
    var out = {};
    for (var k in map) { for (var i = 0; i < map[k].length; i++) out[map[k][i]] = k; }
    return out;
  })();
  // 说话人 → 官方角色代表色（与 characters-data.js 的 color 字段一致；
  // story-detail 页不加载角色数据，故在此内置，未匹配到的角色回退小队色）
  var SPEAKER_COLOR = (function () {
    var map = {
      "#f8b500": ["日野下花帆", "花帆"],
      "#68be8d": ["乙宗梢", "梢"],
      "#a2d7dd": ["百生吟子", "吟子"],
      "#5383c3": ["村野さやか", "さやか"],
      "#ba2636": ["夕霧綴理", "綴理"],
      "#fad764": ["徒町小鈴", "小鈴"],
      "#e7609e": ["大沢瑠璃乃", "瑠璃乃"],
      "#c8c2c6": ["藤島慈", "慈"],
      "#9d8de2": ["安養寺姫芽", "姫芽"],
      "#f56455": ["セラス", "セラス·柳田·リリエンフェルト", "セラス・柳田・リリエンフェルト"],
      "#1ebecd": ["桂城泉", "泉"],
      "#0d6f00": ["大賀美沙知", "沙知"]
    };
    var out = {};
    for (var hex in map) { for (var i = 0; i < map[hex].length; i++) out[map[hex][i]] = hex; }
    return out;
  })();

  function initStoryDetail() {
    var root = document.getElementById("story-detail-root");
    if (!root) return;
    var back = '<a class="sd-back" href="story.html">← 返回剧情时间线</a>';
    var m = (location.search || "").match(/[?&]id=(\d{6})/);
    if (!m) {
      root.innerHTML = back + '<div class="empty-hint"><div class="big">？</div>未指定话号，请从剧情时间线点击进入。</div>';
      return;
    }
    var id = m[1];
    var currentId = id;
    root.innerHTML = back + '<div class="sd-loading">正在载入第 ' + id + ' 话数据…</div>';

    // 以下函数与 root 监听只绑定一次：render() 会随翻页反复执行，绑在 root 上会逐次累加
    function openScript() {
      var body = document.getElementById("sd-script-body");
      var chips = document.getElementById("sd-chips");
      var toggle = document.getElementById("sd-toggle");
      if (!body || !chips || !toggle) return;
      body.hidden = false;
      chips.hidden = false;
      toggle.textContent = "收起全文剧本";
      ensureJa();
      window.dispatchEvent(new Event("site:toc"));
    }

    // 右侧 Part 定位轴 ⇄ 顶部 tab 条高亮同步；窄屏改用剧本区顶部的细进度条（只绑一次，render() 会随翻页重跑）
    window.addEventListener("site:rail", function (e) {
      var chipsEl = document.getElementById("sd-chips");
      if (!chipsEl) return;
      var m = /^part-(\d+)$/.exec((e.detail && e.detail.id) || "");
      var all = chipsEl.querySelectorAll(".sd-chip");
      for (var i = 0; i < all.length; i++) {
        var on = !!m && all[i].getAttribute("data-part") === m[1];
        all[i].classList.toggle("active", on);
        if (on) all[i].setAttribute("aria-current", "true"); else all[i].removeAttribute("aria-current");
      }
    });

    var progTick = false;
    function syncProgress() {
      progTick = false;
      var sec = document.getElementById("sd-script");
      var bar = document.getElementById("sd-progress");
      var fill = bar && bar.querySelector ? bar.querySelector("i") : null;
      if (!sec || !fill) return;
      var r = sec.getBoundingClientRect();
      var span = r.height - window.innerHeight;
      bar.classList.toggle("on", r.top <= 140 && r.bottom >= 140 && !document.getElementById("sd-script-body").hidden);
      fill.style.width = (span > 0 ? Math.min(Math.max(-r.top / span, 0), 1) * 100 : 0) + "%";
    }
    function requestProgress() {
      if (progTick) return;
      progTick = true;
      requestAnimationFrame(syncProgress);
    }
    window.addEventListener("scroll", requestProgress, { passive: true });
    window.addEventListener("resize", requestProgress);

    /* ---------- 日文原文 + 原文物理行号（按需载入 js/stories-ja/） ----------
       行号与原文同属一个文件：中文视图也要显示行号（精读小字的定位口径），
       所以展开剧本就载入，未按语言切换区分是否请求。 */
    var pageData = null;
    var langMode = "both";
    var jaData = null;     // { id, cell: { "节-句": [行号, 原文] }, at: { 行号: "节-句" } }
    var jaState = "idle";  // idle | loading | ready | failed
    var jaWaiters = [];

    function jaNote(text) {
      var el = document.getElementById("sd-lang-note");
      if (el) el.textContent = text || "";
    }
    function jaFlush() {
      var w = jaWaiters;
      jaWaiters = [];
      for (var i = 0; i < w.length; i++) { try { w[i](); } catch (err) { /* 单个回调失败不阻断其余 */ } }
    }
    function ensureJa(after) {
      if (typeof after === "function") jaWaiters.push(after);
      if (jaState === "ready" || jaState === "loading") { if (jaState === "ready") jaFlush(); return; }
      jaState = "loading";
      var s = document.createElement("script");
      s.src = "js/stories-ja/" + currentId + ".js";
      s.onload = function () {
        var d = window.STORY_JA;
        if (!d || d.id !== currentId) { jaFail(); return; }
        var cell = {}, at = {};
        (d.parts || []).forEach(function (pt, i) {
          (pt.lines || []).forEach(function (l, j) { cell[i + "-" + j] = l; if (at[l[0]] == null) at[l[0]] = i + "-" + j; });
        });
        jaData = { id: d.id, cell: cell, at: at };
        jaState = "ready";
        jaNote("");
        renderScriptBody();
        jaFlush();
      };
      s.onerror = jaFail;
      document.body.appendChild(s);
    }
    function jaFail() {
      jaState = "failed";
      jaData = null;
      // 缺原文时行号也无从谈起：仅日文视图没有内容，直接回落到仅中文
      if (langMode === "ja") setLang("zh", true);
      else renderScriptBody();
      jaNote("未能载入 js/stories-ja/，行号与日文原文暂不可用");
      jaFlush();
    }

    function langBarHtml() {
      return [["both", "中日对照"], ["zh", "仅中文"], ["ja", "仅日文"]].map(function (v) {
        return '<button type="button" data-lang="' + v[0] + '" aria-pressed="' +
          (v[0] === langMode ? "true" : "false") + '"' + (v[0] === langMode ? ' class="active"' : "") +
          ">" + v[1] + "</button>";
      }).join("");
    }
    function scriptTitle() {
      return langMode === "ja" ? "日文原文全文" : langMode === "zh" ? "中文译本全文" : "中日对照全文";
    }
    function setLang(v, silent) {
      if (v !== "both" && v !== "zh" && v !== "ja") return;
      langMode = v;
      var sec = document.getElementById("sd-script");
      if (sec) sec.className = "sd-script lang-" + v;
      var bar = document.getElementById("sd-lang");
      if (bar) bar.innerHTML = langBarHtml();
      var title = document.getElementById("sd-script-title");
      var name = scriptTitle();
      if (title) title.textContent = name;
      if (sec && sec.setAttribute) sec.setAttribute("data-toc", name);
      if (v !== "zh") ensureJa(); else if (jaState === "failed" && !silent) jaNote("");
      if (!silent) window.dispatchEvent(new Event("site:toc"));
    }

    function lineNum(ref) {
      var m = /^第 ?(\d+)/.exec(String(ref || "").trim());
      return m ? m[1] : null;
    }
    function renderScriptBody() {
      var body = document.getElementById("sd-script-body");
      if (!body || !pageData) return;
      body.innerHTML = scriptBodyHtml(pageData);
    }
    function scriptBodyHtml(p) {
      return p.parts.map(function (pt, i) {
        return '<section class="sd-part" id="part-' + i + '" data-toc-part="' + esc(pt.label) + '">' +
          '<h3 class="sd-part-title">【' + esc(pt.label) + '】</h3>' +
          pt.lines.map(function (l, j) {
            var tk = SPEAKER_TEAM[l[0]] || "gen";
            var scol = SPEAKER_COLOR[l[0]] || "";
            var spkStyle = scol ? ' style="background:' + scol + ";color:" + inkOn(scol) + '"' : "";
            var cell = jaData ? jaData.cell[i + "-" + j] : null;
            return '<div class="sd-line' + (l[0] === "独白" ? " line-monologue" : "") + '"' +
              (cell ? ' data-line="' + cell[0] + '"' : "") + ">" +
              '<span class="sd-line-no">' + (cell ? cell[0] : "") + "</span>" +
              '<span class="spk spk-' + tk + '"' + spkStyle + ">" + esc(l[0]) + "</span>" +
              '<span class="sd-line-body"><span class="txt">' + esc(l[1]) + "</span>" +
              (cell ? '<span class="ja" lang="ja">' + esc(cell[1]) + "</span>" : "") +
              "</span></div>";
          }).join("") + "</section>";
      }).join("");
    }

    function loadFail(other) {
      root.innerHTML = back +
        '<div class="empty-hint"><div class="big">♪</div>未能载入第 ' + other + " 话数据文件。<br>" +
        "若为本地首次运行，请先执行 <code>node tools/build-story-data.mjs</code> 生成 js/stories/ 。" +
        '<div><a class="sd-retry" href="story-detail.html?id=' + other + '">重新载入这一话</a></div></div>';
    }

    function loadOther(other) {
      var s = document.createElement("script");
      s.src = "js/stories/" + other + ".js";
      s.onload = function () {
        if (window.STORY_PAGE && window.STORY_PAGE.id === other) {
          render(window.STORY_PAGE);
          window.scrollTo(0, 0);
        } else loadFail(other);
      };
      // 文件缺失/解析失败时不能一直停在「正在载入…」
      s.onerror = function () { loadFail(other); };
      document.body.appendChild(s);
      root.innerHTML = back + '<div class="sd-loading">正在载入…</div>';
    }

    function goToStory(target) {
      // Chrome/Edge 在 file:// 下禁止 pushState，地址更新失败也不应阻断翻页
      try { history.pushState(null, "", "story-detail.html?id=" + target); } catch (err) { /* 忽略 */ }
      loadOther(target);
    }

    // 浏览器后退/前进时按地址栏话号重新载入（列表页与角色页已有同样的 popstate 处理）
    window.addEventListener("popstate", function () {
      var mm = (location.search || "").match(/[?&]id=(\d{6})/);
      var target = mm ? mm[1] : null;
      if (target && target !== currentId) loadOther(target);
    });

    root.addEventListener("click", function (e) {
      var f = e.target.closest(".sd-filter button");
      if (f) {
        var bar = f.parentNode;
        var btns = bar.querySelectorAll("button");
        for (var bi = 0; bi < btns.length; bi++) btns[bi].classList.toggle("active", btns[bi] === f);
        var val = f.getAttribute("data-filter");
        var items = f.closest(".sd-sec").querySelectorAll("[data-tags]");
        for (var ii = 0; ii < items.length; ii++) {
          items[ii].hidden = val !== "all" && items[ii].getAttribute("data-tags").split(" ").indexOf(val) < 0;
        }
        return;
      }
      var ref = e.target.closest(".sd-ref-btn");
      if (ref) {
        e.preventDefault();
        openScript();
        var pi = ref.getAttribute("data-part");
        var line = ref.getAttribute("data-line");
        // 行号来自 js/stories-ja/，未载入时先取数据再定位；拿不到就退回分节头
        ensureJa(function () {
          var spot = line == null ? null : root.querySelector('.sd-line[data-line="' + line + '"]');
          if (!spot) spot = document.getElementById("part-" + pi);
          if (!spot || !spot.scrollIntoView) return;
          spot.scrollIntoView({ behavior: "smooth", block: line == null ? "start" : "center" });
          if (line != null && spot.classList) {
            spot.classList.add("sd-line-hit");
            setTimeout(function () { spot.classList.remove("sd-line-hit"); }, 1800);
          }
        });
        return;
      }
      var a = e.target.closest("a[data-goto]");
      if (!a) return;
      e.preventDefault();
      goToStory(a.getAttribute("data-goto"));
    });

    function render(p) {
      currentId = p.id;
      if (!jaData || jaData.id !== p.id) { jaData = null; jaState = "idle"; jaWaiters = []; }
      pageData = p;
      var idx = STORY_ORDER.indexOf(p.id);
      var prev = idx > 0 ? STORY_ORDER[idx - 1] : null;
      var next = idx >= 0 && idx < STORY_ORDER.length - 1 ? STORY_ORDER[idx + 1] : null;

      var nav = p.parts.map(function (pt, i) {
        return '<a class="sd-chip" href="#part-' + i + '" data-part="' + i + '">' + esc(pt.label) + "</a>";
      }).join("");

      var partIdx = {};
      p.parts.forEach(function (pt, i) { partIdx[pt.label] = i; });

      function actorPill(name) {
        var c = SPEAKER_COLOR[name] || "";
        return '<span class="sd-actor"' + (c ? ' style="background:' + c + ";color:" + inkOn(c) + '"' : "") +
          ">" + esc(name) + "</span>";
      }
      // 「第 N 行」是全站唯一引用口径：按钮带物理行号，由 .sd-line[data-line] 精确命中
      function jumpHtml(partLabel, refText, cls) {
        var pi = partIdx[partLabel];
        if (pi == null) return '<span class="sd-ref">' + esc(refText) + "</span>";
        var n = lineNum(refText);
        return '<button type="button" class="' + (cls || "sd-ref sd-ref-btn") + '" data-part="' + pi + '"' +
          (n == null ? "" : ' data-line="' + n + '"') +
          ' title="在全文剧本中定位到 ' + esc(refText) + '">' + esc(refText) + "</button>";
      }
      function refHtml(r) {
        if (!r || !r.ref) return "";
        return jumpHtml(r.part, r.ref);
      }
      function filterBar(values) {
        return '<div class="sd-filter">' +
          '<button type="button" class="active" data-filter="all">全部</button>' +
          values.map(function (v) {
            return '<button type="button" data-filter="' + esc(v) + '">' + esc(v) + "</button>";
          }).join("") + "</div>";
      }
      function fullBlock(sec) {
        if (!sec.full || !sec.full.length) return "";
        return '<details class="sd-expand sd-full"><summary>完整分析原文</summary>' +
          sec.full.map(function (pp) { return "<p>" + richText(pp) + "</p>"; }).join("") + "</details>";
      }
      function richText(s) {
        var str = String(s == null ? "" : s);
        var out = "", last = 0, m;
        var re = /（[^（）]*）|\([^()]*\)/g;
        while ((m = re.exec(str))) {
          out += esc(str.slice(last, m.index));
          out += '<span class="sd-aside">' + esc(m[0]) + "</span>";
          last = m.index + m[0].length;
        }
        out += esc(str.slice(last));
        return out;
      }

      var secOpen = function (sec, i) {
        return '<div class="sd-sec" id="sd-sec-' + i + '" data-toc="' + esc(sec.h) + '">';
      };

      var noteHtml = p.note.map(function (sec, i) {
        if (sec.scenes && sec.scenes.length) {
          return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
            '<ol class="sd-scenes">' + sec.scenes.map(function (sc) {
              var pi = partIdx[sc.part];
              var label = sc.label || sc.part;
              // 分节名与每条「第 N 行」各自是按钮：整卡做成按钮会让行号引用无法点击
              var refs = (sc.refs || []).length
                ? '<span class="sd-scene-refs">' + sc.refs.map(function (rr) {
                    return jumpHtml(sc.part, rr);
                  }).join('<span class="sd-ref-sep"> · </span>') + "</span>"
                : "";
              var body = sc.points && sc.points.length
                ? '<span class="sd-points sd-points-inline">' + sc.points.map(function (p) {
                    return '<span class="sd-point">' + richText(p) + "</span>";
                  }).join("") + "</span>"
                : '<span class="sd-scene-text">' + richText(sc.text) + "</span>";
              return '<li class="sd-scene"' + (pi == null ? "" : ' data-part="' + pi + '"') + ">" +
                (pi == null
                  ? '<span class="sd-scene-part">' + esc(label) + "</span>"
                  : '<button type="button" class="sd-scene-part" data-part="' + pi + '"' +
                    ' title="展开全文剧本并定位到 ' + esc(sc.part) + '">' + esc(label) + "</button>") +
                '<span class="sd-scene-body">' + body + refs + "</span>" +
                "</li>";
            }).join("") + "</ol>" + fullBlock(sec) + "</div>";
        }
        if (sec.quotes && sec.quotes.length) {
          return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
            '<ul class="sd-quotes">' + sec.quotes.map(function (q) {
              return '<li class="sd-quote">' +
                '<div class="sd-quote-zh">' + esc(q.zh) + "</div>" +
                '<div class="sd-quote-ja" lang="ja">' + esc(q.ja) + "</div>" +
                '<div class="sd-quote-meta">' +
                  '<span class="sd-quote-spk" style="background:' + (SPEAKER_COLOR[q.speaker] || "") +
                    ";color:" + inkOn(SPEAKER_COLOR[q.speaker] || "#607d8b") + '">' + esc(q.speaker) + "</span>" +
                  '<span class="sd-quote-part">' + esc(q.part) + "</span>" +
                  refHtml(q) +
                "</div></li>";
            }).join("") + "</ul>" + fullBlock(sec) + "</div>";
        }
        if (sec.relations && sec.relations.length) {
          var people = [];
          sec.relations.forEach(function (r) {
            [r.from, r.to].forEach(function (nm) { if (people.indexOf(nm) < 0) people.push(nm); });
          });
          return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
            filterBar(people) +
            '<ul class="sd-relations">' + sec.relations.map(function (r) {
              var chain = actorPill(r.from) + '<span class="sd-arrow">→</span>' +
                r.stages.map(function (st) {
                  return '<span class="sd-stage">' + esc(st.label) + refHtml(st) +
                    '</span><span class="sd-arrow">→</span>';
                }).join("") + actorPill(r.to);
              var note = "";
              if (r.notePoints || r.note) {
                var nb = r.notePoints
                  ? '<ul class="sd-points">' + r.notePoints.map(function (p) {
                      return "<li>" + richText(p) + "</li>";
                    }).join("") + "</ul>"
                  : "<p>" + richText(r.note) + "</p>";
                var nrefs = (r.noteRefs || []).map(refHtml).join("");
                note = '<details class="sd-expand"><summary>关系注记</summary>' + nb +
                  (nrefs ? '<p class="sd-note-refs">' + nrefs + "</p>" : "") + "</details>";
              }
              return '<li class="sd-relation" data-tags="' + esc(r.from + " " + r.to) + '">' +
                '<div class="sd-chain">' + chain + "</div>" + note + "</li>";
            }).join("") + "</ul>" + fullBlock(sec) + "</div>";
        }
        if (sec.traits && sec.traits.length) {
          return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
            filterBar(sec.traits.map(function (t) { return t.name; })) +
            '<ul class="sd-traits">' + sec.traits.map(function (t) {
              var cell = function (label, key, ptsKey) {
                var body = t[ptsKey]
                  ? '<ul class="sd-points">' + t[ptsKey].map(function (p) {
                      return "<li>" + richText(p) + "</li>";
                    }).join("") + "</ul>"
                  : "<p>" + richText(t[key] || "") + "</p>";
                return '<div class="sd-trait-col"><div class="sd-trait-label">' + label + "</div>" + body + "</div>";
              };
              return '<li class="sd-trait" data-tags="' + esc(t.name) + '">' +
                '<div class="sd-trait-head">' + actorPill(t.name) + "</div>" +
                '<div class="sd-trait-cols">' + cell("性格底色", "from", "fromPoints") +
                  cell("本话变化", "to", "toPoints") + "</div>" +
                '<div class="sd-trait-refs">出处 ' +
                  (t.refs || []).map(refHtml).join('<span class="sd-ref-sep"> · </span>') + "</div>" +
              "</li>";
            }).join("") + "</ul>" + fullBlock(sec) + "</div>";
        }
        if (sec.motifs && sec.motifs.length) {
          return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
            filterBar(sec.motifs.map(function (m) { return m.name; })) +
            '<ul class="sd-motifs">' + sec.motifs.map(function (m) {
              return '<li class="sd-motif" data-tags="' + esc(m.name) + '">' +
                '<div class="sd-motif-name">' + esc(m.name) + "</div>" +
                '<div class="sd-chain">' + m.chain.map(function (nd) {
                  return '<span class="sd-stage">' + esc(nd.label) + refHtml(nd) + "</span>";
                }).join('<span class="sd-arrow">→</span>') + "</div>" +
                (m.notePoints || m.note
                  ? '<details class="sd-expand"><summary>伏笔说明</summary>' +
                    (m.notePoints
                      ? '<ul class="sd-points">' + m.notePoints.map(function (p) {
                          return "<li>" + richText(p) + "</li>";
                        }).join("") + "</ul>"
                      : "<p>" + richText(m.note) + "</p>") + "</details>"
                  : "") +
              "</li>";
            }).join("") + "</ul>" + fullBlock(sec) + "</div>";
        }
        if (sec.links) {
          var L = sec.links;
          var linkCard = function (dir, cls, item) {
            if (!item) return "";
            return '<a class="sd-link-card ' + cls + '" href="story-detail.html?id=' + esc(item.id) +
              '" data-goto="' + esc(item.id) + '">' +
              '<span class="sd-link-dir">' + dir + "</span>" +
              '<span class="sd-link-id">' + esc(item.id) + "</span>" +
              '<span class="sd-link-title">' + esc(item.titleZh) + "</span>" +
              '<span class="sd-link-ja">' + esc(item.titleJa) + "</span></a>";
          };
          var linkNote = function (label, text, points) {
            if (points && points.length) {
              return '<div class="sd-link-note"><strong>' + label + "</strong>" +
                '<ul class="sd-points">' + points.map(function (p) {
                  return "<li>" + richText(p) + "</li>";
                }).join("") + "</ul></div>";
            }
            if (!text) return "";
            var t = text.indexOf(label) === 0 ? text.slice(label.length).replace(/^[\s：:]+/, "") : text;
            return "<p><strong>" + label + "</strong>" + richText(t) + "</p>";
          };
          return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
            '<div class="sd-links">' + linkCard("← 上一话", "prev", L.prev) +
              linkCard("下一话 →", "next", L.next) + "</div>" +
            '<div class="sd-link-notes">' + linkNote("上承", L.up, L.upPoints) +
              linkNote("下启", L.down, L.downPoints) + "</div>" +
            fullBlock(sec) + "</div>";
        }
        var fallbackBody = sec.points && sec.points.length
          ? '<ul class="sd-points">' + sec.points.map(function (pp) {
              return "<li>" + richText(pp) + "</li>";
            }).join("") + "</ul>"
          : (sec.ps || []).map(function (pp) { return "<p>" + richText(pp) + "</p>"; }).join("");
        return secOpen(sec, i) + "<h3>" + esc(sec.h) + "</h3>" +
          fallbackBody + fullBlock(sec) + "</div>";
      }).join("");

      root.innerHTML = back +
        '<header class="sd-head">' +
          '<div class="sd-era">' + esc(p.eraLabel) + '<span class="sd-id">No.' + esc(p.id) + "</span></div>" +
          "<h1>" + esc(p.titleZh) + "</h1>" +
          '<div class="sd-ja">' + esc(p.titleJa) + "</div>" +
          '<div class="sd-meta">' +
            '<span class="tag">' + esc(p.date) + " 公开</span>" +
            '<span class="tag">' + p.sections + " 节</span>" +
            '<span class="tag">' + p.words + " 字</span>" +
            '<span class="tag">' + p.lineCount + " 句台词</span>" +
            '<a class="tag tag-src" href="' + esc(p.url) + '" target="_blank" rel="noopener">档案站原页 ↗</a>' +
          "</div>" +
        "</header>" +
        '<section class="sd-note">' +
          '<h2 class="sd-block-title">分话精读<span class="sd-block-sub">对照正文见下方展开</span></h2>' +
          noteHtml +
        "</section>" +
        '<section class="sd-script lang-' + langMode + '" id="sd-script" data-toc="' + scriptTitle() + '" data-toc-expand>' +
          '<div class="sd-progress" id="sd-progress" role="presentation"><i></i></div>' +
          '<div class="sd-script-bar">' +
            '<h2 class="sd-block-title" id="sd-script-title">' + scriptTitle() + "</h2>" +
            '<span class="sd-lang" id="sd-lang" role="group" aria-label="显示语言">' + langBarHtml() + "</span>" +
            '<button class="sd-toggle" id="sd-toggle" type="button">展开全文剧本（' + p.lineCount + " 句）</button>" +
          "</div>" +
          '<div class="sd-lang-note" id="sd-lang-note"></div>' +
          '<div class="sd-chips" id="sd-chips" hidden>' + nav + "</div>" +
          '<div id="sd-script-body" hidden>' + scriptBodyHtml(p) + "</div>" +
        "</section>" +
        '<nav class="sd-pager">' +
          (prev ? '<a href="story-detail.html?id=' + prev + '" data-goto="' + prev + '">← 上一话 ' + prev + "</a>" : "<span></span>") +
          (next ? '<a href="story-detail.html?id=' + next + '" data-goto="' + next + '">下一话 ' + next + " →</a>" : "<span></span>") +
        "</nav>";

      setPageMeta(p.titleZh + " | 蓮ノ空モール",
        "No." + p.id + " · " + p.titleJa + "｜" + p.lineCount + " 句台词，含分话精读与中日对照全文（原文按档案行号标注）。");

      var body = document.getElementById("sd-script-body");
      var chips = document.getElementById("sd-chips");
      var toggle = document.getElementById("sd-toggle");
      toggle.addEventListener("click", function () {
        if (body.hidden) { openScript(); }
        else {
          body.hidden = true; chips.hidden = true;
          toggle.textContent = "展开全文剧本（" + p.lineCount + " 句）";
          toggle.scrollIntoView({ block: "center" });
          window.dispatchEvent(new Event("site:toc"));
        }
      });
      var langEl = document.getElementById("sd-lang");
      if (langEl) langEl.addEventListener("click", function (e) {
        var b = e.target.closest ? e.target.closest("button[data-lang]") : null;
        if (!b || !b.getAttribute) return;
        var v = b.getAttribute("data-lang");
        if (v) setLang(v);
      });
      chips.addEventListener("click", function (e) {
        var a = e.target.closest(".sd-chip");
        if (!a) return;
        e.preventDefault();
        openScript();
        var t = document.getElementById("part-" + a.getAttribute("data-part"));
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      var scenesEl = root.querySelector(".sd-scenes");
      if (scenesEl) scenesEl.addEventListener("click", function (e) {
        if (e.target.closest(".sd-ref-btn")) return; // 行号引用交给 root 的委托处理，避免二次跳转
        var btn = e.target.closest(".sd-scene-part");
        if (!btn || !btn.getAttribute("data-part")) return;
        openScript();
        var t = document.getElementById("part-" + btn.getAttribute("data-part"));
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });

      var pagerEl = root.querySelector(".sd-pager");
      if (pagerEl) pagerEl.addEventListener("click", function (e) {
        var a = e.target.closest("a[data-goto]");
        if (!a) return;
        e.preventDefault();
        goToStory(a.getAttribute("data-goto"));
        if (e.stopPropagation) e.stopPropagation();
      });

      var partMatch = /[?&]part=(\d+)/.exec(location.search || "") ||
        /^#part-(\d+)$/.exec(location.hash || "");
      var lineMatch = /[?&]line=(\d+)/.exec(location.search || "");
      if (partMatch || lineMatch) {
        openScript();
        // 行号在 js/stories-ja/ 里，必须等它到位再定位，否则只能退回分节头
        ensureJa(function () {
          setTimeout(function () {
            var spot = lineMatch ? root.querySelector('.sd-line[data-line="' + lineMatch[1] + '"]') : null;
            if (!spot && partMatch) spot = document.getElementById("part-" + partMatch[1]);
            if (!spot || !spot.scrollIntoView) return;
            // 深链要一步到位：html 的 scroll-behavior:smooth 会接管 auto，后台标签里平滑滚动还不推进
            spot.scrollIntoView({ behavior: "instant", block: lineMatch ? "center" : "start" });
            if (lineMatch && spot.classList) {
              spot.classList.add("sd-line-hit");
              setTimeout(function () { spot.classList.remove("sd-line-hit"); }, 1800);
            }
          }, 60);
        });
      }
      window.dispatchEvent(new Event("site:toc"));
    }

    var sc = document.createElement("script");
    sc.src = "js/stories/" + id + ".js";
    sc.onload = function () {
      if (window.STORY_PAGE && window.STORY_PAGE.id === id) render(window.STORY_PAGE);
      else loadFail(id);
    };
    sc.onerror = function () { loadFail(id); };
    document.body.appendChild(sc);
  }

  /* ---------- 音乐播放子页（music-detail.html?id=xx） ---------- */
  function initMusicDetail() {
    var root = document.getElementById("music-detail-root");
    if (!root) return;
    var data = Array.isArray(window.MUSIC_DATA) ? window.MUSIC_DATA : [];
    var FILES = window.MUSIC_FILES || {};
    var back = '<a class="sd-back" href="music.html">← 返回音乐作品</a>';

    var m = /[?&]id=([^&]+)/.exec(location.search || "");
    var id = m ? decodeURIComponent(m[1]) : "";
    var entry = null;
    for (var i = 0; i < data.length; i++) if (data[i].id === id) { entry = data[i]; break; }
    if (!entry) {
      root.innerHTML = back +
        '<div class="empty-hint"><div class="big">♪</div>未找到对应发行' +
        (id ? "（id=" + esc(id) + "）" : "") + "，请从音乐作品页点击卡片进入。</div>";
      return;
    }

    function fmtTime(sec) {
      if (!isFinite(sec) || sec < 0) return "--:--";
      var mm = Math.floor(sec / 60), ss = Math.floor(sec % 60);
      return mm + ":" + (ss < 10 ? "0" : "") + ss;
    }

    var tracks = entry.tracks || [];
    var audioFiles = FILES[entry.id] || [];
    var playable = [];
    for (i = 0; i < tracks.length; i++) if (audioFiles[i]) playable.push(i);

    setPageMeta(entry.titleJa + " | 蓮ノ空モール",
      (entry.titleZh ? entry.titleZh + "｜" : "") + entry.date + " 发售 · " + entry.cat + " · 全 " + tracks.length + " 曲");
    var tk = entry.teams.length === 1 ? teamKey(entry.teams[0]) : "gen";

    /* 当前曲信息面板（大封面 / 碟名 / 品番 / 演唱小队） */
    var panelHTML =
      '<div class="md-panel reveal" id="md-info" data-toc="发行信息">' +
        '<div class="md-cover cover av-' + tk + '">' +
          '<span class="note">♪</span>' +
          coverImg(entry.id, entry.titleJa) +
          '<span class="rel-no">' + esc(entry.no) + "</span>" +
        "</div>" +
        '<div class="md-info">' +
          '<div class="md-cat">' + esc(entry.cat) + "</div>" +
          "<h1>" + esc(entry.titleJa) + "</h1>" +
          (entry.titleZh ? '<div class="title-zh">' + esc(entry.titleZh) + "</div>" : "") +
          '<div class="md-teams">' + entry.teams.map(teamChip).join("") + "</div>" +
          '<div class="md-meta">' + esc(entry.dateLabel || entry.date + " 发售") + " ｜ " + esc(entry.catNo) + "</div>" +
          (entry.note ? '<div class="note-text">' + esc(entry.note) + "</div>" : "") +
        "</div>" +
      "</div>";

    /* 播放条 */
    var playerHTML = playable.length
      ? '<div class="md-player" id="md-player" data-toc="播放器">' +
          '<div class="md-now">' +
            '<div class="md-now-t" id="md-now-t">点击下方列表或 ▶ 开始播放</div>' +
            '<div class="md-now-sub" id="md-now-sub"></div>' +
          "</div>" +
          '<div class="md-seek">' +
            '<span class="md-time" id="md-cur">0:00</span>' +
            '<input type="range" class="md-bar" id="md-bar" min="0" max="1000" value="0" step="1" aria-label="播放进度">' +
            '<span class="md-time" id="md-dur">--:--</span>' +
          "</div>" +
          '<div class="md-controls">' +
            '<button type="button" class="md-pill" id="md-mode" title="切换循环模式">列表循环</button>' +
            '<button type="button" class="md-btn" id="md-prev" aria-label="上一曲">«</button>' +
            '<button type="button" class="md-btn md-play" id="md-play" aria-label="播放">▶︎</button>' +
            '<button type="button" class="md-btn" id="md-next" aria-label="下一曲">»</button>' +
            '<div class="md-vol">' +
              '<button type="button" class="md-pill" id="md-mute" aria-label="静音开关">静音</button>' +
              '<input type="range" class="md-bar" id="md-vol" min="0" max="100" value="10" step="1" aria-label="音量">' +
            "</div>" +
          "</div>" +
        "</div>"
      : '<div class="empty-hint md-noaudio"><div class="big">♪</div>该发行暂无本地音频，曲目清单如下。</div>';

    /* 播放列表（无音频的曲目置灰禁用） */
    var listHTML = tracks.map(function (t, n) {
      var has = !!audioFiles[n];
      return '<li class="md-track' + (has ? "" : " disabled") + '" data-i="' + n + '"' +
          (has ? "" : ' title="暂无本地音频，不可播放"') + ">" +
        '<span class="md-no">' + esc(t.no != null ? t.no : n + 1) + "</span>" +
        '<span class="md-t">' + esc(t.t) + (t.disc ? "<em>Disc " + esc(t.disc) + "</em>" : "") + "</span>" +
        teamChip(t.by || entry.teams[0]) +
        (t.orig ? '<span class="md-orig">原唱：' + esc(t.orig) + (t.date ? " · " + esc(t.date) + " 实装" : "") + "</span>" : "") +
        '<span class="md-dur">' + (t.ms ? fmtTime(t.ms / 1000) : "--:--") + "</span>" +
        '<span class="md-state" aria-hidden="true">▶︎</span>' +
      "</li>";
    }).join("");

    var entryIdx = data.indexOf(entry);
    var prevRel = entryIdx > 0 ? data[entryIdx - 1] : null;
    var nextRel = entryIdx >= 0 && entryIdx < data.length - 1 ? data[entryIdx + 1] : null;
    root.innerHTML = back + panelHTML + playerHTML +
      '<section class="md-list-sec" id="md-tracks" data-toc="曲目列表">' +
        '<h2 class="sd-block-title">播放列表<span class="sd-block-sub">' +
          playable.length + " / " + tracks.length + " 曲有本地音频</span></h2>" +
        '<ol class="md-list" id="md-list">' + listHTML + "</ol>" +
      "</section>" +
      '<nav class="sd-pager md-pager">' +
        (prevRel ? '<a href="music-detail.html?id=' + encodeURIComponent(prevRel.id) + '">← 上一张 · ' + esc(prevRel.titleJa) + "</a>" : "<span></span>") +
        (nextRel ? '<a href="music-detail.html?id=' + encodeURIComponent(nextRel.id) + '">' + esc(nextRel.titleJa) + " · 下一张 →</a>" : "<span></span>") +
      "</nav>";
    initReveal();

    var rows = root.querySelectorAll(".md-track");
    var trackMatch = /[?&]track=(\d+)/.exec(location.search || "");
    if (trackMatch) {
      var trackNo = parseInt(trackMatch[1], 10);
      if (trackNo >= 0 && trackNo < rows.length) {
        rows[trackNo].classList.add("md-track-hit");
        if (rows[trackNo].scrollIntoView) rows[trackNo].scrollIntoView({ block: "center" });
        setTimeout(function () { rows[trackNo].classList.remove("md-track-hit"); }, 3200);
      }
    }

    if (!playable.length) return;

    /* ---------- 播放器逻辑 ---------- */
    var audio = new Audio();
    audio.preload = "none";
    audio.volume = 0.1;

    var MODES = ["list", "one", "shuffle"];
    var MODE_LABEL = { list: "列表循环", one: "单曲循环", shuffle: "随机播放" };
    var cur = -1, modeIdx = 0, dragging = false;

    var elPlay = document.getElementById("md-play");
    var elPrev = document.getElementById("md-prev");
    var elNext = document.getElementById("md-next");
    var elMode = document.getElementById("md-mode");
    var elMute = document.getElementById("md-mute");
    var elBar = document.getElementById("md-bar");
    var elVol = document.getElementById("md-vol");
    var elCur = document.getElementById("md-cur");
    var elDur = document.getElementById("md-dur");
    var elNowT = document.getElementById("md-now-t");
    var elNowSub = document.getElementById("md-now-sub");

    function load(n, autoplay) {
      if (n < 0 || !audioFiles[n]) return;
      cur = n;
      audio.src = "music_source/" + encodeURIComponent(audioFiles[n]);
      var t = tracks[n];
      elNowT.textContent = t.t;
      elNowSub.innerHTML = teamChip(t.by || entry.teams[0]) +
        (t.orig ? '<span class="md-orig">原唱：' + esc(t.orig) + "</span>" : "");
      elBar.value = 0;
      paintBar(elBar);
      elCur.textContent = "0:00";
      elDur.textContent = t.ms ? fmtTime(t.ms / 1000) : "--:--";
      for (var k = 0; k < rows.length; k++) rows[k].classList.toggle("playing", k === n);
      if (autoplay) {
        audio.play().catch(function () { /* file:// 下浏览器拒绝时保持静默 */ });
        if (rows[n].scrollIntoView) rows[n].scrollIntoView({ block: "nearest" });
      }
    }

    function stepIdx(dir) {
      if (MODES[modeIdx] === "shuffle") {
        if (playable.length === 1) return playable[0];
        var p;
        do { p = playable[Math.floor(Math.random() * playable.length)]; } while (p === cur);
        return p;
      }
      var at = playable.indexOf(cur);
      if (at < 0) return dir > 0 ? playable[0] : playable[playable.length - 1];
      return playable[(at + dir + playable.length) % playable.length];
    }

    elPlay.addEventListener("click", function () {
      if (cur < 0) { load(playable[0], true); return; }
      if (audio.paused) audio.play().catch(function () {});
      else audio.pause();
    });
    elPrev.addEventListener("click", function () { load(stepIdx(-1), true); });
    elNext.addEventListener("click", function () { load(stepIdx(1), true); });
    elMode.addEventListener("click", function () {
      modeIdx = (modeIdx + 1) % MODES.length;
      elMode.textContent = MODE_LABEL[MODES[modeIdx]];
    });
    elMute.addEventListener("click", function () {
      audio.muted = !audio.muted;
      elMute.classList.toggle("active", audio.muted);
    });
    elVol.addEventListener("input", function () {
      audio.volume = elVol.value / 100;
      paintBar(elVol);
      if (audio.volume > 0 && audio.muted) { audio.muted = false; elMute.classList.remove("active"); }
    });
    paintBar(elVol);

    // 进度拖拽：input 期间只更新时间标签，松手（change）再跳转
    function paintBar(el) { el.style.setProperty("--fill", (el.value / el.max * 100) + "%"); }
    elBar.addEventListener("input", function () {
      dragging = true;
      paintBar(elBar);
      if (isFinite(audio.duration)) elCur.textContent = fmtTime(elBar.value / 1000 * audio.duration);
    });
    elBar.addEventListener("change", function () {
      if (isFinite(audio.duration)) audio.currentTime = elBar.value / 1000 * audio.duration;
      dragging = false;
    });
    audio.addEventListener("timeupdate", function () {
      if (dragging || !isFinite(audio.duration)) return;
      elBar.value = Math.round(audio.currentTime / audio.duration * 1000);
      paintBar(elBar);
      elCur.textContent = fmtTime(audio.currentTime);
      elDur.textContent = fmtTime(audio.duration);
    });
    audio.addEventListener("play", function () {
      elPlay.textContent = "❙❙";
      elPlay.setAttribute("aria-label", "暂停");
    });
    audio.addEventListener("pause", function () {
      elPlay.textContent = "▶︎";
      elPlay.setAttribute("aria-label", "播放");
    });
    audio.addEventListener("ended", function () {
      if (MODES[modeIdx] === "one") {
        audio.currentTime = 0;
        audio.play().catch(function () {});
        return;
      }
      load(stepIdx(1), true);
    });
    audio.addEventListener("error", function () {
      if (cur >= 0) elNowT.textContent = tracks[cur].t + "（音频加载失败）";
      elPlay.textContent = "▶︎";
    });

    document.getElementById("md-list").addEventListener("click", function (e) {
      var row = e.target.closest(".md-track");
      if (!row || row.classList.contains("disabled")) return;
      var n = parseInt(row.getAttribute("data-i"), 10);
      if (n === cur) {
        if (audio.paused) audio.play().catch(function () {});
        else audio.pause();
        return;
      }
      load(n, true);
    });
  }

  /* ---------- 启动 ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initImageStates();
    initNav();
    initCarousel();
    initCharactersPage();
    initMusicPage();
    initMusicDetail();
    initStoryPage();
    initStoryDetail();
    initReveal();
  });
})();
