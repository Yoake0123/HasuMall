# HasuMall 交接文档

> 用途：在新对话里快速接手本项目。先读本文，再按最后一节的 checklist 跑一遍验证。
> 状态基准日：2026-12-12（本文所有数字均由当日 6 个 `tools/test-*.mjs` 实跑与目录实查得出）。
> 项目根目录：`D:\作业\前端开发高阶\HasuMall`

---

## 1. 项目定位与硬约束

- **是什么**：《前端开发高阶》课程上机作业——介绍《Link! Like! Love Live!》蓮ノ空女学院スクールアイドルクラブ 的静态站点「蓮ノ空モール」。
- **技术约束**：原生 HTML / CSS / JS，**无框架、无构建、无运行时依赖**，双击 `index.html` 即可运行（所有资源相对路径）。用户明确选过「原生三件套」，不要引入 Vue/React/打包器/CDN 依赖。
- **评分约束**：抄袭或套用下载模板 = 0 分；需要在第 6 次实验课后做 10–15 分钟讲解。名义上 4–5 人小组作业，实际由用户独立完成，事后说明分工——所以**代码要能被用户逐文件讲清楚**，风格保持简单、注释克制。
- **视觉基调**：日系学院清新风；2026-12-11 起为**莲叶/墨绿主题**（浅绿 hero 矩形、顶栏/导航/胶囊/悬浮/焦点等交互态统一莲叶绿、浅蓝点击涟漪），红色仅保留分区标题文字与页脚细线；期别四色、队色、角色色为 canon 不变（见 §6.4）。
- **内容底线**：所有 canon 事实（译名、称呼、期别、小队、发售日）以用户本地语料 `LLLLstories/` 为准；用户本人极熟设定，会逐条核对。网络资料多为 403 / 验证码（萌百、LLWiki、B 站 opus），只有维基百科可读，**不要用维基表格补昵称**。

---

## 2. 目录结构

```
HasuMall/
├─ index.html              首页：轮播、学院介绍、4 个栏目入口卡、四支小队
├─ characters.html         角色图鉴：12 人卡片 + 小队筛选 + 详情弹窗
├─ story.html              剧情时间线：46 篇活动记录，按期别筛选（内嵌 JSON 清单）
├─ story-detail.html       单篇详情：分话精读（结构化）+ 中日对照全文（三态切换 + 原文行号）
├─ music.html              音乐作品：11 分类 / 69 张发行，卡片进详情
├─ music-detail.html       发行详情：信息面板 + 吸底播放器 + 曲目表
├─ visualization.html      数据可视化：4 分区 / 14 张图表（纯剧情+角色，无音乐联动）
├─ README.md               面向读者的说明（页面表、运行、数据管线、口径）
├─ css/
│  ├─ style.css            全站样式（67KB / 1833 行，含首页拼图、概览轴、回到顶部、分类标题）
│  ├─ features.css         搜索面板 / 弹窗等通用组件样式（12KB / 381 行）
│  └─ visualization.css    数据页样式（13KB / 567 行，锚点导航、全局期别条、自定义 tooltip）
├─ js/
│  ├─ main.js              页面主逻辑（66KB / 1447 行）：角色/剧情/音乐/两个详情页渲染、URL 状态、meta
│  ├─ features.js          搜索（Ctrl K）、页脚概览轴 page-rail、回到顶部 to-top
│  ├─ visualization.js     数据页 14 张图表 + 全局期别联动 + tooltip 系统
│  ├─ characters-data.js   12 位角色（手写，含官方代表色）
│  ├─ music-data.js        69 发行 / 505 曲（生成物，勿手改）
│  ├─ music-files.js       曲目 → 本地 mp3 文件名映射（生成物）
│  ├─ music-covers.js      封面辅助
│  ├─ analytics-data.js    可视化统计（140KB，生成物）
│  ├─ search-index.js      轻量搜索索引 637 条（生成物）
│  ├─ search-fulltext.js   全文索引 54,481 行 / 7.7MB，含日文原文与行号（生成物，按需加载）
│  ├─ stories/<6位话号>.js 46 篇剧情数据（由脚本生成后被手工精修，见 §4.3 警告）
│  └─ stories-ja/<6位话号>.js 46 篇日文原文 [[行号,原文]]（纯生成物，build-story-ja.mjs）
├─ tools/                  Node 脚本：数据生成 + 无头测试
├─ images/                 favicon.svg、banner-1/2/3.jpg、about-campus.jpg、site-bg.jpg、
│                          characters/(12)、music/(62 张封面)、teams/(4 个小队 logo)
├─ LLLLstories/            原始语料：原文 / 分析 / 译文（详见 §6.2）
└─ music_source/           360 个本地 mp3（2.3GB，播放器音源）
```

---

## 3. 页面与 URL 约定

| 页面 | URL 参数 / 哈希 | 说明 |
| --- | --- | --- |
| `characters.html` | `?team=<队>&open=<角色id>` | 筛选与弹窗都写进 URL，可分享 / 后退 |
| `story.html` | `?era=<103期\|104期\|105期\|特别篇\|all>` | 期别筛选 |
| `story-detail.html` | `?id=105012` | 6 位话号；特别篇为 `102001`/`200001`/`200002` |
| `music.html` | `?cat=<分类>` + `#team-{sleez\|doll\|mira\|edel}` | 分类筛选；小队锚点自动激活「小队单曲」并滚动 |
| `music-detail.html` | `?id=<品番或 slug>` | 例：`LACM-24468`、`cover-all`、`db-106-start` |
| `visualization.html` | `?role=&dialogue=&chord=&team=` | 四张图的期别筛选，由全局期别条同步 |

- URL 同步用 `history.pushState` + `popstate`；`file://` 下会抛 SecurityError，**所有调用都包了 try/catch**，新增代码必须照做。
- 全站通用：搜索（`Ctrl K` / 点搜索按钮）、回到顶部按钮、右侧概览轴（`.page-rail`，由 `[data-toc]` 锚点生成，区块 < 3 或视口 < 1024px 时不出现，滚动超 200px 才淡入；滚进带 `data-toc-expand` 的宿主区块且其 `[data-toc-part]` 子项 ≥ 2 时，该点位就地展开为子级短横，见 §7.21）、移动端导航、页脚作者署名。

---

## 4. 数据管线

Node 20.11+（脚本用了 `import.meta.dirname`）。实测环境 `node -v` = v24.21.0。

```bash
# 1. 剧情单篇数据（46 篇）
node tools/build-story-data.mjs        # ⚠ 会覆盖 js/stories/*.js，见下方警告
# 2. 搜索索引（轻量 + 全文）
node tools/build-search-index.mjs
# 3. 可视化统计
node tools/build-analytics.mjs
# 音乐数据（一般不用重跑）
node tools/build-music-data.mjs && node tools/build-music-files.mjs
```

### 4.1 生成物 vs 可手改文件

| 文件 | 性质 |
| --- | --- |
| `js/analytics-data.js`、`js/search-index.js`、`js/search-fulltext.js`、`js/music-data.js`、`js/music-files.js` | **纯生成物，禁止手改**，改逻辑请改 `tools/build-*.mjs` 后重跑 |
| `js/stories/*.js` | 生成后**已手工精修**（结构化精读 + 逐句 points），见 §4.3 |
| `js/characters-data.js`、`js/main.js`、`js/features.js`、`js/visualization.js`、`css/*`、`*.html` | 手写，正常修改 |

### 4.2 称呼统计的核心实现（`tools/build-analytics.mjs`）

改称呼矩阵前先读这几个结构，它们定义了口径：

