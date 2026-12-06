// 生成 js/analytics-data.js：从剧情与角色数据聚合可视化所需的全部统计。
// 运行：node tools/build-analytics.mjs
import fs from "fs";
import path from "path";
import vm from "vm";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");

function loadWindow(file) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read(file), ctx);
  return ctx.window;
}

const characters = loadWindow("js/characters-data.js").CHARACTERS_DATA || [];
const storyHtml = read("story.html");
const storyMeta = JSON.parse(storyHtml.match(/<script type="application\/json" id="story-data">([\s\S]*?)<\/script>/)[1]);

// 剧本内说话人短名 → 角色 id
const ALIASES = {
  kaho: ["花帆", "日野下花帆", "日野下", "かほ", "カホ", "花ちゃん"],
  sayaka: ["さやか", "村野さやか", "村野", "さや"],
  kozue: ["梢", "乙宗梢", "乙宗", "こずえ", "こず", "こずたん", "こずこず"],
  tsuzuri: ["綴理", "夕霧綴理", "夕霧", "つづり", "ツヅリ", "つづたん", "つづパイセン", "つづパイ", "つづりん"],
  rurino: ["瑠璃乃", "大沢瑠璃乃", "大沢", "るり", "ルリ", "るりの", "ルリノ"],
  megumi: ["慈", "藤島慈", "藤島", "ふじしまめぐみ", "めぐ", "メグ", "めぐみ", "メグミ"],
  ginko: ["吟子", "百生吟子", "百生", "ぎんこ", "ギンコ", "ぎん"],
  kosuzu: ["小鈴", "徒町小鈴", "徒町", "こすず", "すず"],
  hime: ["姫芽", "姬芽", "安養寺姫芽", "安養寺", "ひめ", "ひめっち"],
  seras: ["セラス", "セラス・柳田・リリエンフェルト", "セラス·柳田·リリエンフェルト", "セラス・リリエンフェルト", "せっちゃん", "せらりん"],
  izumi: ["泉", "桂城泉", "桂城", "いずみ", "いずみん"],
  sachi: ["沙知", "大賀美沙知", "大賀美", "さち", "さっちゃん"]
};
const aliasMap = {};
Object.keys(ALIASES).forEach(id => {
  ALIASES[id].forEach(name => { aliasMap[name] = id; });
});

// 同一名字的不同书写统一成一个词条；带尾缀的称呼、固定昵称不在此合并
const CANON = {
  kaho: { "かほ": "花帆", "カホ": "花帆" },
  kozue: { "こずえ": "梢" },
  tsuzuri: { "つづり": "綴理", "ツヅリ": "綴理" },
  rurino: { "るりの": "瑠璃乃", "ルリノ": "瑠璃乃", "ルリ": "るり" },
  megumi: { "めぐみ": "慈", "メグミ": "慈", "ふじしまめぐみ": "藤島慈", "メグ": "めぐ" },
  ginko: { "ぎんこ": "吟子", "ギンコ": "吟子", "ギン": "ぎん" },
  kosuzu: { "こすず": "小鈴" },
  hime: { "ひめ": "姫芽", "姬芽": "姫芽" },
  izumi: { "いずみ": "泉" },
  sachi: { "さち": "沙知" }
};

const chars = {};
characters.forEach(c => {
  chars[c.id] = {
    id: c.id,
    name: c.name,
    nameJa: c.nameJa,
    team: c.team,
    color: c.color,
    generation: c.generation,
    totalLines: 0,
    eras: { "103期": 0, "104期": 0, "105期": 0, "特别篇": 0 },
    chapters: {},
    topPartners: []
  };
});

const stories = [];
const pairCounts = {};
const turnCounts = {};
const addressCounts = {};

