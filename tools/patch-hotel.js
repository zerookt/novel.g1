// 讓組員 4 的旅館檔載入 assets/s5.hotel/hotel-public.js（衣櫃隨時能開、床能躺、書桌椅子、萬能按鈕、廁所鏡子照得到人、字幕不顯示 emoji、接進遊戲）。
// 用法：node tools/patch-hotel.js
//
// 旅館檔是打包檔（約 7 MB，資料和 three.js 都壓在裡面），這支程式只在裡面插幾小段，之後改 hotel-public.js 就好：
//   1. import map：讓 hotel-public.js 用的 three.js 跟原檔同一版（r188，鏡子、人物模型要用）
//   2. 掛鉤 window.__hotel：把原檔主程式裡的場景、相機、玩家位置、劇情函式交出來（可以讀，也可以換掉）
//   3. <script src="hotel-public.js">：放在原檔主程式後面（不用 type="module"，file:// 直接打開才載得到）
// 可以重複執行：靠 PUBLIC-HOTEL 標記拿掉上一次插入的段落，再放新的進去。
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'assets', 's5.hotel', 'scene5-future-hotel.html');
let html = fs.readFileSync(file, 'utf8');

const strip = (s, a, b) => {
  for (;;) {
    const i = s.indexOf(a); if (i < 0) return s;
    const j = s.indexOf(b, i); if (j < 0) throw new Error('找不到結尾標記 ' + b);
    s = s.slice(0, i) + s.slice(j + b.length);
  }
};
const HOOK_A = '/*PUBLIC-HOTEL:START*/', HOOK_B = '/*PUBLIC-HOTEL:END*/';
const TAG_A = '<!--PUBLIC-HOTEL:START-->', TAG_B = '<!--PUBLIC-HOTEL:END-->';
const MAP_A = '<!--PUBLIC-HOTEL:IMPORTMAP-->', MAP_B = '<!--/PUBLIC-HOTEL:IMPORTMAP-->';
html = strip(html, HOOK_A, HOOK_B);
html = strip(html, TAG_A, TAG_B);
html = strip(html, MAP_A, MAP_B);

// 1. import map
const t = html.indexOf('</title>');
if (t < 0) throw new Error('找不到 </title>');
html = html.slice(0, t + 8) + MAP_A + '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"}}</script>' + MAP_B + html.slice(t + 8);

// 2. 掛鉤：插在主程式最後的 `})();` 前面（three.js 授權註解之前）
//    原檔的變數名稱是壓縮後的（組員重新打包後可能會變，要重新對照）：
//    Rn 場景、Tt 相機（z 朝上，旋轉順序 ZXY）、Qt 繪圖器、vt 玩家眼睛位置（z 是眼睛高度 1.6）、rt 原檔資料（window.A）、xt 各個模型、
//    Ii 房間裡的小東西（鏡子、螢幕、紙條）、Kt 劇情階段（1 大廳、3 房間晚上、4 廁所、5 出廁所、6 早上、7 衣櫃打開、8 暗角）、
//    tt 劇情進行中、mn 可以自由走動、Ni 目前在 lobby 還是 room、Gs 底部按鈕、Yc(x,y) 碰撞、Ud(dt,t) 每格呼叫、
//    kt(台詞) 說話、wt(按鈕…) 底部按鈕、_t(左右,上下) 轉頭、ii(路線,秒) 走路、gn(秒,f) 動畫、ct(毫秒) 等待、nh([x,y],f) 走到某處、
//    jc(提示) 上方提示、Vd(空間) 切換大廳／房間、pi 眼睛（0 閉上 1 張開）、fi/Gn 左右角度、es/ts 上下角度、rn 語言、th() 重畫文字、hl 介面文字、
//    Pd 可點的圓圈 [名稱, 位置, 什麼時候出現, 點了做什麼]、Y_ 3D 點→螢幕座標、tx 蓋章、Mx 退房、$d 開衣櫃、_x 睡覺、
//    Ns 牆上螢幕、yt 紙條、Pt 後製參數、Jt/re 音效、Os 反光材質、Ko 球型監視器、Yo 畫布貼圖、md 紙張
const VARS = ['Kt', 'tt', 'mn', 'Ni', 'Gs', 'Yc', 'Ud', 'Mx', '$d', 'Jd', 'xx', 'vx', 'yx', '_x', 'gx', 'mx', 'Yd', 'px', 'fx', 'Hd', 'ux', 'Wd', 'Gd',
  'tx', 'kt', 'wt', '_t', 'ii', 'gn', 'ct', 'nh', 'jc', 'Vd', 'pi', 'fi', 'Gn', 'es', 'ts', 'rn', 'th', 'Ns', 'yt', 'Bs', 'zs', 'Y_', 'Kc', 'cl', 'zr',
  'kr', 'Ed', 'Vr', 'X_', 'Jt', 're', 'Ds', 'Xd', 'Zd', 'qd', 'ks', 'el', 'Bd', 'Dr', 'Qc', 'Ir', 'En', 'di', 'W_', 'Zo', '$t'];
const vAcc = 'v:{' + VARS.map((n) => `get ${n}(){return ${n}},set ${n}(x){${n}=x}`).join(',') + '}';
const hook = HOOK_A + 'window.__hotel={Rn,Tt,Qt,vt,rt,Fr,Pt,Lr,Pd,hl,Os,Jc,Ko,Yo,md,al,Ut,pn,_n,get xt(){return xt},get Ii(){return Ii},get Qo(){return Qo},' + vAcc + '};' + HOOK_B;
const lic = html.lastIndexOf('/*! Bundled license information');
if (lic < 0) throw new Error('找不到授權註解，原檔格式變了');
const end = html.lastIndexOf('})();', lic);
if (end < 0) throw new Error('找不到主程式結尾');
html = html.slice(0, end) + hook + html.slice(end);

// 3. 載入 hotel-public.js（放在最後一個 </body> 前面）
const b = html.lastIndexOf('</body>');
if (b < 0) throw new Error('找不到 </body>');
html = html.slice(0, b) + TAG_A + '<script src="hotel-public.js"></script>' + TAG_B + html.slice(b);

fs.writeFileSync(file, html, 'utf8');
console.log('已更新', path.relative(process.cwd(), file), (html.length / 1e6).toFixed(1) + ' MB');
