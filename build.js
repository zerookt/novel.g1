#!/usr/bin/env node
/* =====================================================================
 * build.js — 把所有場景合併成一個 game.html
 * ---------------------------------------------------------------------
 * 用法：
 *   node build.js           合併一次
 *   node build.js --watch   一直開著，任何場景存檔就自動重新合併
 *
 * 它會做的事：
 *   1. 讀 src/game.template.html（遊戲外殼）
 *   2. 把 src/engine.css、src/engine.js 直接貼進去
 *   3. 依檔名順序讀 scenes/*.html，只取每個檔案裡
 *      <!-- SCENE:START --> 到 <!-- SCENE:END --> 之間的內容
 *   4. 輸出成「單一檔案、不依賴其他檔案」的 game.html
 *
 * 推上 GitHub 後，GitHub Actions 也會自動跑這支程式，
 * 所以就算忘記在自己電腦上合併，game.html 也會被更新。
 * ===================================================================== */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SCENE_DIR = path.join(ROOT, 'scenes');
const OUT = path.join(ROOT, 'game.html');
const START = '<!-- SCENE:START -->';
const END = '<!-- SCENE:END -->';

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

function build() {
  const template = read('src/game.template.html');
  const css = read('src/engine.css');
  const js = read('src/engine.js');

  const files = fs.readdirSync(SCENE_DIR).filter((f) => f.endsWith('.html')).sort();
  const parts = files.map((f) => {
    const src = fs.readFileSync(path.join(SCENE_DIR, f), 'utf8').replace(/\r\n/g, '\n');
    const a = src.indexOf(START);
    const b = src.indexOf(END);
    if (a < 0 || b < 0 || b < a) {
      throw new Error(`scenes/${f} 缺少 ${START} 或 ${END} 標記，請檢查。`);
    }
    return `\n<!-- ======== 來自 scenes/${f} ======== -->\n${src.slice(a + START.length, b).trim()}\n`;
  });

  // 把 ../assets/ 裡的圖片直接打包進 game.html（變成 data URI），繳交時只需要一個檔案
  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm' };
  const used = new Set(), missing = new Set(), cache = {};
  // 整份 HTML（例如 3D 房間）：<!-- INLINE-TEXT:../assets/home/room-game.html AS 變數名 -->
  // 會變成 <script>window.變數名 = "整份檔案的文字";</script>，場景再用 Blob 放進 iframe
  const inlineText = (s) => s.replace(/<!--\s*INLINE-TEXT:\.\.\/assets\/([\w\-./]+)\s+AS\s+(\w+)\s*-->/g, (m, name, varName) => {
    const file = path.join(ROOT, 'assets', name);
    if (!fs.existsSync(file)) { missing.add(name); return ''; }
    used.add(name);
    const text = fs.readFileSync(file, 'utf8');
    const lit = JSON.stringify(text).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
    return `<script>window.${varName}=${lit};</script>`;
  });
  const inlineAssets = (s) => s.replace(/\.\.\/assets\/([\w\-./]+\.[A-Za-z0-9]+)/g, (m, name) => {
    const file = path.join(ROOT, 'assets', name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { missing.add(name); return 'assets/' + name; }
    if (!cache[name]) {
      const buf = fs.readFileSync(file);
      const ext = name.split('.').pop().toLowerCase();
      cache[name] = `data:${MIME[ext] || 'application/octet-stream'};base64,${buf.toString('base64')}`;
      if (buf.length > 1.5 * 1024 * 1024) console.warn(`⚠ assets/${name} 有 ${(buf.length / 1048576).toFixed(1)} MB，建議壓縮到 1 MB 以內（例如用 squoosh.app）`);
    }
    used.add(name);
    return cache[name];
  });
  // 先把文字型的大檔案抽出來，避免裡面的 ../assets/ 被誤換
  const textBlocks = [];
  for (let i = 0; i < parts.length; i++) {
    parts[i] = inlineText(parts[i]).replace(/<script>window\.\w+=".*?";<\/script>/gs, (m) => { textBlocks.push(m); return `\u0000TEXT${textBlocks.length - 1}\u0000`; });
    parts[i] = inlineAssets(parts[i]).replace(/\u0000TEXT(\d+)\u0000/g, (m, k) => textBlocks[+k]);
  }

  const notice = '<!-- ⚠ 這個檔案由 build.js 自動產生，請不要直接修改！要改場景請改 scenes/ 資料夾，再執行 node build.js -->';
  const out = template
    .replace('<head>', () => `<head>\n${notice}`)
    .replace('/*__ENGINE_CSS__*/', () => css)
    .replace('/*__ENGINE_JS__*/', () => js)
    .replace('<!--__SCENES__-->', () => parts.join(''));

  fs.writeFileSync(OUT, out, 'utf8');
  const kb = (Buffer.byteLength(out) / 1024).toFixed(1);
  console.log(`✔ game.html 已更新（${files.length} 個場景，${kb} KB）：${files.join(', ')}`);
  if (used.size) console.log(`  已打包 ${used.size} 張圖片：${[...used].join(', ')}`);
  if (missing.size) console.log(`  還沒有的圖片（暫時用插圖代替）：${[...missing].join(', ')}`);
}

try {
  build();
} catch (err) {
  console.error('✘ 合併失敗：' + err.message);
  process.exitCode = 1;
}

if (process.argv.includes('--watch')) {
  console.log('… 監看中，存檔就會自動合併（按 Ctrl+C 結束）');
  let t = null;
  const rebuild = () => { clearTimeout(t); t = setTimeout(() => { try { build(); } catch (e) { console.error('✘ ' + e.message); } }, 150); };
  fs.watch(SCENE_DIR, rebuild);
  fs.watch(path.join(ROOT, 'src'), rebuild);
}