- `ALIASES`：每个角色的可识别称呼（本名 / 假名 / 片假名 / 固定昵称），**最长别名优先**匹配，避免「こずこずパイセン」被拆成两次。
- `CANON`：同形异体合并表——`かほ/カホ→花帆`、`ひめ/姬芽→姫芽`、`るりの/ルリノ→瑠璃乃`、`めぐみ/メグミ→慈`、`ふじしまめぐみ→藤島慈`、`ぎんこ/ギンコ→吟子`、`ルリ→るり`、`メグ→めぐ`、`ギン→ぎん` 等。
- `addressSuffix`：`ちゃん先輩|大先輩|センパイ|先輩|パイセン|パイ|さま|様|さん|ちゃん|っち|部長|先生|ちん` …（顺序即匹配优先级）。
- `ALIAS_BLOCK`：排除普通词误伤——温泉 / 発梢 / 慈悲 / 慈愛 / おぎん 等。
- `suffixCat`：判定敬称 / 爱称，顺序是 **ちゃん·さま·様 → 愛称；センパイ·先輩·さん·部長·先生 → 敬称；パイセン·パイ → 愛称；裸名 → 愛称**（「ちゃん先輩」算爱称）。
- `BRIDGE_EXCLUDE = ["原三队兼任"]`：小队桥接图排除兼任（沙知）。

### 4.3 ⚠ `js/stories/*.js` 覆盖风险

46 篇精读数据是**子代理批量手工写入**的结构化内容（`scenes / quotes / relations / traits / motifs / links`，可选 `full` 保留分析原文，可选 `points` 逐句数组），**重跑 `build-story-data.mjs` 会全部覆盖**（该脚本只会把语料里的精读原文压成 `{h, ps}` 段落，结构化字段与 2026-12-19 的分层压缩措辞都不在其中）。除非确有需要并且已备份，不要运行它；改写前的 46 篇原件在 `.stories-backup-20261212/`。

**中日对照不需要动它**：日文原文与原文行号是另一套纯生成物 `js/stories-ja/`（`tools/build-story-ja.mjs`，可随时重跑，内置与 `js/stories/` 的逐行对齐断言）。改正文措辞走 `vm` 跑文件、只改目标字段、`JSON.stringify` 回写并保留注释头（见 `docs/02-开发流程文档.md` §6.1.1）。

---

## 5. `js/analytics-data.js` 结构（`window.ANALYTICS`）

```
totals        { stories:46, lines:54481, words:947908, sections:398, characters:12 }
characters[12] { id,name,nameJa,team,color,generation,totalLines,eras,chapters,topPartners }
stories[46]    { id,index,era,date,titleZh,titleJa,words,sections,lineCount,speakers,
                 themes,themeTotal,themeShare,emotionByPart,avgLineLen,monologueRatio,x,y,pc[3] }
narrativePca   { dims:14, method, explained:[3], loadings:[3][4] }  // 叙事地图轴口径与载荷（D-52）
cooccurrence[65] { a,b,count,eras:{103期,104期,105期,特别篇} }
turns[126]       { a,b,count,eras }              // 接话（A 说完 B 接）
addresses[124]   { a,b,count,honorific(0爱称/1敬称/2混用),terms:[{term,count}],eras }
echoes[5]        { id,label,color,nodes:[{chapter,chapterIndex,era,speaker,speakerId,text,ref}] }  // 母题回声链，每条 3 节点
teamBridges      { teams:[4 支正式小队], matrix, characters }  // 不含 sachi
themes[9]        { id,label,color }     // 例：bloom 花・绽放
emotions[5]      { id,label,color }     // 例：joy 喜悦
```

**已彻底移除**：`music` / `totals.music` 字段与音乐联动图表（用户 2026-12-06 要求删除）。测试里有断言防止回潮。

搜索索引构成（`SEARCH_INDEX` 637 条）：character 12 + story 46 + music 69 + track 505 + page 5；全文 `SEARCH_LINES` 54,481 行，字段 `{s,t,p}`。

---

## 6. Canon 口径（改动前必读）

### 6.1 称呼矩阵

- 12×11 = 132 个有向组合中 **124 组有记录，8 组为零**：缀理→セラス、缀理→泉、慈→セラス、吟子↔沙知、セラス↔沙知、泉→沙知。这 8 组经语料核实**确实没有直呼对方名字**，页面显示「–」，点击展示「无直接称呼记录 · 接话 X · 共现 Y」。不要用代词或泛指硬填。
- 只统计**单说话人台词里的直接称呼**；合词（＆/&）与独白跳过；提到即计，不要求是呼语。
- 合并规则：同名的汉字 / 平假名 / 片假名 / 简体 / 假名全名合并为一条；**缩写昵称与全名分开**（めぐ ≠ 慈，るり ≠ 瑠璃乃）；固定昵称单独保留（ひめっち、せらりん、いずみん、つづたん、こずたん、さっちゃん、せっちゃん、花ちゃん、こずこず、つづりん、つづパイ、沙知パイ …）。
- 已知局限（图表说明里已写明）：单独的「先輩」「部長」「あなた」不归属（部長随期变化：103–104 期=梢，105 期=花帆/さやか）；因此**称呼次数 ≠ 互动次数**。
- 用户会拿 canon 逐条挑漏。新增昵称的流程：把用户报告当样本 → 跑 46 篇全量扫描 → 回到具体话数与上下文确认说话人 → 改 `ALIASES`/`CANON` → 重建 analytics → 跑测试。

### 6.2 行号口径

- 全站「第 N 行」**唯一口径 = `LLLLstories/原文/<章>.txt` 的物理行号**。
- `LLLLstories/译文/` 是站点全文来源，累计行数与原文差 5–15 行，**绝不能用来重算 ref**。
- `LLLLstories/分析/05-分话精读.txt` 标注的行号本来就是原文行号，但分析稿偶有偏差（已修过 104013 / 105001 / 105003），一律以原文复核。
- 校验方法：用 node 一行脚本在原文里搜 `quote.ja`，比对物理行号与 `q.ref`；对不上就是译文行号漂移。**宁可删掉无法确认的 ref，也不要留错号。**
- 特别篇：`102001` 分节是 第1話–第7話 + EP；`200002` 精读只有 2 栏（定位与结构特殊性、场景推进），不要按 7 栏处理。

### 6.3 小队

- 只有 4 支正式小队：スリーズブーケ(sleez) / DOLLCHESTRA(doll) / みらくらぱーく！(mira) / Edel Note(edel)。
- **「原三队兼任」（大賀美沙知）不参与任何按小队的聚合**：桥接图节点、矩阵、右侧桥接排行都排除；她仍在角色页、称呼矩阵等处正常出现。
- 首页「角色介绍」卡展示**除沙知外的 11 人**（4-4-3 头像网格）；角色页仍是 12 人。

### 6.4 角色代表色（官方，用户提供；`characters-data.js` 的 `color`）

`kaho #f8b500`、`sayaka #5383c3`、`tsuzuri #ba2636`、`rurino #e7609e`、`megumi #c8c2c6`、`kozue #68be8d`、`ginko #a2d7dd`、`kosuzu #fad764`、`hime #9d8de2`、`seras #f56455`、`izumi #1ebecd`、`sachi #0d6f00`（沙知由用户手改过，`main.js` 的 `SPEAKER_COLOR` 已同步）。

### 6.5 音乐数据

- 69 张发行 / 505 曲 / 11 分类（编号单曲 11、迷你专辑 3、编号专辑 3、小队单曲 23、小队合发 9、剧场版 3、电视动画 1、成员独唱专辑 6、配信限定 2、系列合同曲 3、翻唱伪条目 5）。
- 品番与发售日已对过官方 lovelive-anime.jp；翻唱曲日期取自日文维基（**萌百给的是 MV 日期，不是实装日**）。
- 360 个 mp3 已全部匹配；144 条曲目无音频（120 Off Vocal + 23 OST BGM + TV 主题曲），在播放器里置灰禁用、不自动播放。
- 传闻中的非 LLLL 曲目保持「已辟谣」状态，不要加回去（Chance Day Cat's Day、TOGETHER TOP、Androgynoid、ANYTIME SMILE、恋花開花、君と僕だけの、未来のプロローグ；Start!! True dreams 属 Liella!）。

