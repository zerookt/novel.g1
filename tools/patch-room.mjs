#!/usr/bin/env node
/* =====================================================================
 * tools/patch-room.mjs — 把 3D 房間接進遊戲
 * ---------------------------------------------------------------------
 * 讀：assets/home/room-interactive.html（組員做的原始 3D 房間，不會被修改）
 * 寫：assets/home/room-game.html（遊戲用的版本）
 *
 * 只做最小的修改：
 *   1. 茶几上多一個「卡片」圓點（空白集章卡）
 *   2. 點圓點時通知遊戲（postMessage），讓遊戲顯示集章卡、決定能不能出門
 *   3. 拿到卡片之後，點「門」就會出門（前往場景 1）；拿到之前維持原本的台詞
 *   4. 固定中文、隱藏語言切換
 *
 * 原始房間有更新時，重新執行：node tools/patch-room.mjs
 * ===================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets/home/room-interactive.html');
const OUT = path.join(ROOT, 'assets/home/room-game.html');

// 🔧 卡片圓點的位置（房間座標 [x, y, 高度]）與點下去時轉頭的角度
const CARD_POS = '[1.34,.84,.46]';   // 茶几上那個深色扁平的東西

let s = fs.readFileSync(SRC, 'utf8');

function patch(name, find, replace) {
  const n = s.split(find).length - 1;
  if (n !== 1) throw new Error(`修改「${name}」失敗：找到 ${n} 處（應該剛好 1 處）。原始房間可能改過了，請檢查 tools/patch-room.mjs。`);
  s = s.replace(find, () => replace);
  console.log('  ✓ ' + name);
}

// 1. 新增卡片圓點
patch('新增卡片圓點',
  '["bed",[0,1.2,.6],null]]',
  `["bed",[0,1.2,.6],null],["card",${CARD_POS},[-64,-20]]]`);
patch('卡片的中文名稱',
  'bed:"\\u5E8A",',
  'bed:"\\u5E8A",card:"\\u5361\\u7247",');
patch('卡片的英文名稱',
  'bed:"Bed",',
  'bed:"Bed",card:"Card",');

// 2 & 3. 點圓點時通知遊戲；拿到卡片後門可以打開
patch('圓點互動接上遊戲',
  'function sc(i,t){Vn||(bu[i]=1,',
  'function sc(i,t){if(Vn)return;try{parent!==window&&parent.postMessage({room:"spot",k:i},"*")}catch{}' +
  'if(i==="card")return;if(i==="door"&&window.__roomExit){parent.postMessage({room:"exit"},"*");return}' +
  'Vn||(bu[i]=1,');
patch('接收遊戲的訊息',
  'function x0(i,t){',
  'addEventListener("message",m=>{let d=m.data||{};' +
  'if(d.room==="cardTaken"){window.__roomExit=!0;let c=ic.find(e=>e.k==="card");c&&(c.b.remove(),ic.splice(ic.indexOf(c),1))}' +
  'if(d.room==="say"&&un.lines[d.k])So(d.k)});' +
  'function x0(i,t){');
patch('醒來時通知遊戲',
  'Vn=!1,So("wake")',
  'Vn=!1,parent!==window&&parent.postMessage({room:"awake"},"*"),So("wake")');

// 4. 固定中文、隱藏語言切換
patch('固定中文',
  'try{Gn=localStorage.getItem("room-lang")||"zh"}catch{}',
  '');
patch('隱藏語言切換',
  '.hide{display:none!important}',
  '.hide{display:none!important}#lang{display:none!important}');

fs.writeFileSync(OUT, s);
console.log(`✔ 已輸出 ${path.relative(ROOT, OUT)}（${(Buffer.byteLength(s) / 1048576).toFixed(1)} MB）`);
