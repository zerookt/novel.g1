// 場景 4 飛天車：觸控玻璃、左側服務螢幕，以及 3D 場景 ↔ 遊戲的橋接。
// 由 tools/patch-car.js 插在 3D 場景檔的主程式前面；主程式跑完會呼叫 __carInit() 把鏡頭、場景交給這裡。
//
// 組員要求（2027-01-02）：
//   - 飛天車的玻璃就是觸控螢幕本身，最前方（擋風玻璃）是系統提醒
//       → 系統提醒是組員原本做的；這裡讓整片擋風玻璃可以點：點到哪裡就在玻璃上亮起漣漪，並標註窗外那個地方（但都「不是停靠點」）
//   - 乘客左右側都有電子螢幕，可以要求送餐、飲料、放音樂；玩家一個人坐左邊，只做左側那片
//       → 左側車窗玻璃下半部就是螢幕：可以左右滑動換頁（餐點／飲品／音樂／座艙），音樂是播放清單的樣子
//   ✏️ = 補寫的文字（畫面上的字），組員可以直接改
//
// 3D 場景 → 遊戲（postMessage，{ car: … }）：
//   ready  載好了
//   relic  摸到門縫裡的舊公車票（記進集章卡的遺物清單）
//   stamp  第 4 枚印章的動畫跳出來
//   exit   按下「走進旅館」
// 遊戲 → 3D 場景：網址後面的 #lang=zh / #lang=en（大廳選的語言）
(function () {
  'use strict';
  var m = /lang=(zh|en)/.exec(location.hash);
  if (m) { try { localStorage.setItem('room-lang', m[1]); } catch (e) {} }   // 主程式一開始就讀這個決定語言
  var embedded = window.parent !== window;
  if (embedded) {
    var send = function (type) { try { parent.postMessage({ car: type }, '*'); } catch (e) {} };
    window.__carRelic = function () { send('relic'); };
    window.__carStamp = function () { send('stamp'); };
    window.__carExit = function () { send('exit'); };
    // 在遊戲裡：語言跟著大廳，左上角的小印章改由遊戲的集章卡顯示；手機直拿時頂端提示往下移，避開遊戲左上角的場景名稱
    var st = document.createElement('style');
    st.textContent = '#lang,#mini{display:none!important}@media(max-width:500px){#hint{top:calc(124px + env(safe-area-inset-top))}}';
    document.head.appendChild(st);
    addEventListener('load', function () { send('ready'); });
  }

  window.__carInit = function (api) {
    window.__car = api;
    var wait = setInterval(function () {
      if (!api.ready || !api.gt || !api.Qn) return;
      clearInterval(wait);
      try { build(api); } catch (e) { console.error('car-public', e); }
    }, 100);
  };

  /* ================================================================
     文字（✏️ 全部是補寫的，組員可以改）
     ================================================================ */
  var TXT = {
    zh: {
      title: '座艙服務', sub: '左側 · 乘客 A',
      tabs: ['餐點', '飲品', '音樂', '座艙'],
      locked: '航線已鎖定', swipe: '左右滑動換頁',
      order: '送出', ordered: '已送出', preparing: '準備中', arrived: '已從左側扶手送出，請小心取用',
      adjusted: '（已依您的健康數據微調份量）',
      pickFirst: '請先點一個品項',
      meals: [
        ['最佳化早餐盒', '520 kcal · 依行程配比', 'box'],
        ['合成燕麥碗', '380 kcal · 低升糖', 'bowl'],
        ['溫熱蛋白湯', '210 kcal · 助眠配方', 'soup'],
        ['今日推薦', '依您的疲勞指數生成', 'star'],
      ],
      drinks: [
        ['氣泡水', '常溫 · 無糖', 'glass'],
        ['冷萃咖啡', '已降低咖啡因 · 配合睡眠排程', 'cup'],
        ['電解質飲', '依今日步數調配', 'bottle'],
        ['熱豆漿', '沿途無供應點', 'mug', 1],
      ],
      soyNo: '熱豆漿：本航線沿途沒有供應點。',
      playlist: '通勤專注 · 為您生成', by: 'Skyway Radio · 依心率自動排序',
      tracks: ['零摩擦', '雲層之上', '最短路徑', '低噪通勤', '晚霞（舊錄音）'],
      artists: ['Skyway Radio', 'Skyway Radio', 'Grid Ambient', 'Grid Ambient', '巷口收音機'],
      oldNo: '非最佳化內容，無法播放。',
      playing: '正在播放', paused: '已暫停',
      temp: '溫度', seat: '座椅按摩', tint: '車窗霧化', on: '開', off: '關',
      dest: '目的地', destName: '旅館', eta: '預計抵達', change: '變更目的地',
      changeNo: '航線已鎖定，無法變更。偏離航道將導致路網延誤 0.4 秒。',
      paused4: '為降低干擾，娛樂與服務已暫停', paused4b: '即將降落',
      glass: '觸控玻璃', glassTags: ['住宅區 C-12', '屋頂花園', '舊街區', '商辦大樓 A-7', '空中航道 3 號', '雲層', '公共陽台', '天橋'],
      notStop: '非停靠點', offRoute: '不在航線上',
      spot: '左側螢幕', hint: '左手邊的車窗就是觸控螢幕：可以點餐、點飲料、放音樂',
    },
    en: {
      title: 'Cabin Service', sub: 'Left side · Passenger A',
      tabs: ['Meals', 'Drinks', 'Music', 'Cabin'],
      locked: 'Route locked', swipe: 'Swipe for more',
      order: 'Order', ordered: 'Ordered', preparing: 'Preparing', arrived: 'Served from the left armrest. Careful, it\'s warm.',
      adjusted: '(Portion adjusted to your health data)',
      pickFirst: 'Tap an item first',
      meals: [
        ['Optimized breakfast box', '520 kcal · matched to itinerary', 'box'],
        ['Cultured oat bowl', '380 kcal · low glycemic', 'bowl'],
        ['Warm protein broth', '210 kcal · sleep formula', 'soup'],
        ['Today\'s pick', 'Generated from fatigue index', 'star'],
      ],
      drinks: [
        ['Sparkling water', 'Room temp · no sugar', 'glass'],
        ['Cold brew', 'Caffeine reduced for sleep plan', 'cup'],
        ['Electrolyte drink', 'Mixed for today\'s steps', 'bottle'],
        ['Hot soy milk', 'No vendor on this route', 'mug', 1],
      ],
      soyNo: 'Hot soy milk: no vendor along this route.',
      playlist: 'Commute Focus · made for you', by: 'Skyway Radio · sorted by heart rate',
      tracks: ['Zero Friction', 'Above the Haze', 'Shortest Path', 'Low-Noise Commute', 'Sunset (old tape)'],
      artists: ['Skyway Radio', 'Skyway Radio', 'Grid Ambient', 'Grid Ambient', 'Corner-shop radio'],
      oldNo: 'Non-optimized content. Cannot play.',
      playing: 'Now playing', paused: 'Paused',
      temp: 'Temperature', seat: 'Seat massage', tint: 'Window tint', on: 'On', off: 'Off',
      dest: 'Destination', destName: 'Hotel', eta: 'ETA', change: 'Change destination',
      changeNo: 'Route locked. Deviation adds 0.4 s of grid delay.',
      paused4: 'Entertainment and service paused to reduce distraction', paused4b: 'Descending',
      glass: 'Touch glass', glassTags: ['Residential C-12', 'Rooftop garden', 'Old block', 'Office tower A-7', 'Skyway lane 3', 'Cloud layer', 'Public balcony', 'Skybridge'],
      notStop: 'Not a stop', offRoute: 'Off route',
      spot: 'Side screen', hint: 'The window on your left is a touch screen: order food, drinks, or play music',
    },
  };
  var FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif';

  /* ================================================================
     音樂：用 WebAudio 即時合成（不用音檔），每首歌不同的和弦、速度
     ================================================================ */
  var TRACKS = [
    { dur: 194, bpm: 72, root: 57, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-7, -3, 0, 5]], hat: 0, arp: [0, 2, 1, 3], hue: 196 },
    { dur: 221, bpm: 64, root: 52, prog: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]], hat: 0, arp: [0, 1, 2, 3, 2, 1], hue: 214 },
    { dur: 168, bpm: 88, root: 55, prog: [[0, 3, 7, 12], [0, 3, 7, 12], [-2, 2, 5, 10], [-4, 0, 3, 8]], hat: 1, arp: [0, 2, 3, 2], hue: 176 },
    { dur: 203, bpm: 80, root: 50, prog: [[0, 5, 7, 12], [-2, 3, 7, 10], [-5, 0, 4, 7], [-3, 0, 5, 9]], hat: 1, arp: [3, 2, 1, 0], hue: 230 },
    { dur: 186, old: 1, hue: 32 },
  ];
  function Music(api) {
    var self = this;
    this.idx = 0; this.playing = false; this.pos = 0; this.last = 0;
    this.ensure = function () {
      var ctx = api.audio; if (!ctx) return null;
      if (!self.ctx) {
        self.ctx = ctx;
        self.out = ctx.createGain(); self.out.gain.value = 0;
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
        self.duck = ctx.createGain(); self.duck.gain.value = 1;
        self.out.connect(lp).connect(self.duck).connect(ctx.destination);
        var len = ctx.sampleRate * 0.25 | 0, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        self.noise = b;
      }
      return self.ctx;
    };
    function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    function tone(t, f, dur, type, vol, cut) {
      var c = self.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
      o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut || 1800;
      g.gain.setValueAtTime(0, t);
      if (type === 'sine' && dur < 1) { g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); }
      else { g.gain.linearRampToValueAtTime(vol, t + dur * 0.35); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0, t + dur); }
      o.connect(fl).connect(g).connect(self.out); o.start(t); o.stop(t + dur + 0.05);
    }
    function hat(t) {
      var c = self.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = self.noise; f.type = 'highpass'; f.frequency.value = 7000;
      g.gain.setValueAtTime(0.012, t); g.gain.exponentialRampToValueAtTime(0.0003, t + 0.06);
      s.connect(f).connect(g).connect(self.out); s.start(t); s.stop(t + 0.08);
    }
    function step() {
      var tr = TRACKS[self.idx], c = self.ctx;
      var sp = 60 / tr.bpm / 4;   // 16 分音符
      while (self.next < c.currentTime + 0.25) {
        var t = self.next, s = self.n % 32, bar = (self.n / 32 | 0) % tr.prog.length, ch = tr.prog[bar];
        if (s === 0) {
          for (var k = 0; k < ch.length; k++) {
            tone(t, hz(tr.root + ch[k]), sp * 32, 'triangle', 0.016, 900);
            tone(t, hz(tr.root + ch[k]) * 1.004, sp * 32, 'sine', 0.012, 1200);
          }
        }
        if (s === 0 || s === 20) tone(t, hz(tr.root + ch[0] - 12), sp * (s ? 12 : 20), 'sine', 0.05, 400);
        if (s % 4 === 2 && (self.n / 4 | 0) % 8 !== 7) {
          var a = tr.arp[(s / 4 | 0) % tr.arp.length];
          tone(t, hz(tr.root + ch[a % ch.length] + 12), 0.9, 'sine', 0.022, 3000);
        }
        if (tr.hat && s % 4 === 2) hat(t);
        self.n++; self.next += sp;
      }
    }
    this.play = function (i) {
      if (!self.ensure()) return false;
      if (i != null && i !== self.idx) { self.idx = i; self.pos = 0; }
      if (TRACKS[self.idx].old) return false;
      var c = self.ctx;
      self.playing = true; self.n = 0; self.next = c.currentTime + 0.08; self.last = performance.now();
      self.out.gain.cancelScheduledValues(c.currentTime);
      self.out.gain.setTargetAtTime(1, c.currentTime, 0.4);
      clearInterval(self.timer); self.timer = setInterval(step, 60); step();
      return true;
    };
    this.pause = function () {
      if (!self.playing) return;
      self.playing = false; clearInterval(self.timer);
      if (self.ctx) self.out.gain.setTargetAtTime(0, self.ctx.currentTime, 0.25);
    };
    this.skip = function (d) {
      var n = TRACKS.length - 1;   // 最後一首（舊錄音）不能播，跳過
      var i = ((self.idx + d) % n + n) % n;
      self.pause(); self.idx = i; self.pos = 0; self.play();
    };
    this.tick = function () {
      var now = performance.now();
      if (self.playing) {
        self.pos += (now - self.last) / 1000;
        if (self.pos >= TRACKS[self.idx].dur) self.skip(1);
      }
      self.last = now;
      if (self.ctx) self.duck.gain.setTargetAtTime(api.line ? 0.3 : 1, self.ctx.currentTime, 0.3);   // 系統說話時音樂變小聲
    };
  }

  /* ================================================================
     主體
     ================================================================ */
  function build(api) {
    var V3 = api.V3, xt = api.xt, Vr = api.Vr;
    var Mat4 = xt.matrixWorld.constructor, Quat = xt.quaternion.constructor;
    var T = function () { return TXT[api.lang === 'en' ? 'en' : 'zh']; };
    var music = new Music(api);

    /* ---------- 左側車窗螢幕 ---------- */
    // 左側車窗：x ≈ -1.0（窗框上緣往車內傾約 13°），窗口高度 0.85～1.4 m；鏡頭坐在 (-0.4, 0, 1.14)
    var SW = 0.62, SH = 0.349, CW = 1280, CH = 720;
    var S = {
      page: 0, pos: 0, drag: null, sel: [-1, -1], status: '', statusT: 0, order: null,
      temp: 22.5, seat: 0, tint: 0, used: false, hits: [], k: 0, dirty: true, lastDraw: 0,
    };
    var tex = api.Ko(CW, CH, function (g, w, h) { draw(g, w, h); }, 0);
    var mat = api.Ns('uniform sampler2D t;uniform float k;void main(){vec4 c=texture2D(t,u);' +
      'float e=smoothstep(0.,.012,min(u.x,1.-u.x))*smoothstep(0.,.02,min(u.y,1.-u.y));' +
      'gl_FragColor=vec4(c.rgb*1.35*k,c.a*k*e);}', { t: { value: tex }, k: { value: 0 } });
    mat.blending = api.Qn.material.blending;   // 一般混合（跟擋風玻璃的系統提醒一樣），底色是半透明的深色玻璃
    var scr = new api.Mesh(new api.Plane(SW, SH), mat);
    var tilt = 13 * Math.PI / 180;
    var X = new V3(0, 1, 0), Y = new V3(Math.sin(tilt), 0, Math.cos(tilt)), Z = new V3().crossVectors(X, Y);
    scr.quaternion.setFromRotationMatrix(new Mat4().makeBasis(X, Y, Z));
    scr.position.set(-0.95, 0.24, 1.03);
    scr.renderOrder = 6; scr.frustumCulled = false;
    api.Ot.add(scr);
    var scrCenter = scr.position.clone();

    /* ---------- 擋風玻璃（整片可以點） ---------- */
    var GW = 1.36, GH = 0.6, RN = 4;
    var V4 = api.gt.pod.material.uniforms.pr.value[0].constructor;   // three.js 的 Vector4
    var rp = { value: [] }; for (var r = 0; r < RN; r++) rp.value.push(new V4(0, 0, -99, 0));
    var glass = new api.Mesh(new api.Plane(GW, GH), api.Ns(
      'uniform vec4 rp[' + RN + '];uniform vec3 gs;void main(){vec3 c=vec3(0.);vec2 p=u*gs.xy;' +
      'for(int i=0;i<' + RN + ';i++){float a=time-rp[i].z;if(a<0.||a>3.)continue;float d=length(p-rp[i].xy*gs.xy);' +
      'float r=a*.24;float ring=(exp(-abs(d-r)*26.)*2.4+exp(-abs(d-r*.55)*30.)*1.)*exp(-a*1.1)+exp(-d*14.)*exp(-a*2.2)*1.4;c+=vec3(.45,.85,1.)*ring;}' +
      'c*=smoothstep(0.,.06,min(u.x,1.-u.x))*smoothstep(0.,.08,min(u.y,1.-u.y));gl_FragColor=vec4(c*.9,1.);}', { rp: rp, gs: { value: new V3(GW, GH, 0) } }));
    glass.rotation.x = api.Qn.rotation.x;
    glass.position.set(-0.06, 1.66, 1.15);
    glass.renderOrder = 5; glass.frustumCulled = false;
    api.Ot.add(glass);
    var rpi = 0;

    // 點到窗外的標註：小牌子貼在玻璃上
    var TAG = { name: '', sub: '', t: -9, n: 0 };
    var tagTex = api.Ko(640, 150, function (g, w, h) { drawTag(g, w, h); }, 0);
    var tagMat = api.Ns('uniform sampler2D t;uniform float k;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(c.rgb*1.4*k,c.a*k);}', { t: { value: tagTex }, k: { value: 0 } });
    tagMat.blending = api.Qn.material.blending;
    var tag = new api.Mesh(new api.Plane(0.5, 0.117), tagMat);
    tag.renderOrder = 7; tag.frustumCulled = false; glass.add(tag);
    function drawTag(g, w, h) {
      g.fillStyle = 'rgba(8,20,26,.62)'; rr(g, 4, 30, w - 8, h - 60, 20); g.fill();
      g.strokeStyle = 'rgba(159,233,255,.8)'; g.lineWidth = 3; rr(g, 4, 30, w - 8, h - 60, 20); g.stroke();
      g.fillStyle = '#9fe9ff'; g.beginPath(); g.arc(44, h / 2, 10, 0, 7); g.fill();
      g.fillStyle = '#e9f6f8'; g.textBaseline = 'middle'; g.textAlign = 'left';
      fit(g, TAG.name, 600, 40, w - 260); g.fillText(TAG.name, 70, h / 2);
      g.fillStyle = '#ffc46b'; g.font = '500 30px ' + FONT; g.textAlign = 'right'; g.fillText(TAG.sub, w - 28, h / 2);
    }

    /* ---------- 「左側螢幕」圓點（還沒用過時提醒玩家） ---------- */
    var spot = document.createElement('button');
    spot.className = 'spot key'; spot.innerHTML = '<i></i><span></span>';
    spot.style.pointerEvents = 'auto';
    (document.getElementById('spots') || document.body).appendChild(spot);
    spot.addEventListener('click', function () { api.look(72, -8); S.used = true; });
    var hinted = false;

    /* ---------- 畫螢幕 ---------- */
    function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function fit(g, s, weight, size, maxW) { do { g.font = weight + ' ' + size + 'px ' + FONT; size -= 2; } while (size > 14 && g.measureText(s).width > maxW); }
    function hit(x, y, w, h, fn) { S.hits.push([x, y, w, h, fn]); }
    function say(s) { S.status = s; S.statusT = performance.now(); S.dirty = true; }
    function fmt(s) { s = Math.max(0, s | 0); return (s / 60 | 0) + ':' + ('0' + s % 60).slice(-2); }

    function icon(g, kind, cx, cy, s, col) {
      g.save(); g.translate(cx, cy); g.scale(s, s); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3.2 / s * s; g.lineJoin = 'round'; g.lineCap = 'round';
      g.lineWidth = 3;
      g.beginPath();
      if (kind === 'box') { rr(g, -30, -16, 60, 38, 6); g.stroke(); g.beginPath(); g.moveTo(-30, -2); g.lineTo(30, -2); g.moveTo(0, -2); g.lineTo(0, 22); }
      else if (kind === 'bowl') { g.moveTo(-32, -4); g.lineTo(32, -4); g.arc(0, -4, 32, 0, Math.PI); g.moveTo(-12, -14); g.quadraticCurveTo(-6, -22, 0, -14); g.quadraticCurveTo(6, -6, 12, -14); }
      else if (kind === 'soup') { g.moveTo(-30, -2); g.lineTo(30, -2); g.arc(0, -2, 30, 0, Math.PI); g.moveTo(-10, -12); g.quadraticCurveTo(-16, -20, -10, -28); g.moveTo(4, -12); g.quadraticCurveTo(-2, -20, 4, -28); g.moveTo(30, -2); g.lineTo(40, -8); }
      else if (kind === 'star') { for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rd = i % 2 ? 13 : 30; g.lineTo(Math.cos(a) * rd, Math.sin(a) * rd + 2); } g.closePath(); }
      else if (kind === 'glass') { g.moveTo(-18, -28); g.lineTo(-13, 26); g.lineTo(13, 26); g.lineTo(18, -28); g.moveTo(-16, -8); g.lineTo(16, -8); g.moveTo(-3, 14); g.arc(-4, 14, 2, 0, 7); g.moveTo(6, 4); g.arc(5, 4, 2.5, 0, 7); }
      else if (kind === 'cup') { g.moveTo(-20, -22); g.lineTo(-15, 24); g.lineTo(15, 24); g.lineTo(20, -22); g.closePath(); g.moveTo(-23, -22); g.lineTo(23, -22); g.moveTo(8, -22); g.lineTo(14, -34); }
      else if (kind === 'bottle') { rr(g, -14, -14, 28, 42, 6); g.moveTo(-7, -14); g.lineTo(-7, -26); g.lineTo(7, -26); g.lineTo(7, -14); g.moveTo(-14, 4); g.lineTo(14, 4); }
      else if (kind === 'mug') { rr(g, -22, -16, 36, 40, 5); g.moveTo(14, -6); g.arc(20, 4, 10, -Math.PI / 2, Math.PI / 2); g.moveTo(-10, -24); g.quadraticCurveTo(-15, -30, -10, -36); g.moveTo(2, -24); g.quadraticCurveTo(-3, -30, 2, -36); }
      g.stroke(); g.restore();
    }

    function cards(g, list, ox, which) {
      var tx = T(), y0 = 176, cw = 272, chh = 322, gap = 22, x0 = ox + (CW - (cw * 4 + gap * 3)) / 2;
      for (var i = 0; i < list.length; i++) {
        var it = list[i], x = x0 + i * (cw + gap), sel = S.sel[which] === i, off = it[3];
        g.fillStyle = sel ? 'rgba(159,233,255,.16)' : 'rgba(210,235,240,.06)'; rr(g, x, y0, cw, chh, 22); g.fill();
        g.strokeStyle = sel ? 'rgba(159,233,255,.95)' : 'rgba(200,230,238,.22)'; g.lineWidth = sel ? 4 : 2; rr(g, x, y0, cw, chh, 22); g.stroke();
        icon(g, it[2], x + cw / 2, y0 + 96, 1.5, off ? 'rgba(200,210,214,.35)' : sel ? '#bff2ff' : '#d8eef3');
        g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        g.fillStyle = off ? 'rgba(220,228,230,.42)' : '#eef8fa'; fit(g, it[0], 600, 34, cw - 30); g.fillText(it[0], x + cw / 2, y0 + 200);
        g.fillStyle = off ? 'rgba(255,196,107,.6)' : 'rgba(205,226,232,.75)'; fit(g, it[1], 400, 22, cw - 30); g.fillText(it[1], x + cw / 2, y0 + 240);
        if (off) { g.strokeStyle = 'rgba(255,196,107,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 40, y0 + 188); g.lineTo(x + cw - 40, y0 + 188); g.stroke(); }
        (function (i, off) { hit(x, y0, cw, chh, function () { if (off) { say(tx.soyNo); api.dl([330], 0.03); return; } S.sel[which] = i; S.dirty = true; api.dl([1175], 0.02); }); })(i, off);
      }
      // 送出
      var bx = ox + CW - 250, by = 530, bw = 200, bh = 64, o = S.order && S.order.which === which ? S.order : null;
      g.fillStyle = o ? 'rgba(210,235,240,.14)' : 'rgba(233,240,240,.9)'; rr(g, bx, by, bw, bh, 32); g.fill();
      g.fillStyle = o ? '#cfe6ea' : '#13191b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 28px ' + FONT;
      g.fillText(o ? tx.ordered : tx.order, bx + bw / 2, by + bh / 2 + 1);
      hit(bx, by, bw, bh, function () {
        if (S.order) return;
        if (S.sel[which] < 0) { say(tx.pickFirst); return; }
        S.order = { which: which, item: S.sel[which], t: performance.now() };
        api.dl([880, 1175], 0.03); S.dirty = true;
      });
      // 狀態
      if (o) {
        var el = (performance.now() - o.t) / 1000, left = Math.max(0, 8 - el), name = list[o.item][0];
        g.textAlign = 'left'; g.font = '500 26px ' + FONT;
        if (left > 0) {
          g.fillStyle = '#9fe9ff'; g.fillText(tx.preparing + ' · ' + name + '  00:' + ('0' + Math.ceil(left)).slice(-2), ox + 60, by + 20);
          g.fillStyle = 'rgba(159,233,255,.25)'; rr(g, ox + 60, by + 46, 560, 6, 3); g.fill();
          g.fillStyle = '#9fe9ff'; rr(g, ox + 60, by + 46, 560 * (1 - left / 8), 6, 3); g.fill();
        } else {
          g.fillStyle = '#d8f3e6'; g.fillText('✓ ' + name + ' · ' + tx.arrived, ox + 60, by + 20);
          if (which === 0) { g.fillStyle = 'rgba(205,226,232,.6)'; g.font = '400 22px ' + FONT; g.fillText(tx.adjusted, ox + 60, by + 54); }
        }
      }
    }

    function musicPage(g, ox) {
      var tx = T(), tr = TRACKS[music.idx];
      // 左：正在播放
      var ax = ox + 60, ay = 172, as = 250;
      var gr = g.createLinearGradient(ax, ay, ax + as, ay + as);
      gr.addColorStop(0, 'hsl(' + tr.hue + ',38%,46%)'); gr.addColorStop(1, 'hsl(' + (tr.hue + 30) + ',30%,16%)');
      g.fillStyle = gr; rr(g, ax, ay, as, as, 20); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
      for (var k = 0; k < 5; k++) { g.beginPath(); for (var q = 0; q <= 40; q++) { var px = ax + 20 + q * (as - 40) / 40, py = ay + 70 + k * 32 + Math.sin(q * 0.5 + k + (music.playing ? performance.now() / 600 : 0)) * 8 * (1 - k / 6); q ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillStyle = 'rgba(205,226,232,.75)'; g.font = '500 20px ' + FONT; g.fillText(music.playing ? tx.playing : tx.paused, ax, ay + as + 38);
      g.fillStyle = '#eef8fa'; fit(g, tx.tracks[music.idx], 600, 32, 330); g.fillText(tx.tracks[music.idx], ax, ay + as + 76);
      g.fillStyle = 'rgba(205,226,232,.7)'; g.font = '400 22px ' + FONT; g.fillText(tx.artists[music.idx], ax, ay + as + 106);
      // 進度
      var py2 = ay + as + 130, pw = 330;
      g.fillStyle = 'rgba(210,235,240,.2)'; rr(g, ax, py2, pw, 6, 3); g.fill();
      g.fillStyle = '#9fe9ff'; rr(g, ax, py2, Math.max(6, pw * music.pos / tr.dur), 6, 3); g.fill();
      g.fillStyle = 'rgba(205,226,232,.65)'; g.font = '400 18px ' + FONT; g.fillText(fmt(music.pos), ax, py2 + 30); g.textAlign = 'right'; g.fillText(fmt(tr.dur), ax + pw, py2 + 30);
      // 按鈕：上一首、播放／暫停、下一首
      var cy = py2 + 0, cx = ax + pw + 80;
      var btn = function (x, r, kind, fn) {
        g.fillStyle = kind === 'pp' ? 'rgba(233,240,240,.9)' : 'rgba(210,235,240,.1)'; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill();
        g.fillStyle = kind === 'pp' ? '#13191b' : '#e6f4f7'; g.beginPath();
        if (kind === 'pp' && music.playing) { g.fillRect(x - 10, cy - 14, 7, 28); g.fillRect(x + 3, cy - 14, 7, 28); }
        else if (kind === 'pp') { g.moveTo(x - 8, cy - 15); g.lineTo(x + 14, cy); g.lineTo(x - 8, cy + 15); g.fill(); }
        else { var d = kind === 'nx' ? 1 : -1; g.moveTo(x - 9 * d, cy - 11); g.lineTo(x + 5 * d, cy); g.lineTo(x - 9 * d, cy + 11); g.fill(); g.fillRect(kind === 'nx' ? x + 6 : x - 9, cy - 11, 3, 22); }
        hit(x - r - 6, cy - r - 6, 2 * r + 12, 2 * r + 12, fn);
      };
      btn(cx - 4, 26, 'pv', function () { music.skip(-1); S.dirty = true; });
      btn(cx + 70, 34, 'pp', function () { if (music.playing) music.pause(); else if (!music.play()) say(tx.oldNo); S.dirty = true; });
      btn(cx + 144, 26, 'nx', function () { music.skip(1); S.dirty = true; });
      // 右：播放清單
      var lx = ox + 590, ly = 170, lw = 630;
      g.textAlign = 'left'; g.fillStyle = '#eef8fa'; g.font = '600 30px ' + FONT; g.fillText(tx.playlist, lx, ly + 20);
      g.fillStyle = 'rgba(205,226,232,.6)'; g.font = '400 19px ' + FONT; g.fillText(tx.by, lx, ly + 50);
      for (var i = 0; i < TRACKS.length; i++) {
        var y = ly + 74 + i * 70, cur = i === music.idx, old = TRACKS[i].old;
        if (cur) { g.fillStyle = 'rgba(159,233,255,.12)'; rr(g, lx - 14, y, lw, 62, 14); g.fill(); }
        // 等化器／編號
        if (cur && music.playing) {
          g.fillStyle = '#9fe9ff';
          for (var b = 0; b < 4; b++) { var hh = 8 + 18 * Math.abs(Math.sin(performance.now() / (180 + b * 70) + b * 1.7)); g.fillRect(lx + 4 + b * 8, y + 44 - hh, 5, hh); }
        } else { g.fillStyle = old ? 'rgba(220,228,230,.35)' : 'rgba(205,226,232,.6)'; g.font = '500 22px ' + FONT; g.textAlign = 'center'; g.fillText(String(i + 1), lx + 18, y + 40); }
        g.textAlign = 'left';
        g.fillStyle = old ? 'rgba(220,228,230,.4)' : cur ? '#bff2ff' : '#eef8fa'; fit(g, tx.tracks[i], 500, 26, 380); g.fillText(tx.tracks[i], lx + 56, y + 30);
        g.fillStyle = old ? 'rgba(255,196,107,.55)' : 'rgba(205,226,232,.6)'; g.font = '400 18px ' + FONT; g.fillText(old ? tx.oldNo : tx.artists[i], lx + 56, y + 53);
        g.textAlign = 'right'; g.fillStyle = old ? 'rgba(220,228,230,.35)' : 'rgba(205,226,232,.7)'; g.font = '400 20px ' + FONT; g.fillText(old ? '🔒' : fmt(TRACKS[i].dur), lx + lw - 30, y + 38);
        (function (i, old) { hit(lx - 14, y, lw, 62, function () { if (old) { say(tx.oldNo); api.dl([330], 0.03); return; } music.pause(); music.play(i); S.dirty = true; }); })(i, old);
      }
    }

    function cabinPage(g, ox) {
      var tx = T();
      // 溫度
      var x = ox + 60, y = 176, w = 340, h = 330;
      g.fillStyle = 'rgba(210,235,240,.06)'; rr(g, x, y, w, h, 22); g.fill();
      g.textAlign = 'left'; g.fillStyle = 'rgba(205,226,232,.75)'; g.font = '500 24px ' + FONT; g.fillText(tx.temp, x + 28, y + 50);
      g.fillStyle = '#eef8fa'; g.font = '300 92px ' + FONT; g.textAlign = 'center'; g.fillText(S.temp.toFixed(1) + '°', x + w / 2, y + 178);
      [['−', -0.5, x + 80], ['+', 0.5, x + w - 80]].forEach(function (b) {
        g.fillStyle = 'rgba(210,235,240,.12)'; g.beginPath(); g.arc(b[2], y + 262, 36, 0, 7); g.fill();
        g.fillStyle = '#eef8fa'; g.font = '400 44px ' + FONT; g.textBaseline = 'middle'; g.fillText(b[0], b[2], y + 260); g.textBaseline = 'alphabetic';
        hit(b[2] - 42, y + 220, 84, 84, function () { S.temp = Math.max(18, Math.min(27, S.temp + b[1])); S.dirty = true; api.dl([b[1] > 0 ? 990 : 880], 0.015); });
      });
      // 開關
      [[tx.seat, 'seat', 176], [tx.tint, 'tint', 346]].forEach(function (s) {
        var sx = ox + 430, sy = s[2], sw = 300, sh = 150, on = S[s[1]];
        g.fillStyle = 'rgba(210,235,240,.06)'; rr(g, sx, sy, sw, sh, 22); g.fill();
        g.textAlign = 'left'; g.fillStyle = '#eef8fa'; fit(g, s[0], 500, 28, 260); g.fillText(s[0], sx + 28, sy + 56);
        g.fillStyle = on ? 'rgba(159,233,255,.85)' : 'rgba(210,235,240,.18)'; rr(g, sx + 28, sy + 84, 92, 44, 22); g.fill();
        g.fillStyle = '#f3f8f8'; g.beginPath(); g.arc(sx + (on ? 98 : 50), sy + 106, 18, 0, 7); g.fill();
        g.fillStyle = 'rgba(205,226,232,.7)'; g.font = '400 22px ' + FONT; g.fillText(on ? tx.on : tx.off, sx + 138, sy + 114);
        hit(sx, sy, sw, sh, function () { S[s[1]] = on ? 0 : 1; S.dirty = true; api.dl([on ? 660 : 990], 0.015); });
      });
      // 目的地（鎖住）
      var dx = ox + 760, dy = 176, dw = 460, dh = 330;
      g.fillStyle = 'rgba(210,235,240,.06)'; rr(g, dx, dy, dw, dh, 22); g.fill();
      g.textAlign = 'left'; g.fillStyle = 'rgba(205,226,232,.75)'; g.font = '500 24px ' + FONT; g.fillText(tx.dest, dx + 28, dy + 50);
      g.fillStyle = '#eef8fa'; g.font = '600 44px ' + FONT; g.fillText(tx.destName + '  🔒', dx + 28, dy + 108);
      // 小地圖：一條直直的航線
      g.strokeStyle = 'rgba(159,233,255,.35)'; g.lineWidth = 3; g.setLineDash([2, 10]); g.beginPath(); g.moveTo(dx + 40, dy + 170); g.lineTo(dx + dw - 40, dy + 170); g.stroke(); g.setLineDash([]);
      var prog = Math.min(1, Math.max(0.08, (api.stage - 0.6) / 4.2));
      g.strokeStyle = '#9fe9ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(dx + 40, dy + 170); g.lineTo(dx + 40 + (dw - 80) * prog, dy + 170); g.stroke();
      g.fillStyle = '#9fe9ff'; g.beginPath(); g.arc(dx + 40 + (dw - 80) * prog, dy + 170, 9, 0, 7); g.fill();
      g.strokeStyle = '#ffd9a0'; g.lineWidth = 3; g.beginPath(); g.arc(dx + dw - 40, dy + 170, 11, 0, 7); g.stroke();
      // 變更目的地（灰的）
      g.fillStyle = 'rgba(210,235,240,.08)'; rr(g, dx + 28, dy + 226, dw - 56, 64, 32); g.fill();
      g.strokeStyle = 'rgba(200,230,238,.2)'; g.lineWidth = 2; rr(g, dx + 28, dy + 226, dw - 56, 64, 32); g.stroke();
      g.fillStyle = 'rgba(220,228,230,.45)'; g.font = '500 26px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tx.change, dx + dw / 2, dy + 259); g.textBaseline = 'alphabetic';
      hit(dx + 28, dy + 226, dw - 56, 64, function () { say(tx.changeNo); api.dl([392, 311], 0.04); });
    }

    function draw(g, w, h) {
      var tx = T(); S.hits = [];
      // 深色玻璃底
      var bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, 'rgba(12,22,28,.9)'); bg.addColorStop(1, 'rgba(6,12,16,.94)');
      g.fillStyle = bg; rr(g, 2, 2, w - 4, h - 4, 34); g.fill(); g.fillStyle = bg; g.fill();
      g.strokeStyle = 'rgba(170,225,240,.28)'; g.lineWidth = 3; rr(g, 2, 2, w - 4, h - 4, 34); g.stroke();
      // 標題列
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillStyle = '#eef8fa'; g.font = '600 34px ' + FONT; g.fillText(tx.title, 52, 66);
      var tw0 = g.measureText(tx.title).width; g.fillStyle = 'rgba(205,226,232,.6)'; g.font = '400 20px ' + FONT; g.fillText(tx.sub, 52 + tw0 + 28, 64);
      g.textAlign = 'right'; g.fillStyle = '#9fe9ff'; g.font = '500 22px ' + FONT; g.fillText(tx.locked + ' · ' + tx.destName, w - 52, 64);
      // 分頁
      var tw = (w - 104) / 4;
      for (var i = 0; i < 4; i++) {
        var on = Math.round(S.pos) === i;
        g.textAlign = 'center'; g.fillStyle = on ? '#eef8fa' : 'rgba(205,226,232,.55)'; g.font = (on ? '600 ' : '500 ') + '26px ' + FONT;
        g.fillText(tx.tabs[i], 52 + tw * i + tw / 2, 128);
        (function (i) { hit(52 + tw * i, 90, tw, 56, function () { S.page = i; S.dirty = true; S.used = true; }); })(i);
      }
      g.fillStyle = 'rgba(205,226,232,.15)'; g.fillRect(52, 146, w - 104, 2);
      g.fillStyle = '#9fe9ff'; rr(g, 52 + tw * S.pos + tw * 0.2, 143, tw * 0.6, 6, 3); g.fill();
      // 內容（可以左右滑）
      g.save(); g.beginPath(); g.rect(0, 152, w, 480); g.clip();
      var hits0 = S.hits.length;
      for (i = 0; i < 4; i++) {
        var ox = (i - S.pos) * w;
        if (ox <= -w || ox >= w) continue;
        var before = S.hits.length;
        if (i === 0) cards(g, tx.meals, ox, 0);
        else if (i === 1) cards(g, tx.drinks, ox, 1);
        else if (i === 2) musicPage(g, ox);
        else cabinPage(g, ox);
        if (Math.abs(ox) > 2) S.hits.length = before;   // 正在滑的時候，旁邊那頁不能點
      }
      g.restore();
      // 頁面圓點、狀態
      for (i = 0; i < 4; i++) { g.fillStyle = Math.round(S.pos) === i ? '#e9f6f8' : 'rgba(205,226,232,.3)'; g.beginPath(); g.arc(w / 2 - 36 + i * 24, 676, 6, 0, 7); g.fill(); }
      g.textAlign = 'left'; g.fillStyle = 'rgba(205,226,232,.45)'; g.font = '400 19px ' + FONT; g.fillText('‹  ' + tx.swipe + '  ›', 52, 684);
      var sa = (performance.now() - S.statusT) / 1000;
      if (S.status && sa < 4.5) {
        g.globalAlpha = Math.min(1, (4.5 - sa) * 2);
        g.font = '500 24px ' + FONT; var sw = g.measureText(S.status).width + 60;
        g.fillStyle = 'rgba(40,30,14,.85)'; rr(g, w / 2 - sw / 2, 586, sw, 52, 26); g.fill();
        g.fillStyle = '#ffd9a0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(S.status, w / 2, 613); g.textBaseline = 'alphabetic';
        g.globalAlpha = 1;
      }
      // 強制降落：暫停
      if (api.route === 'rl') {
        S.hits = [];
        g.fillStyle = 'rgba(8,12,14,.82)'; rr(g, 2, 2, w - 4, h - 4, 34); g.fill();
        g.textAlign = 'center'; g.fillStyle = '#ff9a7c'; fit(g, tx.paused4, 600, 40, w - 160); g.fillText(tx.paused4, w / 2, h / 2 - 10);
        g.fillStyle = 'rgba(255,196,170,.7)'; g.font = '500 26px ' + FONT; g.fillText(tx.paused4b, w / 2, h / 2 + 42);
      }
    }

    /* ---------- 點擊、滑動 ---------- */
    var ray = { o: new V3(), d: new V3() }, inv = new Mat4(), tmp = new V3();
    function hitPlane(mesh, w, h, cx, cy) {
      var rc = Vr.getBoundingClientRect();
      var nx = (cx - rc.left) / rc.width * 2 - 1, ny = -((cy - rc.top) / rc.height) * 2 + 1;
      ray.o.copy(xt.position);
      ray.d.set(nx, ny, 0.5).unproject(xt).sub(ray.o).normalize();
      mesh.updateMatrixWorld();
      inv.copy(mesh.matrixWorld).invert();
      var o = tmp.copy(ray.o).applyMatrix4(inv), o2 = new V3().copy(ray.o).add(ray.d).applyMatrix4(inv), d = o2.sub(o);
      if (Math.abs(d.z) < 1e-6) return null;
      var t = -o.z / d.z; if (t <= 0) return null;
      var px = o.x + d.x * t, py = o.y + d.y * t;
      var u = px / w + 0.5, v = py / h + 0.5;
      if (u < 0 || u > 1 || v < 0 || v > 1) return null;
      return [u, v];
    }
    function screenLive() { return api.started && S.k > 0.5 && api.route !== 'rl'; }
    var P = null;   // 目前按在螢幕上的手指
    var G = null;   // 目前按在擋風玻璃上的手指（可能是轉頭）
    addEventListener('pointerdown', function (e) {
      if (e.target !== Vr || !api.started) return;
      var uv = screenLive() && hitPlane(scr, SW, SH, e.clientX, e.clientY);
      if (uv) {
        e.stopImmediatePropagation(); e.preventDefault();
        P = { id: e.pointerId, x: e.clientX, u0: uv[0], pos0: S.pos, moved: 0, uv: uv, t: performance.now() };
        try { Vr.setPointerCapture(e.pointerId); } catch (er) {}
        S.used = true;
        if (!music.ctx) music.ensure();
        return;
      }
      var gv = hitPlane(glass, GW, GH, e.clientX, e.clientY);
      G = gv ? { id: e.pointerId, x: e.clientX, y: e.clientY, uv: gv, t: performance.now() } : null;
    }, true);
    addEventListener('pointermove', function (e) {
      if (P && e.pointerId === P.id) {
        e.stopImmediatePropagation();
        var uv = hitPlane(scr, SW, SH, e.clientX, e.clientY) || P.uv;
        var du = uv[0] - P.u0; P.moved = Math.max(P.moved, Math.abs(e.clientX - P.x));
        if (P.moved > 10) { S.pos = Math.max(-0.25, Math.min(3.25, P.pos0 - du * 1.4)); S.page = null; S.dirty = true; }
        return;
      }
      if (!P && e.target === Vr && e.pointerType === 'mouse') {   // 滑鼠移到螢幕上變成手指游標
        Vr.style.cursor = screenLive() && hitPlane(scr, SW, SH, e.clientX, e.clientY) ? 'pointer' : '';
      }
    }, true);
    function up(e) {
      if (P && e.pointerId === P.id) {
        e.stopImmediatePropagation();
        if (P.moved <= 10) {
          var x = P.uv[0] * CW, y = (1 - P.uv[1]) * CH;
          for (var i = S.hits.length - 1; i >= 0; i--) { var h = S.hits[i]; if (x >= h[0] && x <= h[0] + h[2] && y >= h[1] && y <= h[1] + h[3]) { h[4](); break; } }
          S.page = Math.round(S.pos);
        } else {
          var v = (S.pos - P.pos0) / Math.max(0.05, (performance.now() - P.t) / 1000);
          var tgt = Math.round(S.pos + (Math.abs(v) > 1.2 ? Math.sign(v) * 0.35 : 0));
          S.page = Math.max(0, Math.min(3, tgt));
          api.dl([990], 0.01);
        }
        S.dirty = true; P = null;
        return;
      }
      if (G && e.pointerId === G.id) {
        var still = Math.hypot(e.clientX - G.x, e.clientY - G.y) < 8 && performance.now() - G.t < 450;
        if (still) tapGlass(G.uv);
        G = null;
      }
    }
    addEventListener('pointerup', up, true);
    addEventListener('pointercancel', function (e) { if (P && e.pointerId === P.id) { P = null; S.page = Math.round(S.pos); } if (G && e.pointerId === G.id) G = null; }, true);

    function tapGlass(uv) {
      var tx = T();
      var rpv = rp.value[rpi++ % RN]; rpv.set(uv[0], uv[1], api.wn.value, 1);
      // 玻璃上標註窗外這個地方（都不是停靠點）
      TAG.n = (TAG.n + 1 + (Math.random() * 3 | 0)) % tx.glassTags.length;
      TAG.name = tx.glassTags[TAG.n]; TAG.sub = TAG.n % 2 ? tx.offRoute : tx.notStop; TAG.t = performance.now();
      tagTex.userData.draw();
      var lx = (uv[0] - 0.5) * GW, ly = (uv[1] - 0.5) * GH;
      tag.position.set(Math.max(-GW / 2 + 0.26, Math.min(GW / 2 - 0.26, lx + 0.27)), Math.max(-GH / 2 + 0.07, Math.min(GH / 2 - 0.2, ly + 0.08)), 0.002);   // 不要蓋到上方的系統提醒
      api.dl([1320], 0.012);
    }

    /* ---------- 每一格 ---------- */
    var lastLang = api.lang, lastRoute = api.route, proj = new V3();
    function frame(now) {
      requestAnimationFrame(frame);
      music.tick();
      var dtF = now - (S.lastF || now); S.lastF = now;
      // 螢幕開關：上車後亮起，下車時熄滅
      var want = api.started && api.stage >= 1 && api.stage < 5 ? 1 : 0;
      S.k += (want - S.k) * Math.min(1, dtF / 250); mat.uniforms.k.value = S.k; scr.visible = S.k > 0.01;
      glass.visible = api.started && api.stage >= 1 && api.stage < 5;
      // 強制降落：音樂停
      if (api.route !== lastRoute) { lastRoute = api.route; if (api.route === 'rl') music.pause(); S.dirty = true; }
      if (api.stage >= 5 && music.playing) music.pause();
      if (api.lang !== lastLang) { lastLang = api.lang; S.dirty = true; spot.lastChild.textContent = T().spot; }
      // 換頁動畫
      if (S.page != null && Math.abs(S.pos - S.page) > 0.001) { S.pos += (S.page - S.pos) * Math.min(1, dtF / 70); if (Math.abs(S.pos - S.page) < 0.002) S.pos = S.page; S.dirty = true; }
      // 需要動的內容：音樂、送餐倒數、狀態提示
      var anim = (music.playing && Math.round(S.pos) === 2) || (S.order && now - S.order.t < 9000) || (S.status && now - S.statusT < 5000);
      if (S.k > 0.01 && (S.dirty || (anim && now - S.lastDraw > 66))) { tex.userData.draw(); S.dirty = false; S.lastDraw = now; }
      // 擋風玻璃的標註淡出
      var ta = (now - TAG.t) / 1000; tagMat.uniforms.k.value = ta < 0 ? 0 : ta < 0.2 ? ta / 0.2 : ta < 2.6 ? 1 : Math.max(0, 1 - (ta - 2.6) / 0.6);
      // 提醒圓點：還沒用過螢幕時才出現
      var show = false;
      if (!S.used && api.started && !api.busy && api.stage >= 1 && api.stage <= 3) {
        proj.copy(scrCenter).project(xt);
        if (proj.z < 1 && Math.abs(proj.x) < 0.85 && Math.abs(proj.y) < 0.8) {
          show = true;
          var rc = Vr.getBoundingClientRect();
          spot.style.transform = 'translate(' + ((proj.x + 1) / 2 * rc.width).toFixed(1) + 'px,' + ((1 - proj.y) / 2 * rc.height).toFixed(1) + 'px)';
        }
        if (!hinted) {   // 第一次可以自由看的時候，提示一下左手邊的螢幕
          hinted = true;
          api.ji.zh.cs = TXT.zh.hint; api.ji.en.cs = TXT.en.hint;
          setTimeout(function () { if (!S.used) api.G_('cs', 7000); }, 2600);
        }
      }
      spot.classList.toggle('hide', !show);
    }
    spot.lastChild.textContent = T().spot;
    requestAnimationFrame(frame);

    window.__carDbg = { S: S, music: music, scr: scr, glass: glass, tapGlass: tapGlass, tap: function (u, v) { var x = u * CW, y = (1 - v) * CH; for (var i = S.hits.length - 1; i >= 0; i--) { var h = S.hits[i]; if (x >= h[0] && x <= h[0] + h[2] && y >= h[1] && y <= h[1] + h[3]) { h[4](); S.dirty = true; return true; } } return false; } };
  }
})();
