// 讓組員 2 的咖啡廳檔載入 assets/s1petcafe/cafe-public.js（加大空間：玻璃圓頂大廳、二樓環形陽台、樓梯）。
// 用法：node tools/patch-cafe.js
//
// 咖啡廳檔是壓縮過的打包檔（約 25 MB），這支程式只在裡面插幾小段，之後改 cafe-public.js 就好：
//   1. import map：讓 cafe-public.js 用的 three.js 跟原檔同一版（r188）
//   2. 走路範圍：原本寫死 x -7.2~7.2、y -13.7~-0.3，改成讀 window.__cafeB
//   3. 每格掛鉤：在原檔把玩家位置交給相機之前呼叫 window.__cafeF(dt)（二樓、樓梯的高度在這裡算）
//   4. 掛鉤 window.__cafe：把原檔主程式裡的場景、相機、玩家位置、碰撞函式交出來
//   5. <script src="cafe-public.js">：放在原檔主程式後面（不用 type="module"，file:// 直接打開才載得到）
// 可以重複執行：靠 PUBLIC-CAFE 標記拿掉上一次插入的段落，再放新的進去。
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'assets', 's1petcafe', 'scene1-digient-cat-cafe.html');
let html = fs.readFileSync(file, 'utf8');

const strip = (s, a, b) => {
  for (;;) {
    const i = s.indexOf(a); if (i < 0) return s;
    const j = s.indexOf(b, i); if (j < 0) throw new Error('找不到結尾標記 ' + b);
    s = s.slice(0, i) + s.slice(j + b.length);
  }
};
const HOOK_A = '/*PUBLIC-CAFE:START*/', HOOK_B = '/*PUBLIC-CAFE:END*/';
const TAG_A = '<!--PUBLIC-CAFE:START-->', TAG_B = '<!--PUBLIC-CAFE:END-->';
const MAP_A = '<!--PUBLIC-CAFE:IMPORTMAP-->', MAP_B = '<!--/PUBLIC-CAFE:IMPORTMAP-->';
html = strip(html, HOOK_A, HOOK_B);
html = strip(html, TAG_A, TAG_B);
html = strip(html, MAP_A, MAP_B);

// 1. import map
const t = html.indexOf('</title>');
if (t < 0) throw new Error('找不到 </title>');
html = html.slice(0, t + 8) + MAP_A + '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"}}</script>' + MAP_B + html.slice(t + 8);

// 2. 走路範圍
const CLAMP_OLD = 'At.x=en(At.x,-7.2,7.2),At.y=en(At.y,-13.7,-.3)';
const CLAMP_NEW = 'At.x=en(At.x,__cafeB[0],__cafeB[1]),At.y=en(At.y,__cafeB[2],__cafeB[3])';
if (html.includes(CLAMP_OLD)) html = html.replace(CLAMP_OLD, CLAMP_NEW);
else if (!html.includes(CLAMP_NEW)) throw new Error('找不到走路範圍那一段，原檔格式變了');

// 3. 每格掛鉤（在 Df 裡，t 是這一格的秒數）
const CAM_OLD = 'Eh[0]=At.x,Eh[1]=At.y,Ce.position.copy(At)';
const CAM_NEW = 'Eh[0]=At.x,Eh[1]=At.y,window.__cafeF&&__cafeF(t),Ce.position.copy(At)';
if (html.includes(CAM_OLD)) html = html.replace(CAM_OLD, CAM_NEW);
else if (!html.includes(CAM_NEW)) throw new Error('找不到相機那一段，原檔格式變了');

// 4. 掛鉤：插在主程式最後的 `})();` 前面（three.js 授權註解之前）
//    原檔的變數名稱是壓縮後的：Se 場景、Ce 相機、At 玩家眼睛位置（z 是眼睛高度 1.58）、qe 繪圖器、ye 原檔資料（window.A）、
//    qn 場景資料（tb 桌子、ch 椅子、np 客人）、js(x,y,半徑) 碰撞、wf 圓形障礙物、ra 三隻貓、Ft 麻糬、
//    _e 劇情階段、Me 劇情進行中、we 可以自由走動、Cn 語言、ht 音效、Ye(台詞) 說話、hi/ki 鏡頭要轉到的左右／上下角度、ci/Qs 目前角度、_s 載入完成。
//    組員重新打包後名稱可能會變，要重新對照。
//    v：劇情用到的函式和狀態，可以讀也可以換掉（逗貓棒、麻糬跟隨用）：
//      Kx 低頭看桌子底下、Qx 撿起逗貓棒（回憶影片→印章→d1~d3）、jx 站起來、tv 走出後門、Ye 說台詞、Xn 底部按鈕、
//      Dh 逗貓棒拿在手上的動畫、Wh 麻糬跟著走、Xi 看過哪些東西、Rn 地上的逗貓棒、ea 逗貓棒底下的光圈、Fl 橘貓追的光點、
//      Mi 黑貓、hn 橘貓、af 橘貓跳的路線、Sh 做一隻貓、yf 3D 點→螢幕座標、Oh 貓叫、Bh 腳步聲、er 呼嚕聲大小、Me/we 同上、lf 回憶配樂
//      _e 劇情階段（再訪時直接跳到 5：自由走動、走到後門就回街區）
const VARS = ['Kx', 'Qx', 'jx', 'tv', 'Ye', 'Xn', 'Dh', 'Wh', 'Xi', 'Rn', 'ea', 'Fl', 'Mi', 'hn', 'af', 'Sh', 'yf', 'Oh', 'Bh', 'er', 'Hi', 'Ie', 'Gh', 'Me', 'we', 'lf', '_e'];
const vAcc = 'v:{' + VARS.map((n) => `get ${n}(){return ${n}},set ${n}(x){${n}=x}`).join(',') + '}';
const hook = HOOK_A + 'window.__cafeB=window.__cafeB||[-7.2,7.2,-13.7,-.3];window.__cafe={Se,Ce,At,renderer:qe,data:ye,scene:qn,obstacles:wf,get cats(){return ra},get mochi(){return Ft},get stage(){return _e},get busy(){return Me},get free(){return we},get lang(){return Cn},get audio(){return ht},get ready(){return _s},get yaw(){return ci},get pitch(){return Qs},say:Ye,look(a,b){hi=a;ki=Math.max(-62,Math.min(50,b));ci=hi;Qs=ki},wrapHit(f){js=f(js)},' + vAcc + '};' + HOOK_B;
const lic = html.lastIndexOf('/*! Bundled license information');
if (lic < 0) throw new Error('找不到授權註解，原檔格式變了');
const end = html.lastIndexOf('})();', lic);
if (end < 0) throw new Error('找不到主程式結尾');
html = html.slice(0, end) + hook + html.slice(end);

// 5. 載入 cafe-public.js（放在最後一個 </body> 前面）
const b = html.lastIndexOf('</body>');
if (b < 0) throw new Error('找不到 </body>');
// 回憶影片用原檔自己的（組員決定）；要換回老 DV 3D 版：這裡加 <script src="cafe-memory.js"></script>，並把 cafe-public.js 的 USE_DV_MEMORY 改成 true
html = html.slice(0, b) + TAG_A + '<script src="cafe-public.js"></script>' + TAG_B + html.slice(b);

fs.writeFileSync(file, html, 'utf8');
console.log('已更新', path.relative(process.cwd(), file), (html.length / 1e6).toFixed(1) + ' MB');