const THEME_TERMS = {
  bloom: ["花咲きたい", "花咲く", "花咲", "开花", "花开", "绽放", "花朵"],
  sakura: ["樱花", "桜"],
  promise: ["约定", "約束", "传承", "伝承", "继承", "交棒", "接力"],
  smile: ["笑容", "笑顔", "笑"],
  dream: ["梦想", "夢", "梦", "未来"],
  anxiety: ["迷茫", "不安", "害怕", "担心", "焦虑", "恐惧", "迷惘"],
  stage: ["舞台", "演出", "配信", "Live", "LIVE", "演唱会"],
  bond: ["大家", "みんな", "一起", "伙伴", "同伴"],
  graduation: ["毕业", "卒業"]
};
const THEME_LABEL = {
  bloom: "花・绽放",
  sakura: "桜・春",
  promise: "约定・传承",
  smile: "笑容",
  dream: "梦・未来",
  anxiety: "迷惘・不安",
  stage: "舞台・演出",
  bond: "大家・一起",
  graduation: "毕业"
};
const THEME_COLOR = {
  bloom: "#f8b500",
  sakura: "#ef8fae",
  promise: "#8f7ad6",
  smile: "#e7609e",
  dream: "#5aa8cc",
  anxiety: "#7d8a97",
  stage: "#d9ad4e",
  bond: "#68be8d",
  graduation: "#9d8de2"
};
function escapeReg(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function makeRe(terms) {
  return new RegExp(terms.slice().sort((a, b) => b.length - a.length).map(escapeReg).join("|"), "gi");
}
const themeRe = {};
Object.keys(THEME_TERMS).forEach(id => { themeRe[id] = makeRe(THEME_TERMS[id]); });

const EMOTION_TERMS = {
  joy: ["开心", "高兴", "快乐", "笑", "喜欢", "笑顔", "笑容", "欢呼", "太好了", "好棒", "幸福", "温暖"],
  tension: ["紧张", "害怕", "不安", "担心", "焦虑", "冲突", "生气", "愤怒", "不行", "来不及", "焦躁", "压力", "不开心"],
  sadness: ["悲伤", "难过", "哭", "眼泪", "寂寞", "孤独", "失落", "告别", "对不起", "再见", "舍不得"],
  hope: ["希望", "期待", "相信", "一定", "加油", "未来", "梦想", "向前", "前进", "绽放"],
  confusion: ["迷茫", "不知道", "为什么", "怎么办", "迷惑", "犹豫", "纠结"]
};
const EMOTION_LABEL = { joy: "喜悦", tension: "紧张", sadness: "悲伤", hope: "希望", confusion: "迷惘" };
const EMOTION_COLOR = { joy: "#e7609e", tension: "#d9534f", sadness: "#5383c3", hope: "#d9ad4e", confusion: "#7d8a97" };
const emotionRe = {};
Object.keys(EMOTION_TERMS).forEach(id => { emotionRe[id] = makeRe(EMOTION_TERMS[id]); });

function countMatches(text, re) {
  const m = text.match(re);
  return m ? m.length : 0;
}

const addressAliasList = {};
Object.keys(ALIASES).forEach(id => {
  addressAliasList[id] = ALIASES[id].slice().sort((a, b) => b.length - a.length);
});
const addressSuffix = "(ちゃん先輩|ちゃんせんぱい|ちゃんセンパイ|大先輩|大センパイ|大せんぱい|センパイ|せんぱい|先輩|パイセン|パイ|さま|様|センパ|さん|さーん|ちゃん|っち|部長|先生|ちん)";
const ALIAS_BLOCK = {
  "慈": /慈悲|慈善|慈愛|慈爱|慈し|慈母|慈父|慈恩|慈雨/,
  "梢": /发梢|髮梢|末梢|枝梢|樹梢|树梢|梢頭|梢头|眉梢|眼梢|柳梢|松梢/,
  "泉": /温泉|溫泉|泉質|泉质|源泉|噴泉|喷泉|冷泉|熱泉|热泉|鉱泉|矿泉|炭酸泉|泉水|泉眼|清泉|山泉|湯泉|汤泉|泉源/,
  "ぎん": /おぎん/
};
const addressRe = {};
Object.keys(addressAliasList).forEach(id => {
  addressRe[id] = new RegExp("(" + addressAliasList[id].map(escapeReg).join("|") + ")" + addressSuffix + "?", "g");
});
function suffixCat(suffix) {
  if (!suffix) return "爱称";
  if (/ちゃん|ちん|りん|っち|さま|様/.test(suffix)) return "爱称";
  if (/先輩|せんぱい|センパイ|さん|さーん|部長|先生/.test(suffix)) return "敬称";
  if (/パイセン|パイ/.test(suffix)) return "爱称";
  return "爱称";
}
function addressCat(alias, suffix) {
  if (suffix) return suffixCat(suffix);
  const tail = alias.match(/(さん|さーん|ちゃん|ちん|っち|りん|たん|センパイ|せんぱい|先輩|パイセン|パイ|さま|様|部長|先生|ん)$/);
  return tail ? suffixCat(tail[0]) : "直呼";
}

const ECHO_MOTIFS = [
  { id: "bloom", label: "花・绽放", terms: THEME_TERMS.bloom, color: "#f8b500" },
  { id: "sakura", label: "桜・春", terms: THEME_TERMS.sakura, color: "#ef8fae" },
  { id: "dream", label: "梦・未来", terms: THEME_TERMS.dream, color: "#5aa8cc" },
  { id: "promise", label: "约定・传承", terms: THEME_TERMS.promise, color: "#8f7ad6" },
  { id: "bond", label: "大家・一起", terms: THEME_TERMS.bond, color: "#68be8d" }
];

storyMeta.forEach((meta, storyIndex) => {
  const page = loadWindow("js/stories/" + meta.id + ".js").STORY_PAGE;
  const speakerCounts = {};
  const themeCounts = {};
  let lineCount = 0;
  let totalChars = 0;
  let monologueCount = 0;
  const emotionByPart = [];

  (page.parts || []).forEach((part, partIndex) => {
    const present = {};
    let lastSpeaker = null;
    const partEmotion = { joy: 0, tension: 0, sadness: 0, hope: 0, confusion: 0 };
    let partLines = 0;

    (part.lines || []).forEach(line => {
      lineCount++;
      partLines++;
      const raw = String(line[0] || "");
      const text = String(line[1] || "");
      totalChars += text.replace(/\s/g, "").length;

      const names = raw.split(/[＆&]/).map(s => s.trim()).filter(Boolean);
      const ids = [];
      names.forEach(name => {
        const id = aliasMap[name];
        if (id && ids.indexOf(id) < 0) ids.push(id);
      });

      if (!ids.length) {
        if (raw !== "全員") monologueCount++;
        lastSpeaker = null;
      } else if (ids.length === 1) {
        const id = ids[0];
        if (lastSpeaker && lastSpeaker !== id) {
          const key = lastSpeaker + "|" + id;
          turnCounts[key] = turnCounts[key] || { a: lastSpeaker, b: id, count: 0, eras: {} };
          turnCounts[key].count++;
          turnCounts[key].eras[meta.era] = (turnCounts[key].eras[meta.era] || 0) + 1;
        }
        lastSpeaker = id;
      } else {
        lastSpeaker = null;
      }

      ids.forEach(id => {
        speakerCounts[id] = (speakerCounts[id] || 0) + 1;
        chars[id].totalLines++;
        chars[id].eras[meta.era] = (chars[id].eras[meta.era] || 0) + 1;
        chars[id].chapters[meta.id] = (chars[id].chapters[meta.id] || 0) + 1;
        present[id] = true;
      });

      Object.keys(THEME_TERMS).forEach(id => {
        themeCounts[id] = (themeCounts[id] || 0) + countMatches(text, themeRe[id]);
      });

      const emotionText = text.replace(/不开心/g, "难过").replace(/不高兴/g, "难过");
      Object.keys(EMOTION_TERMS).forEach(id => {
        partEmotion[id] += countMatches(emotionText, emotionRe[id]);
      });

      if (ids.length === 1) {
        const speaker = ids[0];
        Object.keys(addressRe).forEach(target => {
          if (target === speaker) return;
          const re = addressRe[target];
          re.lastIndex = 0;
          let m;
          while ((m = re.exec(text))) {
            const alias = m[1];
            const suffix = m[2] || "";
            const around = text.slice(Math.max(0, m.index - 2), m.index + m[0].length + 2);
            if (/るりめぐ|めぐるり|ルリメグ|メグルリ/.test(around)) continue;
            const block = ALIAS_BLOCK[alias];
            if (block && block.test(around)) continue;
            const cat = addressCat(alias, suffix);
            const canon = CANON[target] && CANON[target][alias];
            const term = (canon || alias) + suffix;
            const key = speaker + "|" + target;
            addressCounts[key] = addressCounts[key] || {
              a: speaker, b: target, count: 0, honorific: 0, terms: {}, eras: {}
            };
            const rec = addressCounts[key];
            rec.count++;
            if (cat === "敬称") rec.honorific++;
            rec.terms[term] = (rec.terms[term] || 0) + 1;
            if (!rec.eras[meta.era]) rec.eras[meta.era] = { count: 0, honorific: 0 };
            rec.eras[meta.era].count++;
            if (cat === "敬称") rec.eras[meta.era].honorific++;
          }
        });
      }
    });

    const ids = Object.keys(present).sort();
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = ids[i] + "|" + ids[j];
        pairCounts[key] = pairCounts[key] || { a: ids[i], b: ids[j], count: 0, eras: {} };
        pairCounts[key].count++;
        pairCounts[key].eras[meta.era] = (pairCounts[key].eras[meta.era] || 0) + 1;
      }
    }

    emotionByPart.push({
      part: part.label || "Part " + (partIndex + 1),
      lines: partLines,
      emotions: partEmotion
    });
  });

  const themeTotal = Object.keys(themeCounts).reduce((n, k) => n + (themeCounts[k] || 0), 0);
  const themeShare = {};
  Object.keys(THEME_TERMS).forEach(id => {
    themeShare[id] = themeTotal ? (themeCounts[id] || 0) / themeTotal : 0;
  });

  stories.push({
    id: meta.id,
    index: storyIndex,
    era: meta.era,
    date: meta.date,
    titleZh: meta.titleZh,
    titleJa: meta.titleJa,
    words: meta.words,
    sections: meta.sections,
    lineCount,
    speakers: speakerCounts,
    themes: themeCounts,
    themeTotal,
    themeShare,
    emotionByPart,
    avgLineLen: lineCount ? totalChars / lineCount : 0,
    monologueRatio: lineCount ? monologueCount / lineCount : 0
  });
});

