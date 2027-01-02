// 讓組員 3 的公園檔載入 assets/s2park/park-public.js（遊客、入園資訊牌、人聲）。
// 用法：node tools/patch-park.js
//
// 公園檔是壓縮過的打包檔（約 24 MB），這支程式只在裡面插三小段，之後改 park-public.js 就好：
//   1. import map：讓 park-public.js 用的 three.js 跟原檔同一版（r188）
//   2. 掛鉤 window.__park：把原檔主程式裡的場景、相機、玩家位置、碰撞函式交出來
//   3. <script src="park-public.js">：放在原檔主程式後面
// 可以重複執行：會先拿掉上一次插入的段落（靠 PUBLIC-PARK 標記），再放新的進去。
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'assets', 's2park', 'scene2-cooling-basin-park.html');
let html = fs.readFileSync(file, 'utf8');

const strip = (s, a, b) => {
  for (;;) {
    const i = s.indexOf(a); if (i < 0) return s;
    const j = s.indexOf(b, i); if (j < 0) throw new Error('找不到結尾標記 ' + b);
    s = s.slice(0, i) + s.slice(j + b.length);
  }
};
const HOOK_A = '/*PUBLIC-PARK:START*/', HOOK_B = '/*PUBLIC-PARK:END*/';
const TAG_A = '<!--PUBLIC-PARK:START-->', TAG_B = '<!--PUBLIC-PARK:END-->';
const MAP_A = '<!--PUBLIC-PARK:IMPORTMAP-->', MAP_B = '<!--/PUBLIC-PARK:IMPORTMAP-->';
html = strip(html, HOOK_A, HOOK_B);
html = strip(html, TAG_A, TAG_B);
html = strip(html, MAP_A, MAP_B);

// 1. import map
const t = html.indexOf('</title>');
if (t < 0) throw new Error('找不到 </title>');
html = html.slice(0, t + 8) + MAP_A + '<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"}}</script>' + MAP_B + html.slice(t + 8);

// 2. 掛鉤：插在主程式最後的 `})();` 前面（three.js 授權註解之前）
//    原檔的變數名稱是壓縮後的：ve 場景、ye 相機、Ot 玩家位置、Kr 地面高度、me 劇情階段、
//    ts 已開始、Xe 劇情進行中、Vn 語言、Et 音效、El 走路碰撞、Rl 場景資料（cl 是灌木叢）、
//    Wr 解碼好的配音、st 麻糬（pos 位置、z 高度）、Zr 正在播的台詞、Hn/mi 鏡頭要轉到的左右／上下角度、$r 角度換算、Je 繪圖器、Li 故障特效強度。
//    組員重新打包後名稱可能會變，要重新對照。
const hook = HOOK_A + 'window.__park={ve,ye,Ot,Kr,data:Rl,voices:Wr,cat:st,renderer:Je,get glitch(){return Li},set glitch(v){Li=v},get me(){return me},get ts(){return ts},get busy(){return Xe},get lang(){return Vn},get audio(){return Et},get line(){return Zr},look(a,b){Hn=$r(a);mi=Math.max(-62,Math.min(55,b))},wrapWalk(f){El=f(El)},wrapGround(f){Kr=f(Kr)}};' + HOOK_B;
const lic = html.lastIndexOf('/*! Bundled license information');
if (lic < 0) throw new Error('找不到授權註解，原檔格式變了');
const end = html.lastIndexOf('})();', lic);
if (end < 0) throw new Error('找不到主程式結尾');
html = html.slice(0, end) + hook + html.slice(end);

// 3. 載入 park-public.js（放在最後一個 </body> 前面）
const b = html.lastIndexOf('</body>');
if (b < 0) throw new Error('找不到 </body>');
html = html.slice(0, b) + TAG_A + '<script src="park-public.js"></script>' + TAG_B + html.slice(b);

fs.writeFileSync(file, html, 'utf8');
console.log('已更新', path.relative(process.cwd(), file), (html.length / 1e6).toFixed(1) + ' MB');
