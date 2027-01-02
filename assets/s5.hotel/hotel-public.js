/* =====================================================================
  場景 5 未來旅館：加在組員 4 的旅館檔上面的東西（旅館檔本身是打包檔，不要直接改；改這支就好）
  1. 衣櫃：晚上、早上都可以自己打開／關上（早上的劇情照舊）
  2. 床：可以躺上去，再起來
  3. 書桌：補一張椅子
  4. 床頭櫃上的按鈕：什麼都能按（燈光、音樂、窗戶、早餐、服務人員）🥚 The Machine Stops：所有需求都只要按一個按鈕
  5. 廁所的鏡子：照得到自己（人物模型跟大廳選的性別一樣）
  6. 字幕不顯示 emoji（書和牆上螢幕的內容保留，那是旅館自己寫的）
  7. 接進遊戲（postMessage）：ready、objective、stamp、relic、exit；接收 lang、revisit
  ✏️ = 補寫的台詞，組員可以改
===================================================================== */
(function () {
  const H = window.__hotel;
  if (!H) { console.warn('[hotel] 找不到 __hotel 掛鉤，請跑 node tools/patch-hotel.js'); return; }
  const V = H.v, pn = H.pn, $ = (s) => document.querySelector(s);
  const EMBED = window.parent !== window;
  const S = { closet: 0, lying: false, busy: false, light: 1, music: null, revisit: false, who: 'male', lastKt: -1, saved: null, svcSeen: {} };

  /* ---------- 台詞、介面文字（[英文, 中文]） ---------- */
  const LINES = {
    xClo: ['Empty. Spotless white, top to bottom.', '衣櫃裡空空的，從上到下白得發亮。'],   // ✏️
    xBed1: ['Not a single wrinkle on the sheets.', '床單沒有一絲皺摺。'],   // ✏️
    xBed2: ['Right above the pillow, a lens in the ceiling stares straight down.', '枕頭正上方的天花板，一顆鏡頭直直地盯著我。'],   // ✏️（企劃：床頭上方正對著監視器鏡頭）
    xBtn: ['One button. Whatever you need, just press it.', '床頭只有一顆按鈕。需要什麼，按它就好。'],   // ✏️
    xDim: ['Lights set to bedtime mode.', '燈光已調整為睡前模式。'],
    xBright: ['Lights set to standard mode.', '燈光已調整為標準模式。'],
    xMusic: ['Now playing: sleep music selected from your heart rate today.', '正在播放：依照您今天的心率挑選的助眠音樂。'],
    xMusicOff: ['Music stopped.', '音樂已停止。'],
    xWin: ['The windows do not open. Playing the sound of the wind outside for you.', '窗戶無法開啟。已為您播放窗外的風聲。'],   // 🥚 The Machine Stops：沒有人需要真正的空氣
    xFood: ['Nutrient pack reserved. Service window: 07:00:00 to 07:30:00.', '營養餐已預約。供應時段：07:00:00 至 07:30:00。'],
    xStaff: ['This hotel has no staff. Everything you need is one button away.', '本旅館沒有服務人員。您需要的一切，按這顆按鈕就好。'],   // 🥚 The Machine Stops
  };
  Object.assign(H.rt.lines, LINES);
  Object.assign(H.hl.zh, { xCloO: '打開衣櫃', xCloC: '關上衣櫃', xBed: '床', xLie: '躺下', xUp: '起床', xBtn: '床頭的按鈕', xLight: '燈光', xMusic: '音樂', xWin: '窗戶', xFood: '早餐', xStaff: '服務人員', xDone: '好了' });
  Object.assign(H.hl.en, { xCloO: 'Open Closet', xCloC: 'Close Closet', xBed: 'Bed', xLie: 'Lie Down', xUp: 'Get Up', xBtn: 'Bedside button', xLight: 'Lights', xMusic: 'Music', xWin: 'Window', xFood: 'Breakfast', xStaff: 'Staff', xDone: 'Done' });

  /* ---------- 字幕不顯示 emoji ---------- */
  const EMO = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu;
  const clean = (s) => s.replace(EMO, '').replace(/[ 　]+([，。！？、：；）」])/g, '$1').replace(/([，。！？、：；（「])[ 　]+/g, '$1').replace(/ {2,}/g, ' ').trim();
  const sub = $('#sub');
  new MutationObserver(() => { const t = sub.textContent; if (EMO.test(t)) { EMO.lastIndex = 0; sub.textContent = clean(t); } EMO.lastIndex = 0; })
    .observe(sub, { childList: true, characterData: true, subtree: true });

  /* ---------- 小工具 ---------- */
  const room = () => V.Ni === 'room';
  const freeStage = () => V.Kt === 3 || V.Kt === 6 || V.Kt === 9;   // 9 = 再訪（從街區回來）
  const canUse = () => room() && V.mn && !V.tt && !S.busy && freeStage();
  const say = (k) => V.kt(k);
  const saveActs = () => { S.saved = V.Gs.slice(); };
  const restoreActs = () => { if (S.saved) V.wt(...S.saved); S.saved = null; };
  const chime = (f = [1319, 1760], v = .04) => { try { V.kr(f, v); } catch {} };
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- 1. 衣櫃（中間兩扇是拉門） ---------- */
  function setDoors(e) {
    const x = H.xt; if (!x) return;
    x.cd1.off.y = -.722 * e; x.cd2.off.y = .722 * e; x.cd1.off.x = x.cd2.off.x = e > 0 ? -.004 : 0;
  }
  function closetToggle() {
    saveActs(); V.wt();
    V.nh([1.15, 44.05], async () => {
      S.busy = true; V.tt = true; V.mn = false;
      V._t(-90, -4); await V.ct(500); V.cl();
      const from = S.closet, to = 1 - from;
      await V.gn(1.2, (t) => setDoors(lerp(from, to, H._n(t))));
      S.closet = to;
      V.tt = false; V.mn = true; S.busy = false; restoreActs();
      if (to && !S.svcSeen.clo) { S.svcSeen.clo = 1; say('xClo'); }
    });
  }
  // 早上的劇情（打開衣櫃）：如果晚上就開著，先在睡覺黑畫面時關好（系統會自己整理房間）
  const origSleep = V._x;
  V._x = async function () {
    const p = origSleep.apply(this, arguments);
    (async () => { while (V.pi > .01) await V.ct(100); S.closet = 0; setDoors(0); if (S.light !== 1) { S.light = 1; } if (S.music) musicOff(); })();
    return p;
  };

  /* ---------- 2. 床：躺下、起來 ---------- */
  function lieDown() {
    saveActs(); V.wt();
    V.nh([-.2, 43.5], async () => {
      S.busy = true; V.tt = true; V.mn = false;
      V._t(150, 20);
      await V.ii([[-1.2, 44.9, 1.0], [-1.75, 45.55, .88]], 2.4);
      V._t(178, 62); S.lying = true;
      await V.ct(900);
      V.tt = false; S.busy = false;
      V.wt(['xUp', getUp]);
      if (!S.svcSeen.bed) { S.svcSeen.bed = 1; await say('xBed1'); if (S.lying) await say('xBed2'); }
    });
  }
  async function getUp() {
    S.busy = true; V.tt = true; S.lying = false;
    V._t(10, 0);
    await V.ii([[-1.2, 44.9, 1.0], [-.25, 43.45, 1.6]], 2.2);
    V._t(-40, -5);
    V.tt = false; V.mn = true; S.busy = false; restoreActs();
  }

  /* ---------- 4. 床頭的按鈕（什麼都能按） ---------- */
  const BTN = [-.37, 45.86, .6];   // 床頭櫃上面（x, y, 高度）
  function buttonMenu() {
    if (!S.lying) { saveActs(); V.wt(); }
    const open = async () => {
      if (!S.svcSeen.btn) { S.svcSeen.btn = 1; V._t(Math.atan2(-(BTN[0] - H.vt.x), BTN[1] - H.vt.y) / pn, -30); }
      showMenu();
      if (S.svcSeen.btn === 1) { S.svcSeen.btn = 2; say('xBtn'); }
    };
    if (S.lying || Math.hypot(H.vt.x - BTN[0], H.vt.y - BTN[1]) < 1.6) open();
    else V.nh([.05, 45.2], open);
  }
  function showMenu() {
    const it = (k, f) => [k, () => { press(); f(); showMenu(); }, 1];
    V.wt(
      it('xLight', () => { S.light = S.light === 1 ? .5 : 1; say(S.light === 1 ? 'xBright' : 'xDim'); }),
      it('xMusic', () => { if (S.music) { musicOff(); say('xMusicOff'); } else { musicOn(); say('xMusic'); } }),
      it('xWin', () => { wind(); say('xWin'); }),
      it('xFood', () => { say('xFood'); }),
      it('xStaff', () => { say('xStaff'); }),
      ['xDone', () => { if (S.lying) V.wt(['xUp', getUp]); else restoreActs(); }],
    );
    const a = $('#acts'); if (a.firstChild) a.firstChild.className = 'alt';
  }
  let btnGlow = null;
  function press() { chime(); if (btnGlow) btnGlow.t = 1; }
  function musicOn() {
    const re = V.re; if (!re) return;
    const g = re.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(.05, re.currentTime, 1.5);
    const lp = re.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    lp.connect(g).connect(re.destination);
    const osc = [220, 277.2, 329.6, 415.3].map((f, i) => { const o = re.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1.5) * 4; const k = re.createGain(); k.gain.value = .25; o.connect(k).connect(lp); o.start(); return o; });
    const lfo = re.createOscillator(), lg = re.createGain(); lfo.frequency.value = .12; lg.gain.value = 300; lfo.connect(lg).connect(lp.frequency); lfo.start();
    S.music = { g, osc: [...osc, lfo] };
  }
  function musicOff() {
    const m = S.music, re = V.re; S.music = null; if (!m || !re) return;
    m.g.gain.setTargetAtTime(0, re.currentTime, .6);
    setTimeout(() => m.osc.forEach((o) => { try { o.stop(); } catch {} }), 3000);
  }
  function wind() {
    const J = V.Jt, re = V.re; if (!J || !J.wind || !re) return;
    J.wind.gain.setTargetAtTime(.05, re.currentTime, .8);
    setTimeout(() => J.wind.gain.setTargetAtTime(0, re.currentTime, 1.5), 6000);
  }

  /* ---------- 可以點的圓圈（要在旅館檔載完之前加進去） ---------- */
  H.Pd.push(
    ['xCloO', () => [2.5, 44.05, 1.35], () => canUse() && V.Kt !== 6 && !S.closet, closetToggle],
    ['xCloC', () => [2.5, 44.05, 1.35], () => canUse() && V.Kt !== 6 && !!S.closet, closetToggle],
    ['xBed', () => [-1.5, 44.75, .62], () => canUse(), lieDown],
    ['xBtn', () => [BTN[0], BTN[1], BTN[2] + .05], () => room() && !V.tt && !S.busy && freeStage() && (V.mn || S.lying) && !document.querySelector('#acts [data-k="xLight"]'), buttonMenu],
  );
  // 按鈕選單的按鈕比較多：可以換行
  const css = document.createElement('style');
  css.textContent = '#acts{flex-wrap:wrap;justify-content:center;width:max-content}#acts button{min-height:44px;padding:8px 18px}';
  document.head.appendChild(css);

  /* ---------- 每格：燈光、按鈕發光、鏡子裡的自己、劇情階段 → 遊戲目標 ---------- */
  const origUd = V.Ud;
  let frameHooks = [];
  V.Ud = function (dt, t) {
    origUd(dt, t);
    H.Pt.ex.value *= S.light;
    for (const f of frameHooks) f(dt, t);
    if (V.Kt !== S.lastKt) { S.lastKt = V.Kt; onStage(V.Kt); }
  };

  /* ---------- 7. 接進遊戲 ---------- */
  const tell = (m) => { if (EMBED) try { window.parent.postMessage(Object.assign({ hotel: 1 }, m), '*'); } catch {} };
  const OBJ = {
    1: ['翻開櫃檯上的《守則／解答之書》', 'Read THE GUIDE on the front desk'],
    3: ['在房間裡看看，累了就去上廁所', 'Look around the room, then use the restroom'],
    5: ['該睡了', 'Time to sleep'],
    6: ['把外套掛進衣櫃', 'Hang your coat in the closet'],
    8: ['收好紙條，退房', 'Keep the note and check out'],
    9: ['逛完了就退房，回到街區', 'Check out when you are done'],
  };
  function onStage(k) { const o = OBJ[k]; if (o) tell({ hotel: 'objective', zh: o[0], en: o[1] }); }

  if (EMBED) {
    for (const s of ['#lang', '#mini']) { const e = $(s); if (e) e.style.display = 'none'; }
    const st = $('#stampcard'); if (st) st.style.display = 'none';
  }
  window.addEventListener('message', (e) => {
    const d = e.data || {}; if (!d.hotel) return;
    if (d.hotel === 'lang' && (d.lang === 'zh' || d.lang === 'en')) { V.rn = d.lang; V.th(); }
    if (d.hotel === 'lang' && d.who) { S.who = d.who; loadAvatar(); }
    if (d.hotel === 'revisit') S.revisit = true;
  });
  // 蓋章：遊戲自己有集章卡和蓋章動畫
  const origStamp = V.tx;
  V.tx = function () {
    if (!EMBED) return origStamp.apply(this, arguments);
    tell({ hotel: 'relic' }); tell({ hotel: 'stamp' });
  };
  // 退房：走出門、畫面變黑 → 通知遊戲（單獨打開時照原檔：結束畫面）
  const origExit = V.Mx;
  V.Mx = async function () {
    if (!EMBED) return origExit.apply(this, arguments);
    V.tt = true; V.mn = false;
    const far = H.vt.y > 42.6, p = V.ii(far ? [[1.2, 42.6, 1.6], [1.2, 40.95, 1.6]] : [[1.2, 40.95, 1.6]], far ? 3.4 : 1.6);
    V._t(-180, 0); await V.ct(2500); chime([988, 1319], .05); V.pi = 0; await p; await V.ct(900);
    tell({ hotel: 'exit', revisit: S.revisit });
  };
  // 再訪：不重播劇情，直接在早上的房間裡醒來，可以自由走動，想走就退房
  const origStart = V.Gd;
  V.Gd = async function () {
    if (!S.revisit) return origStart.apply(this, arguments);
    if (!V.Bs || V.zs) return;
    V.zs = true; try { V.W_(); } catch {}
    $('#start').classList.add('off');
    V.Zo = 1; V.tt = true;
    V.Vd('room');
    for (const k in V.el) { const u = H.xt[k].material.uniforms; u.map.value = V.el[k][0]; u.sc.value = V.el[k][1]; }
    for (const c of H.xt.rglow.material.uniforms.mc.value) c.multiplyScalar(.25);
    V.$t.day.value = 1; V.yt.visible = false;
    H.xt.coat.visible = false; H.xt.coath.visible = true; H.xt.coath.off.y = -.42;   // 外套已經掛在衣櫃裡
    H.vt.set(1.2, 40.75, 1.6); V.fi = V.Gn = 10; V.es = V.ts = -4;
    V.Kt = 9; V.pi = 1;
    await V.ct(900);
    V.tt = false; V.mn = true;
    V.wt(['exit', () => { V.wt(); V.nh([1.2, 41.6], () => V.Mx()); }]);
  };
  // 性別（單獨打開時讀大廳存的設定）
  try { const s = JSON.parse(localStorage.getItem('fw-settings') || '{}'); S.who = ({ girl: 'female', boy: 'male' })[s.gender] || s.gender || 'male'; } catch {}
  const q = new URLSearchParams(location.search); if (q.get('who')) S.who = q.get('who');
  tell({ hotel: 'ready' });

  /* ---------- 3D：等旅館檔載完再加（椅子、按鈕、鏡子） ---------- */
  let THREE = null, avatar = null, avatarKind = null, reflector = null, oldMirror = null;
  (async function init() {
    while (!V.Bs || !H.xt) await V.ct(150);
    THREE = await import('three');
    const Os = H.Os;
    const white = Os([.66, .68, .7], 2.4, .05), chrome = Os([.25, .26, .28], 1.2, .4), grey = Os([.3, .32, .34], 3, .04);
    const addTo = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };

    // 3. 書桌前的椅子（白色一體成形的椅殼＋細金屬腳），面向書桌
    const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js');
    const chair = new THREE.Group(); chair.position.set(-1.5, 41.25, 0); chair.rotation.z = .12;
    addTo(chair, new RoundedBoxGeometry(.46, .44, .06, 4, .025), white, 0, 0, .46);
    addTo(chair, new RoundedBoxGeometry(.44, .05, .36, 4, .022), white, 0, .22, .7, -.16);
    for (const [x, y] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) addTo(chair, new THREE.CylinderGeometry(.012, .012, .44, 10), chrome, x, y, .22, Math.PI / 2);
    H.Ii.add(chair);
    const CH = [-1.5, 41.25];
    const origHit = V.Yc;
    V.Yc = (x, y) => origHit(x, y) || (room() && Math.hypot(x - CH[0], y - CH[1]) < .42);

    // 4. 床頭櫃上的按鈕：金屬底座＋會呼吸的藍光
    const btn = new THREE.Group(); btn.position.set(...BTN);
    addTo(btn, new THREE.CylinderGeometry(.045, .05, .012, 32), chrome, 0, 0, .006, Math.PI / 2);
    const capMat = Os([.05, .08, .1], 3, .05, [.15, .75, 1.1]);
    addTo(btn, new THREE.CylinderGeometry(.03, .032, .014, 32), capMat, 0, 0, .018, Math.PI / 2);
    H.Ii.add(btn);
    btnGlow = { t: 0 };
    frameHooks.push((dt, t) => {
      btnGlow.t = Math.max(0, btnGlow.t - dt * 2);
      const k = .55 + .25 * Math.sin(t * 2.2) + btnGlow.t * 1.5;
      capMat.uniforms.e.value.set(.15 * k, .75 * k, 1.1 * k);
    });

    // 5. 廁所的鏡子：即時反射＋自己的人物模型（只在鏡子裡看得到）
    const { Reflector } = await import('three/addons/objects/Reflector.js');
    oldMirror = H.Ii.children.find((m) => m.geometry && m.geometry.parameters && Math.abs(m.geometry.parameters.width - 1.31) < .01);
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    reflector = new Reflector(new THREE.PlaneGeometry(1.31, .98), { clipBias: .003, textureWidth: innerWidth * dpr, textureHeight: innerHeight * dpr, multisample: 4 });
    reflector.material.uniforms.color.value.setRGB(.46, .485, .485);   // .5 = 原色；稍微偏冷、暗一點，像真的鏡子
    if (oldMirror) { reflector.position.copy(oldMirror.position); reflector.rotation.copy(oldMirror.rotation); }
    else { reflector.position.set(-5.868, 41.2, 1.65); reflector.rotation.set(Math.PI / 2, 0, Math.PI / 2, 'ZXY'); }
    reflector.position.x += .003;
    reflector.visible = false;
    const rb = reflector.onBeforeRender;
    reflector.onBeforeRender = function (r, sc, cam) {
      if (cam !== H.Tt) return;   // 原檔另外畫地板倒影的那一次不用畫鏡子
      if (avatar) avatar.visible = true;
      rb.call(this, r, sc, cam);
      if (avatar) avatar.visible = false;
    };
    H.Ii.add(reflector);
    addEventListener('resize', () => { const d = Math.min(devicePixelRatio || 1, 1.5); reflector.getRenderTarget().setSize(innerWidth * d, innerHeight * d); });
    // 只給人物用的燈（原檔的材質都是自己算光，不受影響）
    const lights = new THREE.Group();
    const hemi = new THREE.HemisphereLight(0xe8f2ff, 0x8a939c, 1.7); hemi.position.set(0, 0, 1); hemi.up?.set(0, 0, 1);
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-5.2, 41.2, 2.9); key.target.position.set(-4.3, 41.25, 1.2);
    lights.add(hemi, key, key.target); H.Rn.add(lights);
    frameHooks.push((dt) => {
      const inBath = room() && H.vt.x < -3.0;
      reflector.visible = inBath; if (oldMirror) oldMirror.visible = !inBath;
      lights.visible = inBath;
      if (!avatar) return;
      const yaw = V.fi * pn, fx = -Math.sin(yaw), fy = Math.cos(yaw);
      avatar.position.set(H.vt.x - fx * .1, H.vt.y - fy * .1, H.vt.z - 1.6);
      avatar.rotation.z = yaw + Math.PI;
      if (inBath && avatar.userData.mixer) avatar.userData.mixer.update(dt);
    });
    loadAvatar();
    console.log('[hotel] 椅子、按鈕、鏡子完成');
  })().catch((e) => console.error('[hotel]', e));

  async function loadAvatar() {
    if (!THREE) return;
    const kind = S.who === 'female' ? 'female' : 'male';   // 貓咪角色在旅館裡也用人的樣子（旅館劇情是人在掛外套）
    if (avatarKind === kind) return; avatarKind = kind;
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
    const base = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/';
    const load = (n) => new Promise((res, rej) => new GLTFLoader().load(base + n, res, undefined, rej));
    const [body, an] = await Promise.all([load(kind === 'male' ? 'Soldier.glb' : 'Michelle.glb'), load('Soldier.glb')]);
    if (avatarKind !== kind) return;
    const inner = SkeletonUtils.clone(body.scene);
    inner.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.material = o.material.clone(); o.material.envMapIntensity = .6; if (o.material.color) o.material.color.multiplyScalar(.85); } });
    if (kind === 'male') inner.rotation.y += Math.PI;   // Soldier 原本面向 -z
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner, true);
    let h = box.max.y - box.min.y; if (!(h > .3 && h < 50)) h = 1.7;
    const k = 1.71 / h;   // 眼睛大約在身高 93% 的地方 → 眼睛 1.6 公尺，跟鏡頭一樣高
    inner.scale.multiplyScalar(k); inner.position.y -= box.min.y * k;
    const up = new THREE.Group(); up.rotation.x = Math.PI / 2; up.add(inner);   // 模型是 y 朝上，旅館是 z 朝上
    const g = new THREE.Group(); g.add(up);
    const mixer = new THREE.AnimationMixer(inner);
    const clip = an.animations.find((a) => a.name === 'Idle').clone();
    clip.tracks = clip.tracks.filter((tr) => /\.quaternion$/.test(tr.name) && (kind === 'male' || !/Hips\.quaternion$/.test(tr.name)));
    mixer.clipAction(clip).play();
    g.userData.mixer = mixer; g.visible = false;
    if (avatar) H.Rn.remove(avatar);
    avatar = g; H.Rn.add(g);
  }

  /* ---------- 測試用 ---------- */
  window.__hotelDbg = {
    H, V, S,
    room(x = 0, y = 42, yaw = 0, pitch = 0, stage = 3) {
      V.zs = true; V.Vd('room'); V.pi = 1; V.Kt = stage; V.tt = false; V.mn = true;
      $('#start').classList.add('off');
      H.vt.set(x, y, 1.6); V.fi = V.Gn = yaw; V.es = V.ts = pitch;
    },
    spots: () => [...document.querySelectorAll('#spots .spot')].filter((b) => !b.classList.contains('hide')).map((b) => b.textContent),
    click(label) { const b = [...document.querySelectorAll('#spots .spot')].find((x) => !x.classList.contains('hide') && x.textContent === label); if (b) { b.click(); return true; } return false; },
    act(label) { const b = [...document.querySelectorAll('#acts button')].find((x) => x.textContent === label); if (b) { b.click(); return true; } return false; },
    acts: () => [...document.querySelectorAll('#acts button')].map((b) => b.textContent),
    get avatar() { return avatar; }, get reflector() { return reflector; },
  };
})();
