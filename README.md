# 蓮ノ空モール · Hasunosora's Mall

《Link! Like! Love Live!》蓮ノ空女学院スクールアイドルクラブ 主题介绍站。
原生 HTML / CSS / JavaScript，无框架、无运行时依赖，双击 `index.html` 即可浏览。

## 页面

| 文件 | 内容 |
| --- | --- |
| `index.html` | 首页：轮播、学院介绍、栏目入口、四支小队 |
| `characters.html` | 角色图鉴：小队筛选、角色弹窗 |
| `story.html` | 剧情时间线：46 篇活动记录，按期别筛选 |
| `story-detail.html?id=105012` | 单篇详情：分话精读 + 中文译本全文 |
| `music.html` | 音乐作品：按发行体系分类 |
| `music-detail.html?id=...` | 发行详情：曲目表与本地音频播放器 |
| `visualization.html` | 数据可视化：对话、主题、角色共 14 张图表 |

全站通用：搜索（`Ctrl K`）、回到顶部、右侧概览轴（区块 ≥ 3 时出现）、移动端导航。

## 目录

```
css/                 样式（style / features / visualization）
js/                  页面脚本与生成的数据
js/stories/          46 篇剧情数据（window.STORY_PAGE）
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
# 1. 剧情单篇数据 → js/stories/*.js
node tools/build-story-data.mjs

# 2. 全站搜索索引 → js/search-index.js（轻量）+ js/search-fulltext.js（按需加载）
node tools/build-search-index.mjs

# 3. 可视化统计 → js/analytics-data.js
node tools/build-analytics.mjs
```

音乐数据由 `tools/build-music-data.mjs`、`build-music-files.mjs` 等脚本从本地资料生成，已随仓库提供，一般无需重跑。
生成文件请勿手工编辑，重新运行对应脚本即可覆盖。

## 测试

```bash
node tools/test-features.mjs        # FEATURES-OK：搜索索引、统计口径、页面接入、视觉令牌（218 条）
node tools/test-banner-probe.mjs    # BANNER-LOADING-OK：首屏与懒加载
node tools/test-story-detail.mjs    # 剧情详情渲染、标签配平、file:// 翻页
node tools/test-char-colors.mjs     # 12 张角色卡与弹窗的代表色取色
node tools/test-music-detail.mjs    # MUSIC-DETAIL-OK：播放器 5 个场景
node tools/test-music-teams.mjs     # MUSIC-TEAMS-OK：音乐页小队分节
```

## 过程文档

`docs/` 下为课程作业过程文档：[需求沟通](docs/01-需求沟通文档.md) · [开发流程](docs/02-开发流程文档.md) · [设计](docs/03-设计文档.md) · [测试](docs/04-测试文档.md)；[HANDOFF.md](HANDOFF.md) 为项目交接说明。

## 说明

- 称呼矩阵只统计单人台词中的直接称呼；合词、独白与代词不计入。
- 同一名字的汉字 / 假名 / 简体写法会合并为一个词条；固定昵称与带尾缀称呼单独统计。
- 全文搜索索引约 4 MB，首次点击“搜索剧情全文”时才加载。
- 数据可视化页的期别筛选会写入 URL（`?role=` / `?dialogue=` / `?chord=` / `?team=`），可分享与后退恢复。
- 分享 meta 为静态默认值；详情页载入后会用作品标题更新 `og:title` / `og:description`。