---

## 7. 近期已交付（2026-12-06 这一轮）

1. **全站导航增强**：每页回到顶部按钮 + 右侧极简虚线概览轴（滚动 200px 后淡入，hover 出标签，当前节为长深色虚线；<3 区块或 <1024px 不显示）。数据页保留顶部横向锚点导航 + 概览轴两套。
2. **六项体验优化 A–F**：
   - A favicon.svg + OG/Twitter/theme-color（7 页），详情页动态改 `document.title` 与 og 标签；
   - B 筛选 / 弹窗状态入 URL（pushState + popstate）；
   - C 搜索与角色弹窗的焦点陷阱、焦点归还、`aria-live` 结果播报；
   - D 数据页全局期别条联动 4 张图 + 原生 title 转自定义 tooltip（MutationObserver、保留 aria-label、支持键盘焦点）；
   - E 页脚统一 5 项（首页/角色/剧情/音乐/数据）、首屏文案去 `<br>` 改 `text-wrap: balance`、音乐详情加上一张/下一张；
   - F 删掉 `features.js` 里约 11.5KB 死可视化代码、新增 README。
3. **称呼统计修正**：补 せっちゃん / 花ちゃん / ひめっち / せらりん / いずみん / つづたん / こずたん / さっちゃん / ぎん / すず；パイセン·パイ 尾缀全扫；汉字/假名/片假名同形异体合并（含昵称 ルリ→るり 等）→ 124 组。
4. **小队桥接去掉兼任**：只剩 4 节点 / 12 条有向边；当前排行前 6 = 花帆 4,634、さやか 4,309、瑠璃乃 2,711、梢 2,205、吟子 2,145、小鈴 2,067。
5. **删除数据页「音乐联动」**：图表、`renderMusicTimeline/Stats`、hero 统计、build 聚合与相关测试全部移除；数据页现为 4 分区 / 14 卡。
6. **数据页页内导航取消吸顶**，样式与站点头部导航统一（15px、同款渐变与胶囊高亮），`.viz-section` 的 `scroll-margin-top: 84px`。
7. **首页栏目卡换成真实图片拼图**（全部本地素材，无外链）：角色卡 = 11 人头像 4-4-3 网格 + 队色描边；剧情卡 = `banner-2.jpg` + 蓝色叠层；音乐卡 = 3×2 **平面网格**六张封面（用户明确不要扇形/旋转）。
8. **四队 logo 接入**：`images/teams/{sleez,doll,mira,edel}.png`（已 alpha 裁边）用于首页小队卡与音乐页小队分组标题；因四张 logo 原始比例差异极大，用**逐队 max-height + max-width（`min()`）+ 56px 固定高度容器**解决大小不协调。
9. **音乐页分类标题独占整行**：`.cat-block` 本身是 grid，给 `.cat-head` 加 `grid-column: 1 / -1`，卡片换行到标题下方而不是排在右侧。
10. **全站视觉改版（2026-12-11，官网向设计语言，样板先行后铺 7 页）**：
    - 暖纸底 `#f7f5f0` + 深墨字；纱帘减淡至 0.80/0.86 透出 `site-bg.jpg` 插画；`::selection` 与滚动条随新色系；
    - 深蓝 hero（`#074082→#0a4f8f→#1e4d6b`）+ 电光青→紫光斑（`#50ebff→#a36bff`，官网招牌渐变），英文副题下加渐变分隔条；
    - 剧情页 hero 改 4 项渐变大数字统计条（46 活动记录 / 398 分节 / 54,481 台词行 / 12 角色）；数据页 `.viz-hero-stats` 小数字同步改渐变字（features.css）；
    - 期别四色（**无官方口径，本人 2026-12-10 确认**）：103 樱粉 `#d76d94` / 104 海蓝 `#2f79b5` / 105 新绿 `#4a9a6c` / 特别篇金；贯穿筛选激活态、期别横幅、时间线圆点、卡片左色条、卡内标签、hover 染色阴影；
    - 筛选按钮 hover 反转实色（官方式交互）；数据页全局期别条 active 改蓝紫电光渐变（visualization.css）；
    - 页脚改深蓝渐变 + 3px 电光顶线 + 12 角色官方色圆点（7 页统一，圆点链向角色页）；
    - 回到顶部改官网 aqua 系；首页入口卡加主题色顶条（粉/蓝/金）+ 封面/头像 hover 微 zoom；角色卡 hover 用本人代表色 `color-mix` 染阴影（前一行普通阴影兜底）；音乐页小队分节头改队色实色块（沿用 `--team-*` 官方队色，mira 黄底深字）；
    - 落地位置：`css/style.css` 末尾追加「视觉改版 2026-12」节（同特异性覆盖基规则，便于新旧对照）；`main.js` itemHTML 输出 `data-era`；`test-features.mjs` 新增 5 条断言（合计 181 条）。
11. **红色主题（2026-12-11，官方 logo 红 + 自托管明朝体，样板先行后铺 7 页）**：
    - logo 取样色 `#be1400`（令牌 `--logo-red / --logo-red-deep / --logo-red-hi`）；自托管 `fonts/ShipporiMinchoB1-Regular.ttf`（SIL OFL，15.2MB，style.css 内 `@font-face`，仅 Regular 故标题一律 weight 400 防伪粗）；
    - 红色明朝体标题范围：顶部品牌名、各页 hero h1、`.sd-head h1`、`.section-title`、`.sd-block-title`、`.cat-head h2`、`.viz-section-head h2`、`.sd-sec h3`；卡片/弹窗标题不在范围；
    - 红色强调组件：导航 active 胶囊、筛选「全部」/`.viz-tab`/`.viz-global-era` active、`.tag-open`、搜索按钮 hover、`:focus-visible`、`::selection`、滚动条、页脚 3px 顶线；
    - hero 由深蓝改**暖白底红字**（官网顶页式：`#fbfaf6→#f5f2ea` + 淡红光斑），统计大数字改红渐变字（`.hero-stats` 与 `.viz-hero-stats` 同步）；旧深蓝 hero 规则**原位替换**未留死代码；
    - 保持不变：期别四色、队色、角色色、深蓝页脚 + 12 色圆点、aqua 回顶、金色英文小标与卡内日期；
    - 落地位置：style.css 末「视觉改版 2026-12-11」节 + 原位 hero 块；features.css（`.viz-hero-stats`/`.viz-tab.active`）与 visualization.css（`.viz-section-head h2`/`.viz-global-era button.active`）各自红色化；**交互态补红**（用户验收反馈）：`.viz-anchor-nav` active/hover、`.viz-role-filter button.active`、`.search-trigger/.search-result/.search-quick/.search-fullbar` hover、`.viz-tab:hover`、`.filter-bar button.active` 通用（角色/音乐页筛选）、`.sd-filter button.active`、`.sd-scene/.sd-ref-btn:focus-visible`、`.page-rail a.active .rail-dot`、矩阵/弦图/网络图 hover 描边、`.md-btn/.md-track` hover、`.to-top:hover` 改 aqua 深；`test-features.mjs` 合计 188 条断言 FEATURES-OK。
