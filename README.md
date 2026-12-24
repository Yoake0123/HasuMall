# 蓮ノ空モール · Hasunosora's Mall

《Link! Like! Love Live!》蓮ノ空女学院スクールアイドルクラブ 主题介绍站。
原生 HTML / CSS / JavaScript，无框架、无运行时依赖，双击 `index.html` 即可浏览。

## 页面

| 文件 | 内容 |
| --- | --- |
| `index.html` | 首页：轮播、学院介绍、栏目入口、四支小队 |
| `characters.html` | 角色图鉴：小队筛选、角色弹窗 |
| `story.html` | 剧情时间线：46 篇活动记录，按期别筛选 |
| `story-detail.html?id=105012` | 单篇详情：分话精读 + 中日对照全文（可切「中日对照 / 仅中文 / 仅日文」，每句标原文行号） |
| `music.html` | 音乐作品：按发行体系分类 |
| `music-detail.html?id=...` | 发行详情：曲目表与本地音频播放器 |
| `visualization.html` | 数据可视化：对话、主题、角色共 14 张图表 |

全站通用：搜索（`Ctrl K`，可检索日文原文台词）、回到顶部、右侧概览轴（区块 ≥ 3 时出现；滚到「中日对照全文」时该点位就地展开为 **Part 子级短横**，窄屏 ≤1024px 改为剧本区顶部的细进度条）、移动端导航、页脚作者署名（GitHub / 哔哩哔哩外链）。

## 目录

```
css/                 样式（style / features / visualization）
fonts/               本地字体（Shippori Mincho 标题明朝体；misans/ MiSans 无衬线，384 个 unicode-range 子集按需加载）
js/                  页面脚本与生成的数据
js/stories/          46 篇剧情数据（window.STORY_PAGE）
js/stories-ja/       46 篇日文原文（window.STORY_JA，含原文物理行号）
tools/               数据生成与校验脚本（Node）
images/              图片与 favicon
LLLLstories/         原始语料：目录、译文、分话精读
```

## 本地运行

直接双击 `index.html` 即可（静态资源均为相对路径）。
如果浏览器限制本地文件读取，或需要测试分享链接，启动一个静态服务器：

```bash
python -m http.server 5173
# 打开 http://127.0.0.1:5173/
```

## 数据管线

Node 20.11+（脚本使用 `import.meta.dirname`）。原始语料位于 `LLLLstories/`。

```bash
# 1. 剧情单篇数据 → js/stories/*.js（⚠ 会覆盖手工精读，见 HANDOFF §4.3）
node tools/build-story-data.mjs

# 2. 日文原文 + 原文行号 → js/stories-ja/*.js（--check 只校验不写）
node tools/build-story-ja.mjs

# 3. 全站搜索索引 → js/search-index.js（轻量）+ js/search-fulltext.js（按需加载，含日文原文）
node tools/build-search-index.mjs

# 4. 可视化统计 → js/analytics-data.js
node tools/build-analytics.mjs
```

音乐数据由 `tools/build-music-data.mjs`、`build-music-files.mjs` 等脚本从本地资料生成，已随仓库提供，一般无需重跑。
生成文件请勿手工编辑，重新运行对应脚本即可覆盖。

## 测试

```bash
node tools/test-features.mjs        # FEATURES-OK：搜索索引、统计口径、页面接入、视觉令牌（287 条）
node tools/test-banner-probe.mjs    # BANNER-LOADING-OK：首屏与懒加载
node tools/test-story-detail.mjs    # 剧情详情渲染（46 篇全量）、标签配平、分节可定位、行号锚点、file:// 翻页
node tools/test-story-ja.mjs        # STORY-JA-OK：中日逐行对齐、原文行号口径、3,891 处引用可命中、假名折叠（25 条）
node tools/test-char-colors.mjs     # 12 张角色卡与弹窗的代表色取色
node tools/test-music-detail.mjs    # MUSIC-DETAIL-OK：播放器 5 个场景
node tools/test-music-teams.mjs     # MUSIC-TEAMS-OK：音乐页小队分节
node tools/test-browser.mjs         # BROWSER-CHECK-OK：无头 Chrome 走 file:// 巡检 9 个页面场景（控制台零错误、零失败请求、剧本展开行号、音频实测）
```

## 过程文档

`docs/` 下为课程作业过程文档：[需求沟通](docs/01-需求沟通文档.md) · [开发流程](docs/02-开发流程文档.md) · [设计](docs/03-设计文档.md) · [测试](docs/04-测试文档.md)；[HANDOFF.md](HANDOFF.md) 为项目交接说明。

## 说明

- 称呼矩阵只统计单人台词中的直接称呼；合词、独白与代词不计入。
- 同一名字的汉字 / 假名 / 简体写法会合并为一个词条；固定昵称与带尾缀称呼单独统计。
- 术语统一：日文「咲く / 花咲く」的中译一律用**绽放**，全站与语料里不再出现「开花」（105006 第 587 行原成语「开花结果」按原意改为「结出果实」）。
- 术语统一：日文「蓮ノ空」的中译统一为**莲之空**（含校名 莲之空女学院）、「スクールアイドルクラブ」统一为**学园偶像俱乐部**；页脚品牌行与 meta 描述保留官方日文原名。
- 术语统一：中文里的片假名残留已按词表归一——**绽放地图 / 爆火 / 未来 / 任性 / 小队 / 舞台 / 英雄 / 练习模式 / 死亡金属 / 丝带 / 红豆寒天冻 / 举报拉黑 / 东茶屋街 / 大嗓门锦标赛 / BGP联盟 / 牙签寺 / 哈啰めぐ**；「蓮ノ大三角／小三角／小四边形／三连华／湖」统一为**莲之…**。官方曲名与洗牌小队名（『レディバグ』『ミルク』『BANG YOU グラビティ』『ハロめぐ讃歌』、「かほめぐ♡じぇらーと」「蓮ノ休日」）保留日文原称，与音乐页同源；完整口径见 `LLLLstories/分析/00-总览与译名对照.txt` 第七节。
- **原文行号是全站唯一引用口径**：正文每句左侧的行号 = `LLLLstories/原文/<篇名>.txt` 的物理行号（文件头占第 1–7 行，Part 1 首句为第 8 行）。分话精读里的「第 N 行」按此定位，中日译文逐行严格对齐（46 篇 / 55,553 行实测 0 错位）。
- 日文原文与行号放在 `js/stories-ja/`，展开剧本时按需注入；载入失败会提示并回落为纯中文（无行号），不影响阅读。
- 全文搜索索引约 8 MB（中译 + 日文原文 + 原文行号），首次点击“搜索剧情全文”时才加载；检索前对假名做清浊音与片假名折叠，`ワタシ / わたし`、`ライブ / らいふ` 互为同形。
- 数据可视化页的期别筛选会写入 URL（`?role=` / `?dialogue=` / `?chord=` / `?team=`），可分享与后退恢复。
- 分享 meta 为静态默认值；详情页载入后会用作品标题更新 `og:title` / `og:description`。