const storyById = {};
stories.forEach(s => { storyById[s.id] = s; });

const cooccurrence = Object.keys(pairCounts).map(key => pairCounts[key]).sort((x, y) => y.count - x.count);
const turns = Object.keys(turnCounts).map(key => turnCounts[key]).sort((x, y) => y.count - x.count);
const addresses = Object.keys(addressCounts).map(key => {
  const rec = addressCounts[key];
  return {
    a: rec.a,
    b: rec.b,
    count: rec.count,
    honorific: rec.honorific,
    terms: Object.keys(rec.terms).map(term => ({ term, count: rec.terms[term] }))
      .sort((x, y) => y.count - x.count),
    eras: rec.eras
  };
}).sort((x, y) => y.count - x.count);

Object.keys(chars).forEach(id => {
  chars[id].topPartners = cooccurrence
    .filter(p => p.a === id || p.b === id)
    .slice(0, 5)
    .map(p => ({ id: p.a === id ? p.b : p.a, count: p.count }));
});

/* 叙事特征 PCA：主题构成 + 说话人构成 + 情绪 + 结构 */
function pca2(rows) {
  const n = rows.length, m = rows[0].length;
  const mean = Array(m).fill(0);
  rows.forEach(r => r.forEach((v, j) => { mean[j] += v / n; }));
  const X = rows.map(r => r.map((v, j) => v - mean[j]));

  const C = Array.from({ length: m }, () => Array(m).fill(0));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) {
      let s = 0;
      for (let k = 0; k < n; k++) s += X[k][i] * X[k][j];
      C[i][j] = s / (n - 1);
    }
  }

  function eigen(M) {
    let v = Array.from({ length: m }, (_, i) => Math.sin((i + 1) * 12.9898) * 0.5 + 0.1);
    for (let iter = 0; iter < 240; iter++) {
      const w = Array(m).fill(0);
      for (let i = 0; i < m; i++) {
        let s = 0;
        for (let j = 0; j < m; j++) s += M[i][j] * v[j];
        w[i] = s;
      }
      const norm = Math.sqrt(w.reduce((a, b) => a + b * b, 0)) || 1;
      v = w.map(x => x / norm);
    }
    let lambda = 0;
    for (let i = 0; i < m; i++) {
      let s = 0;
      for (let j = 0; j < m; j++) s += M[i][j] * v[j];
      lambda += v[i] * s;
    }
    return { v, lambda };
  }

  const e1 = eigen(C);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) C[i][j] -= e1.lambda * e1.v[i] * e1.v[j];
  }
  const e2 = eigen(C);

  const s1 = X.map(row => row.reduce((s, v, i) => s + v * e1.v[i], 0));
  const s2 = X.map(row => row.reduce((s, v, i) => s + v * e2.v[i], 0));

  let corr = 0;
  for (let i = 0; i < n; i++) corr += (i - (n - 1) / 2) * s1[i];
  const sign = corr < 0 ? -1 : 1;

  function scale(arr) {
    const min = Math.min.apply(null, arr), max = Math.max.apply(null, arr);
    return arr.map(v => (max === min ? 50 : (v - min) / (max - min) * 100));
  }
  return { x: scale(s1.map(v => v * sign)), y: scale(s2) };
}