12. **莲叶元素 + 全绿统一（2026-12-11 收口，用户逐项截图验收）**：
    - 回顶按钮改莲叶 SVG（features.js 内联，hover rotate(8deg)）；四处叶饰（分隔饰 / 卡角淡叶 / 页脚叶带 / 页边淡影）；
    - 点击涟漪全站交互元素 + 回顶水波，浅蓝 `rgba(140,197,224)`（用户指定）；涟漪宿主规则用 `:where(...)` 零特异性，避免覆盖弹窗遮罩/关闭按钮定位（曾翻车，见 §11 坑 10）；
    - hero 改浅绿渐变 `#eaf2e5→#dde9d6` + 墨绿标题/站名/导航胶囊；**弧线已整体移除**，hero 为普通矩形（用户最终要求，早前的模糊柔化方案作废）；
    - **交互态＋状态胶囊全绿统一**：筛选/标签/角色筛选/数据页 tab 的 active 渐变、全部 hover/focus、`::selection`、滚动条、概览轴圆点、`.tag-open`、搜索面板各态、数据页矩阵/称呼格/连线/地图/情绪卡 hover 全改莲叶绿令牌；静态白底胶囊的淡蓝描边同步扫淡绿（根因：旧蓝主题块 `.filter-bar button` border 覆盖）；顶栏改浅绿底 `rgba(238,245,233,.92)`；左上角「蓮」字圆章（`.brand-crest`）从 7 页与 CSS 全部删除；
    - 红色现存：分区标题文字（`.sd-head h1`/`.section-title`/`.sd-block-title`/`.cat-head h2`/`.sd-sec h3`/`.viz-section-head h2`）与页脚 3px 细线；
    - `test-features.mjs` = 204 条断言 FEATURES-OK；临时文件与 `.tmpfetch/` 已清理，5173 服务已停。
13. **缺陷修复 + CSS 死代码清理（2026-12-12）**：
    - `css/style.css` 的 `body` 背景把 `images/site-bg.jpg` 写成了相对 `css/` 的路径，浏览器按 `css/images/…` 解析 → **整站背景图 404**；改为 `../images/site-bg.jpg`；
    - 剧情详情 `render()` 每翻一页就重新定义 `openScript / loadOther / goToStory` 并在 `root` 上再绑一次 click → 翻 N 页累加 N 个监听器；三个函数与 root 监听已提到 `initStoryDetail()` 作用域**只绑一次**（`render()` 内只留会被重建的 toggle / chips / scenes / pager 监听）；
    - `syncUrl` 在 URL 没变时仍 `pushState`，后退栈被同一条记录塞满 → 加「与 `location.pathname + search + hash` 完全一致就早退」（`main.js` 3 处 + `visualization.js` 1 处）；
    - `readParam` 的 `decodeURIComponent` 未保护，URL 出现 `%` 等畸形序列会抛 URIError 中断整页脚本 → 包 try/catch 返回 null（3 处）；
    - 4 个旧 harness 的桩补齐（`Event`、同步 `setTimeout`、`window.dispatchEvent`、真实 `classList.toggle`、`history` 桩）→ **6 个 harness 全绿**（§8.1）；
    - **CSS 死规则清理**：删除①被同选择器后续规则完全覆盖的旧主题规则（base `body` 背景、旧 `@media` 背景附件、`.nav-list a:hover/.active`、旧 `.page-hero` 背景与 `h1`/`p.desc`、`.filter-bar` 旧 hover/active、`.tl-*` 特殊篇、`a.music-card:hover`、`.sd-filter/.sd-toggle/.sd-chip/.md-track/.to-top` 旧 hover、`::selection`、滚动条 hover）②选择器已无引用的规则（`.team-sub-head .team-count/.team-sub-note`；features.css 的 `.viz-tab*/.viz-tabs/.viz-panel/.viz-grid/.viz-card-head/.viz-card-sub/.viz-chart/.viz-legend/.viz-network/.viz-note`；visualization.css 的 `html{scroll-behavior}` 与 `.viz-legend i[style*=rotate]`）③未引用令牌 `--bg` / `--paper-warm`；叶色 hex 改 `var(--leaf-*)`。style.css 1852→1804 行、features.css 418→375、visualization.css 567→564，**渲染结果不变**（被删声明原本就全部被后面的同选择器规则覆盖）。`test-features.mjs` 第 159 行断言随之改为校验 `var(--leaf-deep)` 与 `.viz-role-filter button.active`（`.viz-tab` 类在 HTML/JS 中已不存在，§7.11/§7.12 里对它的记述是历史遗留）。
14. **交互与观感收口第一批（2026-12-12，用户从 35 项清单点选 1–10）**：
    - **可读性取色**：`inkOn()` 从「亮度 >150 用墨色」改为按 WCAG 相对亮度在 `#ffffff` 与近黑 `#1f1f1c` 中取对比度更高的一方（新增 `relLum` / `contrastOf`），12 个官方角色色首字对比最低值 **2.26:1 → 4.25:1**；CSS 侧浅底队色（`.tag.t-sleez/t-mira/t-gen`、`.tchip-sleez/mira/gen`、`#team-sleez/mira .team-sub-head`、`.spk` / `.sd-quote-spk` 回退）同步改近黑字，官方色值一个没动；
    - **旧蓝退役**：`--sky / --sky-deep / --sky-dark / --sky-soft` → 语义化 **`--accent*` 四件套**（指向 `--leaf-*`），连带 42 处蓝调 rgba（`--shadow`/`--shadow-lg`、虚线描边、图片占位条纹、概览轴点）转绿，三份 CSS 里 `--sky` 归零；**页脚深蓝是字面量 `linear-gradient(#173f58,#0e2c40)`，不受影响**；
    - **弹窗换原生 `<dialog>`**：`showModal()` + `close` 事件收尾（URL/`?open=`/meta/焦点），Esc、焦点陷阱、背景 inert 交给浏览器；删掉手写 Tab 陷阱、`document` 上的 Esc 监听、`body.style.overflow` 滚动锁与 `focusablesIn()`；关闭键移入 `.modal-bar`（`position:sticky`），长内容滚到底也能关；
    - **反馈补齐**：全站 `:active` 按压态（此前 0 处）、`.character-card` 的 hover/focus-visible/active 三条拆分（焦点给绿环而不是位移）、`.md-bar:focus-visible`；
    - **剧情详情**：`loadOther` 补 `s.onerror` 并抽 `loadFail()`（带真链接重试），注册 `popstate` 使后退/前进可切话，上下话链接改真 `href`；每个 `.sd-line` 带 `data-line="分节-序号"`，注记按归一化台词文本（`lineKey`/`locateLine`）反查并定位到该行 + `.sd-line-hit` 淡绿高亮 1.8s（46 篇引文命中率实测 95.6%；舞台/特质类注记无台词文本，仍定位到分节）；
    - **其他**：角色筛选空态复用 `.empty-hint`；移动端 `.sd-chips` `top:56px → 72px`（header 实高 66px）；
    - 断言：`test-features` 204 → **218**，`test-char-colors` 增原生 dialog 与逐色取色最大化，`test-story-detail` 增**注记属性闭合**与台词行锚点；6 个 harness 全绿；浏览器侧 7 页 **0 个 404、0 条 console error/warn**，实测 `.tchip-mira` = `#1f1f1c` on `#eae13d`、`--shadow` 已是绿调、弹窗关闭键距面板顶 14px。
15. **精读正文分层压缩（2026-12-19，46 篇全量，用户口径见 D-42）**：
    - **只动 `note` 里的概括文本**，`parts`（译本正文）、`quotes`（关键台词中日对照）、折叠的 `full`（分析原文）一字未改；改写前 46 篇原件已备份到 `.stories-backup-20261212/`；
    - 字数：**132,153 → 71,850 字**（均 3,094 → 1,562），最长 105012 由 10,242 压到 3,086；上限口径为定位 ≤120（收束话放到 ~150）、场景每条 ≤60、注记/性格/意象/衔接每条 ≤45、stage/chain label ≤18；
    - 场景推进：每个分节改成 1–2 条**短句要点**（`points` 数组，悬挂缩进渲染），正文里内联的「（第 N 行）」全部删掉，行号只留在该节底部 `refs`（每节 ≤5 条）；小节标题统一「场景推进」，`間`→`间`；
    - 日语：非「关键台词」小节里**台词式日语引号归零**（`tools/test-story-detail.mjs` + 自查脚本口径：`「」『』“”` 内含假名即算，专名白名单除外）。保留的是专名（曲名 / 队名 / 校名 / 称号 / 人名与称呼）与意象条目名，术语一律写中文（対人戦→对人情报、進路調査票→进路调查表、ビッグボイス選手権→大声选手权…）；
    - **踩坑 13 已修**：改写脚本一度把 `scenes[].part` 的空格抹掉（`Part 1`→`Part1`、`幕間`→`幕间`），而 `main.js:849` 用 `partIdx[sc.part]` 精确匹配剧本 `parts[].label` → 分节跳转静默失效、只有 200002 被断言抓到。已用 `.tmp-resync` 逐篇回正为剧本原写法，并在 harness 加**「分节可定位」**断言（46/46 通过）；
    - 复核：`node tools/build-search-index.mjs` 重建索引（637 条 / 54,481 行）后 6 个 harness 全绿；浏览器抽查 104007 / 200001 / 200002 / 105011 / 105012，分节 100% 可跳转、注记点击仍高亮定位到行。
