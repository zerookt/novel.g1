// 讓組員 5 的飛天車（assets/s4.flying_car/scene4-frictionless-skyway.html）可以放進遊戲，並加上觸控玻璃和左側服務螢幕。
// 用法：node tools/patch-car.js（組員重新上傳 3D 場景檔之後要再跑一次）
//
// 3D 場景檔是壓縮過的打包檔，這支程式只在裡面插幾小段，其餘都在 assets/s4.flying_car/car-public.js：
//   1. <script src="car-public.js">：放在主程式前面（語言要在主程式讀 localStorage 之前設好）
//   2. 摸到門縫裡的車票（第 3 段）→ __carRelic()
//   3. 第 4 枚印章動畫（W_）→ __carStamp()
//   4. 「走進旅館」→ __carExit()（取代原本跳到 window.NEXT）
//   5. 主程式最後：把鏡頭、場景、座艙這些東西交給 __carInit()（觸控玻璃、左側螢幕用）
// 單獨打開 3D 場景檔時 car-public.js 也會載入：觸控玻璃和左側螢幕照樣有，只是不會通知遊戲。
// 可以重複執行：已經插過的段落會跳過。
// 原檔的變數名稱是壓縮後的（Ot 場景、xt 鏡頭、mt 鏡頭位置、es 目前第幾段、jt 忙碌中、Br 正在說的台詞、qt 語言、
// Qn 擋風玻璃上的系統提醒、Ko 畫布貼圖、Ns 發光材質、qe/wt/N 是 three.js 的 Mesh/PlaneGeometry/Vector3），
// 組員重新打包後可能會變，要重新對照。
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'assets', 's4.flying_car', 'scene4-frictionless-skyway.html');
let html = fs.readFileSync(file, 'utf8');

function patch(label, oldS, newS) {
  if (html.includes(newS)) return;
  const n = html.split(oldS).length - 1;
  if (n !== 1) throw new Error(`${label}：找到 ${n} 處「${oldS}」，原檔格式變了`);
  html = html.replace(oldS, () => newS);
}

// 1. 程式（放在 window.A 資料前面）
const TAG = '<script src="car-public.js"></script>';
if (!html.includes(TAG)) {
  const i = html.indexOf('<script>window.A=');
  if (i < 0) throw new Error('找不到 <script>window.A=，原檔格式變了');
  html = html.slice(0, i) + '<!--GAME-CAR-->' + TAG + '\n' + html.slice(i);
}
// 2～4. 掛鉤
patch('撿起車票', 'async function j_(){jt=!0,es=3;', 'async function j_(){jt=!0,es=3;window.__carRelic&&__carRelic();');
patch('印章', 'function W_(){', 'function W_(){window.__carStamp&&__carStamp();');
patch('下一站', 'await _t(400),window.NEXT){', 'await _t(400),window.__carExit)return __carExit();if(window.NEXT){');
// 5. 交出內部物件（放在主程式最後的 `})();` 前面）
const HOOK = '/*CAR-HOOK*/window.__carInit&&__carInit({Ot,xt,Yt,Vr,mt,Ko,Ns,Mesh:qe,Plane:wt,V3:N,ji,Rt,G_,dl,wn,kr,' +
  'get gt(){return gt},get Qn(){return Qn},get Ls(){return Ls},get lang(){return qt},get stage(){return es},get busy(){return jt},' +
  'get line(){return Br},get audio(){return _e},get started(){return Bs},get ready(){return Os},get route(){return Ir},' +
  'get yaw(){return Ri},get pitch(){return Lr},look:Rt});/*CAR-HOOK-END*/';
if (!html.includes('/*CAR-HOOK*/')) {
  const lic = html.lastIndexOf('/*! Bundled license information');
  if (lic < 0) throw new Error('找不到授權註解，原檔格式變了');
  const end = html.lastIndexOf('})();', lic);
  if (end < 0) throw new Error('找不到主程式結尾');
  html = html.slice(0, end) + HOOK + html.slice(end);
}

fs.writeFileSync(file, html, 'utf8');
console.log('已更新', path.relative(process.cwd(), file), (html.length / 1e6).toFixed(1) + ' MB');