const featureIds = Object.keys(THEME_TERMS);
const pcaRows = stories.map(s => {
  const row = featureIds.map(id => s.themeShare[id] || 0);
  Object.keys(chars).forEach(id => {
    row.push(s.lineCount ? (s.speakers[id] || 0) / s.lineCount : 0);
  });
  Object.keys(EMOTION_TERMS).forEach(id => {
    const total = s.emotionByPart.reduce((n, p) => n + (p.emotions[id] || 0), 0);
    row.push(s.lineCount ? total / s.lineCount : 0);
  });
  row.push(Math.log(s.lineCount || 1));
  row.push(Math.log(s.words || s.lineCount * 18 || 1));
  row.push(s.sections || 0);
  row.push(s.avgLineLen || 0);
  row.push(s.monologueRatio || 0);
  return row;
});
const pca = pca2(pcaRows);
stories.forEach((s, i) => {
  s.x = pca.x[i];
  s.y = pca.y[i];
});

/* 母题回声链 */
const echoes = [];
ECHO_MOTIFS.forEach(motif => {
  const chapters = stories.filter(s => (s.themes[motif.id] || 0) > 0);
  if (chapters.length < 3) return;
  const first = chapters[0];
  const last = chapters[chapters.length - 1];
  const byCount = chapters.slice().sort((a, b) => (b.themes[motif.id] || 0) - (a.themes[motif.id] || 0));
  let peak = byCount.find(s => s !== first && s !== last);
  if (!peak) peak = byCount[0];
  const nodes = [first, peak, last].filter((s, i, arr) => arr.indexOf(s) === i).sort((a, b) => a.index - b.index);
  if (nodes.length < 3) return;

  function pickLine(story) {
    const lines = [];
    (loadWindow("js/stories/" + story.id + ".js").STORY_PAGE.parts || []).forEach((part, partIndex) => {
      (part.lines || []).forEach(line => {
        const text = String(line[1] || "");
        if (!motif.terms.some(t => text.includes(t))) return;
        const clean = text.replace(/\s/g, "");
        if (clean.length < 10 || clean.length > 46) return;
        if (!aliasMap[String(line[0] || "").split(/[＆&]/)[0].trim()]) return;
        lines.push({
          chapter: story.id,
          chapterIndex: story.index,
          era: story.era,
          speaker: String(line[0]).split(/[＆&]/)[0].trim(),
          speakerId: aliasMap[String(line[0]).split(/[＆&]/)[0].trim()],
          text,
          part: part.label || "Part " + (partIndex + 1),
          themeCount: story.themes[motif.id] || 0
        });
      });
    });
    if (!lines.length) return null;
    lines.sort((a, b) => Math.abs(a.text.length - 24) - Math.abs(b.text.length - 24));
    return lines[0];
  }

  const nodeDetails = nodes.map(s => pickLine(s)).filter(Boolean);
  if (nodeDetails.length < 3) return;
  echoes.push({
    id: motif.id,
    label: motif.label,
    color: motif.color,
    nodes: nodeDetails,
    arcs: nodeDetails.slice(1).map((node, i) => ({
      from: nodeDetails[i].chapter,
      to: node.chapter
    }))
  });
});