16. **中日对照 + 原文行号 + 日文检索（2026-12-21，决策 D-43～D-46）**：
    - **语料前提**：46 组 `原文` / `译文` 行数完全相同（55,553 行），`【Part N】` 与说话人标签 0 处错位 → 中日可严格逐行配对；按原文解析出的台词行 54,481 = 现 `SEARCH_LINES` 条数，解析口径与 `parseStory()` 1:1 等价；
    - **新增 `tools/build-story-ja.mjs`** → `js/stories-ja/<ID>.js`（46 篇 / 3.17MB / 54,481 行），条目 `[原文物理行号, 日文]`；说话人不入库（生成时逐行断言与译本一致）。`--check` 只校验不写。**`js/stories/*.js` 一个字节都没进日文**，规避 §4.3 覆盖风险；
    - **行号口径改为原文物理行号**（文件头占第 1–7 行，Part 1 首句 = 第 8 行）：`data-line` 不再是 `节-序号`，**`lineKey()` / `locateLine()` 文本反查整体删除**；
    - **顺带修掉两个真缺陷**：① 场景推进的 1,591 处「第 N 行」原本是纯 `<span>`、根本点不动；② 28 处 `refs[].part` 与行号所在分节不符（点了跳错节）。抽验 11 处确认**行号对、part 是旧标**，已按行号回正（102001×6、105004/105008×3…），另修 1 处脏 `zh`（105003 第 1344 行混入未译的「あたしたち」）；
    - **改判**：105010 第 1632–1634 行不是脏数据而是跨行引用；`scenes[].part` 的 3 处跨节（104001×2 已写明 `Part 1–5` / `Part 10–12`、200002 跨 Part 2/3 边界）属正常，进 `test-story-ja` 白名单；
    - **渲染**：`.sd-line` = 行号槽 + 说话人胶囊 + `.sd-line-body`（`.txt` 中文 / `.ja` 原文）；场景卡从 `<button>` 改 `<li>` + `.sd-scene-part` 按钮（否则行号按钮要嵌套 button）；三态开关 `#sd-lang` 在 `.sd-script-bar`，只切 `#sd-script` 的 class 不重排 DOM；
    - **搜索**：`SEARCH_LINES` → `{s,p,n,sp,t,j}`，4.4MB → **7.72MB**（仍按需加载）；`features.js` 新增 `fold()` 两趟折叠（片假名→平假名→清音）+ `highlightFold()` 按源码区间回切；`prepareLines()` 首次深搜算一次 332ms；结果标注「中译 / 日文原文 / 中译＋原文」并深链 `?id=&part=&line=`；
    - **验证**：7 个 harness 全绿（新增 `tools/test-story-ja.mjs` 22 条）；无头 Chrome + CDP 实测 105012 展开后 1,801/1,801 行带行号与原文，375 / 1,180px **横向溢出 0**，三态切换正确，日文搜索「花咲きたい」命中并高亮，缺 `stories-ja` 时回落纯中文并提示。
17. **页脚作者署名（2026-12-21，决策 D-47）**：7 个页面的 `.footer-copy` 上方新增 `.footer-author` 行 —— 「本站作者」+ 两个外链（GitHub `Yoake0123`、哔哩哔哩 `双马尾的市谷有咲`），各自带**内联 SVG 图标**（无外链图片），`target="_blank" rel="noopener"`；样式沿用页脚深蓝底 + `--gold-light` hover、下划线只在 hover 出现、焦点环与 `:active` 齐备，`prefers-reduced-motion` 降级；≤560px 时 ID 换到平台名下方（`.footer-author-link i{display:block}`）。B 站链接去掉了 `?spm_id_from=` 跟踪参数。实测 1,180px 行高 37px、375px 换行后 59px，**横向溢出 0**。
18. **术语统一：「开花」→「绽放」（2026-12-21，决策 D-48）**：日文「咲く / 花咲く」的中译统一为**绽放**。全站数据（`js/stories/*.js` 的 `parts` / `quotes.zh` / `note`、`characters-data.js`、`story.html`）与语料源（`LLLLstories/译文`、`分析`、`分析/角色`、`.work` 草稿）共 **241 + 81 处**同批替换；`开花绽放` / `绽放开花` 这类叠词合并为一个「绽放」（6 句），105006 第 587 行成语「开花结果」（原文 実を結ぶ）改为「结出果实」。生成物 `search-index.js` / `search-fulltext.js` / `analytics-data.js` 用 builder 重建。`tools/build-analytics.mjs` 的 `THEME_TERMS.bloom` 关键词表保留「开花」作匹配词（文本已无此词，不影响计数）。`test-features` 新增「全站与语料统一用绽放，开花归零」与「绽放覆盖 400+ 处」两条断言 → 231 → **233 条**。
19. **术语统一：「蓮ノ空」→「莲之空」、「スクールアイドルクラブ」→「学园偶像俱乐部」（2026-12-21，决策 D-49）**：中文语境里的校名与社团名全部改简中，含全名 → **莲之空女学院学园偶像俱乐部**。替换范围：`LLLLstories/译文`（除「日文标题：」行）、`LLLLstories/分析` 与 `分析/角色` 的**引号外**中文（「」『』内的日文引文保留）、`js/stories/*.js` 的 `parts` 正文全替 + `note` 中文串引号感知、`js/characters-data.js`；`ja` / `titleJa` / `nameJa` 字段与 103011 日文标题不动。**页脚品牌行与 meta 描述保留日文原名**（7 页 footer-brand、meta description、`main.js` 的 `BASE_DESC`）。批量脚本第一版把「スクールアイドルクラブ」(11 字) 的步长写成 10，产生 440 处「学园偶像俱乐部ブ」断字——已全量修复并加断言防再犯。
    - **补丁（同日）**：103015 第 444 行花帆台词「在我还说着自己是经理的时候」→「……经纪人的时候」（マネージャー 全库其余 11 处本就译「经纪人」，仅此 1 处用了「经理」）；精读/分析里的「经理时代」同步改「经纪人时代」，译文 / `js/stories/103015.js` / `分析/05-分话精读.txt` / `.work` 草稿一致。105002 第 356 行「有正经理由」是「正经理由」的笔误（非マネージャー），未动。
    - **同批抽查**：105008 第 686 行「せらりんの学园偶像俱乐部」残留一个日文助词 `の`（原文 アタシも、いずみんとせらりんがいない…），替换后改为「せらりん的学园偶像俱乐部」；译文与 `js/stories/105008.js` 同步改。审查脚本 `audit.mjs --stdout` 复核：MUST 仍为 2（105007 的ブルームマップ），PREFIX=0。
