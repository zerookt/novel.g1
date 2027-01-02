// 讓組員 6 的記憶輸出終端（assets/s3.memory/scene3-mind-uploading-terminal.html）可以放進遊戲。
// 用法：node tools/patch-memory.js（組員重新上傳 3D 場景檔之後要再跑一次）
//
// 3D 場景檔是壓縮過的打包檔，這支程式只在裡面插幾小段，其餘都在 assets/s3.memory/memory-game.js：
//   1. <script src="memory-game.js">：放在主程式前面（語言要在主程式讀 localStorage 之前設好）
//   2. 撿起老相機 → __memRelic()
//   3. 第 3 枚印章動畫（N_）→ __memStamp()
//   4. 上傳後的黑屏文字跑完 → __memReset()（取代原本跳到 room-interactive.html）
//   5. 「進入下一站：搭車」→ __memExit()（取代原本跳到 scene4-frictionless-skyway.html）
// 單獨打開 3D 場景檔時 memory-game.js 不會定義這些函式，所以還是照原本的方式跳頁。
// 可以重複執行：已經插過的段落會跳過。
// 原檔的變數名稱是壓縮後的（N_ 印章、z_ 下一關網址、Ac 家裡網址、ei 存檔），組員重新打包後可能會變，要重新對照。
const fs = require('fs'), path = require('path');
const file = path.join(__dirname, '..', 'assets', 's3.memory', 'scene3-mind-uploading-terminal.html');
let html = fs.readFileSync(file, 'utf8');

function patch(label, oldS, newS) {
  if (html.includes(newS)) return;
  const n = html.split(oldS).length - 1;
  if (n !== 1) throw new Error(`${label}：找到 ${n} 處「${oldS}」，原檔格式變了`);
  html = html.replace(oldS, () => newS);
}

// 1. 橋接程式（放在 window.A 資料前面）
const TAG = '<script src="memory-game.js"></script>';
if (!html.includes(TAG)) {
  const i = html.indexOf('<script>window.A=');
  if (i < 0) throw new Error('找不到 <script>window.A=，原檔格式變了');
  html = html.slice(0, i) + '<!--GAME-MEMORY-->' + TAG + '\n' + html.slice(i);
}
// 2～5. 掛鉤
patch('撿起相機', 'ei.set("relic-camera","1")', 'ei.set("relic-camera","1"),window.__memRelic&&__memRelic()');
patch('印章', 'function N_(){', 'function N_(){window.__memStamp&&__memStamp();');
patch('上傳後重來', 'if(/^http/.test(location.protocol))try{if((await fetch(Ac', 'if(window.__memReset)return __memReset();if(/^http/.test(location.protocol))try{if((await fetch(Ac');
patch('下一站', 'location.href=z_}', 'window.__memExit?__memExit():location.href=z_}');
// 6. 進門後不出現底部「先看看地上的東西／直接走到巨大電腦前」兩個按鈕（組員 2027-01-02 要求）：
//    自己走過去，靠近了才出現圓點，點圓點就跟原本按按鈕一樣
//    相機在 (2.15, 11.2)，3.2 m 內出現；巨大電腦在 (0, Tr)，7.5 m 內出現（走路範圍最多到 y 11.7）
patch('拿掉進門按鈕', 'Yi(["b1",Pd],["b1b",Wc]),', '/*no-b1*/');
patch('相機靠近才出現', '()=>ni&&Rn===1&&!qo,Pd]', '()=>ni&&Rn===1&&!qo&&Math.hypot(xe.x-2.15,xe.y-11.2)<3.2,Pd]');
// 7. 上傳後不提示會回到家裡（組員 2027-01-02 要求）：y3「正在回到這一天的開始……」改成「Goodbye. / 再見。」，
//    讓玩家以為這關結束了；說完就強制休眠（memory-game.js 的 __memReset 讓字暗掉），再睜眼就是家裡
//    原本 y3 的配音念的是舊句子，把它的鍵改名成 y3old 就不會播（新句沒有配音，字幕停 2.8 秒）
patch('y3 改成再見', '"y3":["Returning to the beginning of this day...","正在回到這一天的開始……"]', '"y3":["Goodbye.","再見。"]');
patch('y3 舊配音不播', '"y3":"SUQz', '"y3old":"SUQz');
if (html.includes('for(let n of["y1","y2"])')) html = html.replace('for(let n of["y1","y2"])', 'for(let n of["y1","y2","y3"])');   // 上一版拿掉了 y3，放回來
patch('電腦靠近才出現', '()=>ni&&Rn===1,Wc]', '()=>ni&&Rn===1&&Math.hypot(xe.x,xe.y-Tr)<7.5,Wc]');

fs.writeFileSync(file, html, 'utf8');
console.log('已更新', path.relative(process.cwd(), file), (html.length / 1e6).toFixed(1) + ' MB');