/* 小队桥接 */
const BRIDGE_EXCLUDE = ["原三队兼任"];
const teamList = [];
characters.forEach(c => {
  if (BRIDGE_EXCLUDE.indexOf(c.team) < 0 && teamList.indexOf(c.team) < 0) teamList.push(c.team);
});
const teamMatrix = {};
teamList.forEach(a => {
  teamList.forEach(b => {
    if (a !== b) teamMatrix[a + "|" + b] = { a, b, count: 0, eras: {} };
  });
});
const bridgeChars = {};
Object.keys(chars).forEach(id => {
  if (teamList.indexOf(chars[id].team) < 0) return;
  bridgeChars[id] = { id, count: 0, eras: {}, partners: {} };
});
turns.forEach(turn => {
  const ta = chars[turn.a] && chars[turn.a].team;
  const tb = chars[turn.b] && chars[turn.b].team;
  if (!ta || !tb || ta === tb) return;
  if (teamList.indexOf(ta) < 0 || teamList.indexOf(tb) < 0) return;
  const key = ta + "|" + tb;
  if (teamMatrix[key]) {
    teamMatrix[key].count += turn.count;
    Object.keys(turn.eras).forEach(era => {
      teamMatrix[key].eras[era] = (teamMatrix[key].eras[era] || 0) + turn.eras[era];
    });
  }
  [turn.a, turn.b].forEach((id, i) => {
    const other = i === 0 ? turn.b : turn.a;
    bridgeChars[id].count += turn.count;
    Object.keys(turn.eras).forEach(era => {
      bridgeChars[id].eras[era] = (bridgeChars[id].eras[era] || 0) + turn.eras[era];
    });
    bridgeChars[id].partners[other] = (bridgeChars[id].partners[other] || 0) + turn.count;
  });
});