20. **术语统一 D-50：片假名残留、蓮ノ派生绰号、绽放口径（2026-12-21）**：承接 D-48 / D-49，把中文里剩下的日文内容词一次性落地。需求确认走「先给对照表、后开工」两轮问答，**完整词表落在 `LLLLstories/分析/00-总览与译名对照.txt` 第七节**（唯一口径来源）。
    - **官方曲名／洗牌队名一律保留日文**：`『レディバグ』『ミルク』『BANG YOU グラビティ』『アステリズム』『ペレニアル』『フュージョンクラスト』『マハラジャンボリー』『ハロめぐ讃歌』`、「かほめぐ♡じぇらーと」「蓮ノ休日」与音乐页 `titleJa` / `teams` 同源，不改（用户上一轮给的 Gravity／Ladybug／牛奶／Gelato 四个指定因此作废——它们只出现在曲名、队名内部）。
    - **台词与正文**：ブルームマップ→绽放地图、バズ→爆火（バズ曲→爆款曲、ベスト・オブ・バズ→最佳爆火奖）、ミライ→未来、わがまま→任性、キューティクル→Cuticle、プレゼンツ→presents、デスメタル／デスメンタル→死亡金属（后者是旧译笔误）、トレモ→练习模式、ヒーロー→英雄、ユニット→小队、ステージ→舞台、ライブ→Live、ナンバーワン→No.1、オトナ→大人、ワールドワイド→世界级、インストール→Install、リボン→丝带、あんみつ→红豆寒天冻、クレープ→可丽饼、スパブロ→举报拉黑、ひがし茶屋街→东茶屋街、さかさまの歌→倒转之歌、すとーっぷ→停——、カワイイ→可爱、イマ→此刻、タレント→艺人、善き→甚好、バラード→抒情曲、晴れ舞台→大舞台。
    - **精读／分析补充**：プレーオフ→附加赛、バッジ→徽章、アルバムツリー→相册树、テザリング→网络共享、ノート→笔记本、オムレツ→蛋包饭、スカーフ→领巾、アナウンサー→播报员、ラナンキュラス→毛茛花、チョコ→巧克力、エキシビション（マッチ）→表演赛、オープンキャンパス→校园开放日、ハロめぐ／バイめぐ→哈啰めぐ／拜拜めぐ、ツマヨウ寺→牙签寺、ビッグボイス選手権→大嗓门锦标赛、ブルパ連合→BGP联盟。
    - **蓮ノ派生绰号统一「莲之…」**：莲之大三角 / 莲之小三角 / 莲之小四边形 / 莲之三连华 / 莲之湖（旧写法 蓮ノ三连华、蓮ノ小四边形 一并归并）；**蓮ノ休日 作为官方洗牌队名保留**。
    - **保留清单（勿再改）**：ダンボール（梢的绰号，非「纸箱」）、ラピスラズリ（瑠璃乃名源）、みらくらチョコ、クレープさや処（店名）、スクコネ／スクールアイドルコネクト（103012 第 765 行台词本身在解释这个缩写）、マイカ／リリエンフェルト（人名）、のどか（104001 第 590 行双关）、ライバル（104011 第 70 行当て字谐音）、ムカ着火ファイヤー、にゃん、五班花名、第一人称 あたし／わたし／ボク、奶奶／祖母／婆婆与「酱」的称呼漂移（用户本轮明确**不改**）。
    - **标题口径**：103001「想要像花一样盛开！」→「想要绽放！」、105011「想和大家一起，像花一样盛开！」→「想和大家一起绽放！」；正文「盛开／开出花来」除 105009 第 1680 行（原文「満開」）外全部归一为「绽放」。**文件名不改**——`index.txt` 与原文行号引用以文件名为键，改名会断链，故文件内标题与文件名括注允许并存。
    - **引擎口径（复用要点）**：引号感知（「」『』内判定为日文引文则整段跳过）+ 专名保护表（最长优先）+ **邻接守卫**（命中词前后紧邻假名则跳过，但 ちゃん／さん／くん／せんぱい／すず 等敬称后缀放行）+ 译文按「说话人：」切列，说话人列不参与替换。首版有两个致命缺陷：① 保护区间被整段丢弃而非跳过（会删掉所有日文引文与 URL），已改为逐段回填并加**不变量断言**（URL 与日文引文必须在输出里逐字可见，否则 `INVARIANT FAIL` 退出）；② 前瞻跨越标点导致「正在バズ。  バズ得不得了」只改到后半。
    - **验证**：`audit.mjs` MUST 2 → **0**、REVIEW 186 → **24**（全部是有意保留的曲名／队名／昵称）；`build-story-ja.mjs --check` 46 篇 / 54,481 行对齐通过；`test-features` 238 → **251 条**，7 个 harness 全绿。替换前快照与临时脚本已清理（工作区 0 个 `.tmp*`）。
21. **Part 定位轴（2026-12-21，决策 D-51）**：翻长剧本时右侧概览轴要能指出读到第几个 Part。**不新增第二根轴**，而是让宿主区块在滚入时把自己那一根短横就地展开成 Part 子级，离开即收回。
    - **协议**：`js/features.js` 的轴模块认两个属性——宿主带 `data-toc-expand`（story-detail 的 `#sd-script`），子项带 `data-toc-part="<分节名>"`（每个 `<section class="sd-part">`）。`blockNodes()` 会跳过带 `data-toc-part` 的元素，所以子项平时不进轴，不会把 12 个 Part 常驻成 12 个点；`labelOf()` 先读 `data-toc-part` 再退到 `data-toc` / `h2,h3`，否则轴上会显示分节标题的「【Part 5】」而不是干净的「Part 5」。
    - **判定沿用旧口径**：仍是「最后一个 `top ≤ 140px` 的元素为当前」，先选区块、命中宿主再在 Part 里选同一条；`expanded = 宿主存在 && 宿主是当前区块 && 可见分节 ≥ 2`。DOM 只在**模式签名**（`e/块数` ↔ `b/块数`）变化时重建，滚动过程中仅切 `.active`。
    - **联动**：活跃元素变化派发 `site:rail`（`detail.id / label / part`）；`js/main.js` 监听后点亮对应 `.sd-chip`（`.active` + `aria-current`），顶部 tab 条与轴永远同一个 Part。展开/收起剧本时 `openScript()` 与收起分支都补发 `site:toc`，轴模块收到后清空签名与 `activeEl` 再重算。
    - **窄屏**：轴在 ≤1024px 本就隐藏，同断点下 `#sd-progress` 变成剧本区顶部 sticky 2px 进度条（宽度＝剧本区已滚比例，`prefers-reduced-motion` 下关掉宽度过渡）。
    - **坑**：`render()` 随翻页重跑，**轴同步与进度条监听必须绑在 `initStoryDetail` 的一次性区**（见 main.js 里「以下函数与 root 监听只绑定一次」注释），绑进 render 会每翻一话累加一个 window 监听。另外 `.page-rail a.rail-part .rail-dot` 与通用 hover 规则同特异性，子级 hover 必须显式写一条，否则 hover 不放大。
    - **验证**：`test-features` 251 → **258 条**（+7：轴展开、≥2 门槛与事件、三处标注、chip 同步、样式齐备、断点一致、hover 覆盖），`test-story-detail` 每篇 +1 条「Part 轴标注」；headless Chrome 1440×900 与 390×844 实拍复核。
