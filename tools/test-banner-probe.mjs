// 无头校验：首页 Banner 直接引用真实扩展名，且不再使用扩展名探测（node tools/test-banner-probe.mjs）
import fs from "fs";
import path from "path";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = p => fs.readFileSync(path.join(ROOT, p), "utf8");

const html = read("index.html");
const js = read("js/main.js");
let fail = 0;
function ok(cond, msg) {
  if (cond) console.log("ok " + msg);
  else { fail++; console.log("FAIL " + msg); }
}

for (const src of ["images/banner-1.jpg", "images/banner-2.jpg", "images/banner-3.jpg"]) {
  ok(html.includes(`src="${src}"`), `首页直接引用 ${src}`);
  ok(fs.existsSync(path.join(ROOT, src)), `${src} 文件存在`);
}

ok(!html.includes('data-src="images/banner-'), "首页 Banner 不再使用 data-src 探测");
ok(!js.includes("probeImage"), "main.js 不再包含扩展名探针");
ok(html.includes('src="images/banner-1.jpg" alt="蓮ノ空女学院正门与樱花並木" loading="eager"'), "首屏 Banner 使用 eager 加载");
ok(html.includes('loading="lazy"'), "非首屏图片使用原生懒加载");

console.log(fail ? "Banner 加载校验失败" : "BANNER-LOADING-OK");
process.exit(fail ? 1 : 0);
