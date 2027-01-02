// 場景 3 記憶輸出終端：3D 場景 ↔ 遊戲的橋接。
// 由 tools/patch-memory.js 插在 3D 場景檔的主程式前面（單獨打開 3D 場景檔時什麼都不做）。
// 3D 場景 → 遊戲（postMessage，{ mem: … }）：
//   ready  載好了
//   relic  撿起老相機（記進集章卡的遺物清單）
//   stamp  拒絕上傳，跳出第 3 枚印章的動畫
//   reset  選了上傳，黑屏文字跑完（遊戲清空印章、回到場景 0）
//   exit   按下「進入下一站：搭車」
// 遊戲 → 3D 場景：網址後面的 #lang=zh / #lang=en（大廳選的語言）
(function () {
  var m = /lang=(zh|en)/.exec(location.hash);
  if (m) { try { localStorage.setItem('room-lang', m[1]); } catch (e) {} }   // 3D 場景一開始就讀這個決定語言
  if (window.parent === window) return;                                         // 單獨打開：照原本的方式跳頁
  var send = function (type) { try { parent.postMessage({ mem: type }, '*'); } catch (e) {} };
  window.__memRelic = function () { send('relic'); };
  window.__memStamp = function () { send('stamp'); };
  // 上傳後：黑屏的字慢慢暗掉（強制休眠），全黑停一下，再通知遊戲（遊戲直接讓主角在家裡睜眼）
  window.__memReset = function () {
    var p = document.querySelector('#void');
    if (p) { p.style.transition = 'opacity 2.6s ease-in'; p.style.opacity = '1'; }
    var t = document.querySelector('#void p');
    if (t) { t.style.transition = 'opacity 2.6s ease-in'; t.style.opacity = '0'; }
    setTimeout(function () { send('reset'); }, 3800);
  };
  window.__memExit = function () { send('exit'); };
  // 在遊戲裡：語言跟著大廳，左上角的小印章改由遊戲的集章卡顯示
  var st = document.createElement('style');
  // 手機直拿時，頂端提示往下移，避開遊戲左上角的場景名稱和目標
  st.textContent = '#lang,#mini{display:none!important}' +
    '@media(max-width:500px){#hint{top:calc(124px + env(safe-area-inset-top))}}';
  document.head.appendChild(st);
  addEventListener('load', function () { send('ready'); });
})();