22. **章节叙事地图改语义 PCA + 三轴切换（2026-12-24，决策 D-52）**：起因是复核发现旧地图的两根轴的 r 相关性 = **0.999 / 0.972**，实际画的是「分节数 × 平均句长」，与卡片宣称的「主题+说话人+情绪+结构」无关。根因是 31 维特征**没有按列标准化**：分节数方差是母题占比的 **2375 倍**，协方差矩阵里语义特征被量纲压成噪声。
    - **先试算再定方案**（只读，未落盘）：6 种特征方案 + 4 种降维算法对比。结论是**光加 z-score 不够**——12 维角色占比是和为 1 的成分数据，标准化后互相抵消，31 维 z-score 只剩 PC1+PC2 = 27.0%。换经典 MDS 也救不了：二维距离与真实语义距离相关仅 0.16~0.36。**46 章的母题/情绪组合近乎各向同性，不存在可靠的二维流形**，所以「相近的章节在图上靠近」这句话在任何二维投影下都不成立，必须改文案而不是硬凑算法。
    - **最终口径**：特征改 14 维（9 母题 + 5 情绪），统一 `log1p(share × 100)` 压长尾再 z-score。变换选型差距仅 3 个百分点（none 33.6 / log1p 31.9 / sqrt 35.2 / both 34.0），选 both 是因为三轴累计最高（46.3%）。结果 **PC1 34.3%（1+2）**：PC1 = 绽放·希望·梦 ↔ 紧张·迷惘（情绪极性），PC2 = 桜·毕业·迷惘 ↔ 舞台（终章意象）。
    - **两个算法层修正**：① 幂迭代 + Hotelling deflation 240 轮**不收敛**，把 PC3 方差混进 PC2（报 13.8%，Jacobi 真值 8.1%），y 轴方向本身是偏的 → 换 **Jacobi 旋转求全谱**。写 Jacobi 时漏掉「行旋转」那一趟（对称矩阵需列旋转 + 行旋转 + 特征向量旋转三趟）会让特征值全负，已修正并加降序断言。② 去掉「PC1 与章节序号同号」的强制翻转，改「最大绝对载荷为正」——同样确定性可复现，但不掺时间信息；改后 `x` 与章节序号 r = 0.50 属**涌现**，可作论据。
    - **前端**：`stories[i].pc[3]` 存原始得分，前端按所选平面 min-max 缩放，三按钮切 1×2 / 1×3 / 2×3；轴标签由 `narrativePca.loadings` 自动生成（`叙事特征 1（20.0%）` + 卡片上方 chip 显示正负两侧 top2）；圆点大小从 `lineCount`（与旧 x 冗余，r = 0.816）改 `avgLineLen`；标签点改为「每期首末 + 当前平面四极值」随切换重算；tooltip 补句均长与母题 top2。
    - **标签避让**：`declutterMapLabels()` 在 `innerHTML` 之后跑一遍，用 `getBBox()`（SVG 用户单位，与视口无关）对每条标签试 6 个候选方位（右上/右下/左上/左下/正上/正下，配 `start|end|middle` 锚点），越出绘图区或与已放置标签相撞就换，六个都失败则 `display:none`。注记里的解释率必须**按当前平面动态取**——写死「二维只装得下三成」在 2×3 平面上是 26.3%，属于数字分叉。
    - **实拍 QA**：内置浏览器 1707×1019 下三个平面各自量测——46 点全渲染、标签 11/12/11 条**全部可见且零重叠、零越界**，圆点半径 7.8~17.8px，横向无裁切，console 零 error/warn。切平面后轴名、chip、注记百分比同步变更（34.3% / 32.0% / 26.3%）。
    - **坑（复用要点）**：`node -e` 里算标准差写成 `X.reduce((a,r)=>r.map((v,j)=>a[j]+v*v, Array(m).fill(0)))`——`map` 第二参是 **thisArg 不是初始值**，且 `reduce` 少给初始值会让首行取到未平方的原始值，标准差全错、据此得出的「四万倍」是假的（真值 2375 倍）。凡手写统计，务必用独立实现（Jacobi vs 幂迭代）交叉验证，并直接算轴与原始变量的 Pearson r 做对照。
    - **产物安全**：`analytics-data.js` 是 140KB 全量重生成物。改前备份到临时目录，构建后逐字段 diff 确认 `totals/characters/cooccurrence/turns/addresses/echoes/teamBridges/themes/emotions` **全部相同**、stories 仅 `x/y/pc` 变化；连跑两次 md5 一致（`754ef838…`）证明新实现确定可复现。
    - **验证**：`test-features` 258 → **275 条**（+17：14 维、单轴 ≥5%、PC1+PC2 ≥25%、降序、载荷标签合法、每轴两侧可标注、分节数/句长/台词量/章节序号四者 \|r\| ≤ 0.9 防垄断、坐标落 0~100、三轴得分齐备、三个新 id、三组切换按钮、旧承诺文案已移除），7 个 harness 全绿。

---

## 8. 验证与调试

### 8.1 无头测试（改完必跑，7 个全绿）

```bash
node tools/test-features.mjs       # 主回归 275 条：搜索索引/统计口径/页面接入/导航/A–F/拼图/logo/中日对照与行号/页脚作者/术语统一（D-48·D-49·D-50）/叙事地图 PCA（D-52）→ FEATURES-OK
node tools/test-banner-probe.mjs   # 首屏 Banner 加载策略 → BANNER-LOADING-OK
node tools/test-story-detail.mjs   # 剧情详情渲染 + 标签配平 + 行号锚点 + file:// 翻页
node tools/test-story-ja.mjs     # 中日逐行对齐 + 原文行号口径 + 假名折叠 → STORY-JA-OK
node tools/test-char-colors.mjs    # 12 张角色卡与弹窗着色
node tools/test-music-detail.mjs   # 播放器 5 场景（可播/置灰/翻唱映射/独唱/未知 id）
node tools/test-music-teams.mjs    # 音乐页四队分节 + #team-* 直达
```

2026-12-12 起 6 个 harness 全部通过（此前 4 个因桩过期报错，已修好）。**`main.js` 新增全局依赖时记得同步桩**：`window.dispatchEvent(new Event("site:toc"))`（概览轴重建）、弹窗焦点归还的 `setTimeout`、`history.pushState` 都要在 `vm.createContext` 的桩里提供：

```js
Event: class { constructor(t) { this.type = t; } },
setTimeout: fn => { try { fn(); } catch (e) {} return 0; },   // 断言依赖回调时用同步版
window: { /* … */ dispatchEvent() {} },
history: { pushState() {}, replaceState() {} },               // file:// 场景要能抛 SecurityError
```

另外 `classList.toggle(c, on)` 必须是真实现（no-op 会让「标签高亮」类断言失败），事件处理器要用 `fn.call(el)` 触发（§11 坑 8）。

### 8.2 浏览器验证（用户自己看 UI，代理只做客观校验）

- **`file://` 需要本地 HTTP**：起 `python -m http.server 5173`，用完记得停（后台任务需手动 TaskStop，600s 会自动超时）。
- 结构化检查 / 状态断言：用 in-app browser SDK（`@qoder-space/in-app-browser` + `node_repl`）——`tab.automation.evaluateScript`、`listConsoleMessages`。
- 需要**指定视口宽度、滚动位置、hover 状态**的截图：SDK 做不到，用临时 CDP WebSocket 脚本（`Emulation.setDeviceMetricsOverride` + `Runtime.evaluate` 滚动/悬停 + `Page.captureScreenshot`），临时文件用完删除。
- 裁图 / 去白边：PowerShell + System.Drawing，写成 `.ps1` 文件执行（bash 里 `-Command` 的 `$var` 会被 shell 吃掉）。
- 窄视口回归点：671px 无横向溢出；<1024px 概览轴隐藏；<560px 首页小队条改单列。

---

## 9. 已知遗留 / 可选下一步

| 优先级 | 事项 | 备注 |
| --- | --- | --- |
| 高（口径已拍板，待实施） | 数据页期别色与队色仍是改版前的一套 | **A**：期别以 `style.css` 的 `--era-103/104/105`（103 粉 / 104 蓝 / 105 新绿 / 特别金）为准，改掉 `js/visualization.js:8` 的 `ERA_COLOR` 与 :474 硬编码；**B**：队色统一官方 `--team-*`，改掉 `visualization.js:9-14` 的 `TEAM_COLOR`（现值取自小鈴/さやか/瑠璃乃/姫芽的角色色）。两处都要同步改 `tools/build-analytics.mjs` 后重跑生成物，再跑 6 个 harness |
| 中 | `images/banner-1.png`(3.7MB)、`banner-2.png`(2.0MB) 已无任何引用 | 删除前问用户，别自作主张 |
| 中 | `fonts/ShipporiMinchoB1-Regular.ttf` 14.9MB 全量内嵌，实际只需约 400–450 个字形（标题 + JS 渲染的剧情标题） | 子集化需 fonttools 之类的工具链；改前确认用户是否接受多一个脚本 |
| 低 | `js/search-index.js`(260KB) 每页同步加载 | 全文索引 7.7MB 已按需加载；轻量索引改懒加载会牺牲「打开即可搜」，需权衡 |
| 低 | `js/stories/103009.js` 与 `104001.js` 各有 1 条 `links.up` 长文本（157 / 125 字）未逐句拆分 | 38/46 篇已带 `points` 数组；另 8 篇（103001–103006、103011、103014）最长字段 ≤118 字，本就无需拆 |
| 低 | 剧情页期别标签写「103期(2023.4~2024.3)」，而首章数据 `date=2023-03-31` | 口径小瑕疵，改前确认用户想以哪个为准 |
| 低 | 分享 meta 为静态默认值，仅详情页动态更新 | 设计如此，无需改 |
| 不做 | 引入框架 / 打包 / 依赖 | 违反作业约束 |
| 不做 | 数据页音乐联动 | 用户已明确要求删除，测试有断言 |
| 不做 | 桥接图恢复「兼任」 | 用户已明确要求排除 |