const data = {
  totals: {
    stories: stories.length,
    lines: stories.reduce((n, s) => n + s.lineCount, 0),
    words: stories.reduce((n, s) => n + (s.words || 0), 0),
    sections: stories.reduce((n, s) => n + (s.sections || 0), 0),
    characters: characters.length
  },
  characters: characters.map(c => chars[c.id]),
  stories,
  cooccurrence,
  turns,
  addresses,
  echoes,
  teamBridges: {
    teams: teamList,
    matrix: Object.keys(teamMatrix).map(k => teamMatrix[k]).filter(x => x.count > 0),
    characters: Object.keys(bridgeChars).map(k => bridgeChars[k]).sort((a, b) => b.count - a.count)
  },
  themes: Object.keys(THEME_TERMS).map(id => ({
    id, label: THEME_LABEL[id], color: THEME_COLOR[id]
  })),
  emotions: Object.keys(EMOTION_TERMS).map(id => ({
    id, label: EMOTION_LABEL[id], color: EMOTION_COLOR[id]
  }))
};

fs.writeFileSync(
  path.join(ROOT, "js/analytics-data.js"),
  "// 自动生成：剧情 / 角色 / 音乐可视化统计。运行 node tools/build-analytics.mjs 更新。\n" +
  "window.ANALYTICS = " + JSON.stringify(data) + ";\n"
);

console.log("analytics: " + stories.length + " 章 / " + data.totals.lines + " 行 / " +
  cooccurrence.length + " 对共现 / " + turns.length + " 条接话 / " +
  addresses.length + " 组称呼");