---

## 10. 协作偏好（用户怎么工作）

- **先给方案再动手**：需求不清时列**带排序的选项**（数字/字母编号），等用户挑；确认「可以开始」后**一路做到底**，不要每步回来请示，只有卡点才给 A/B。
- **视觉改版先做一页样板**：出截图 → 来回几轮 → 再批量套用；不要一上来全站铺开。
- **常驻 UI 要克制**：导航/概览轴极简、滚动后才淡入、悬停才出标签；页内二级导航不吸顶。
- **拼图用平铺网格 + 本地素材**，不要旋转扇形、不要纯色块。
- **长文本在数据层拆句**（逐句 `points` + 悬挂缩进），不要靠 CSS 硬拆；引用标注弱化（10.5px 灰、hover 才出下划线）。
- **列表视图里也要有管理入口**：只在详情弹窗里提供删除/编辑，用户会认为「功能缺失」。
- **批量子代理**：一个代理一个单元、独占输出文件、并发 ≤5（8 会 429）、用 mtime 判死代理、行号回原文交叉核对。
- **不要碰 Windows 系统层**：不做 GUI 自动化，不 kill 用户自己管理的服务/启动器进程；只清理自己创建的临时文件与自己起的临时 Chrome profile（按命令行匹配 `HasuMall*.tmp-chrome` 再 kill）。

---

## 11. 踩过的坑（省时间）

1. **全局 `img { max-width: 100% }`** 会把百分比放大的绝对定位图片压死（首页头像拼图曾经只露躯干）→ 局部加 `max-width: none`。
2. **`querySelector("[data-global-era]")`** 命中的是第一个按钮而不是容器 → 用类选择器 `.viz-global-era`。
3. **`file://` 下 `history.pushState/replaceState` 抛 SecurityError** → 一律 try/catch，且失败后仍要继续执行渲染。
4. **`.cat-block` 是 grid**：子元素默认只占一格，标题要 `grid-column: 1 / -1`。
5. **bash heredoc / `node -e` 里的正则会被转义吃掉**（`\/`、`\s`、`\{` 变形）→ 改正则用 Edit 工具做精确替换，别用 shell 拼接。
6. **PowerShell 变量在 bash `-Command` 里插值失败** → 落成 `.ps1` 再跑。
7. **无头 Chrome 对 fragment / JS 滚动不总是生效，iframe 包一层会白屏** → 用 CDP 显式 `Runtime.evaluate` 滚动后截图。
8. **测试 stub 触发的事件处理器用 `this`** → 必须 `fn.call(el)`，不能直接 `fn()`。
9. **称呼统计里「パイ」是「センパイ」的子串** → 判定顺序必须把敬称放在 パイ 之前，但 ちゃん/さま 最先。
10. **全局给 a/button 设 `position:relative; overflow:hidden`（涟漪宿主）会压过弹窗遮罩/关闭按钮的 `position:absolute`** → 必须包在 `:where(...)` 里做零特异性；写全局元素选择器时永远不要在有胜算的特异性上设置定位/溢出。
11. **拼接 HTML 属性时忘了先闭合前一个引号**：`data-part="' + pi + (新属性) + '" title="'` 会渲染成 `data-part="0 data-line=" 0-0""` —— 标签依旧配平、静态正则断言全绿，**只有真实浏览器能发现**。加属性要另起一个完整的 `attr="值"`；`test-story-detail.mjs` 已加「注记属性闭合」断言兜底。
12. **in-app browser 的 `pressKey` / `automation.click` 在后台标签不送达页面**（keydown 探针收到 0 个事件、点卡片也不触发），但 `evaluateScript`、`getComputedStyle`、CSSOM 遍历可靠。行为改动因此只能核对到「代码与规则正确」这一层，Esc / Tab 焦点陷阱 / 真实点击必须人工过；同一原因下 CSS 过渡与 `behavior:"smooth"` 也不推进，别把「没动画」当缺陷。
13. **`scenes[].part` 必须与 `parts[].label` 一字不差**：`main.js` 用 `partIdx[sc.part]` 精确查表决定「展开全文剧本并定位到该节」。批量改写时若对分节名做过任何归一化（抹空格、`間`→`间`），跳转按钮会**静默消失**而标签配平、字数、注记断言全部照绿。改写脚本落盘后跑一遍分节名回正，`test-story-detail.mjs` 的「分节可定位」断言就是为此加的。
14. **`html { scroll-behavior: smooth }` 会接管 `scrollIntoView({behavior:"auto"})`**：深链 `?line=` 要求一步到位，必须写 `behavior: "instant"`；否则在不可见 / 后台标签里根本不推进，看起来像「跳转失效」。同理，行号在 `js/stories-ja/` 里，深链定位必须放进 `ensureJa()` 回调，不能在渲染时同步找 DOM。
15. **NFKC 会改变字符串长度**（`…` → `...`），所以「归一化后的下标」不能拿去切原串。`foldParts()` 因此逐字归一化并记录源码区间 `st/en`，否则搜索结果的高亮会整体偏移。`FOLD_MAP` 的键值两串长度必须相等（曾 10 键对 9 值，导致 `ょ`→`わ` 的连锁错位），builder 侧已加断言。

---

## 12. 新对话上手 checklist

```bash
cd "D:/作业/前端开发高阶/HasuMall"
node tools/test-features.mjs        # 期望 FEATURES-OK
node tools/test-banner-probe.mjs    # 期望 BANNER-LOADING-OK
node tools/test-story-detail.mjs    # 期望「story-detail 渲染校验通过」
node tools/test-char-colors.mjs     # 期望「角色页着色校验通过」
node tools/test-music-detail.mjs    # 期望 MUSIC-DETAIL-OK
node tools/test-music-teams.mjs     # 期望 MUSIC-TEAMS-OK
python -m http.server 5173          # 需要浏览器验证时；结束记得停
```

阅读顺序建议：`README.md` → 本文 §6（canon 口径）→ 要改的那块的 `tools/build-*.mjs` 或 `js/*.js`。
改数据口径的完整闭环：**改 builder → 重跑生成 → 跑 test-features → 浏览器核对 → 清理临时文件**。

配套过程文档（课程作业用）在 `docs/`：

- `docs/01-需求沟通文档.md`：需求来源、41 条决策记录（D-01~D-41）、FR/NFR 清单、变更时间线、未决项
- `docs/02-开发流程文档.md`：流程总览、目录命名约定、数据管线三铁律、编码规范、批量作业规范、风险登记册
- `docs/03-设计文档.md`：架构与选型、模块函数表、数据 schema、称呼抽取管线、手写 PCA、14 图表编码、设计系统、已否决方案
- `docs/04-测试文档.md`：六层测试策略、逐 harness 断言清单（238 条主回归）、canon 校验方法、当前状态（7 绿）、人工验收清单、缺陷记录 B-01~B-31
