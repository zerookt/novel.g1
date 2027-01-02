/* =====================================================================
   生態公園「對外開放」（組員要求：公園要像國家公園，很多人來玩）
   遊客（男女）、動物（真的貓狗＋機器寵物）、草坡可以走上去、長椅、咖啡座、園燈、野餐、入園資訊牌、人聲
   ---------------------------------------------------------------------
   組員 3 的公園檔 scene2-cooling-basin-park.html 是壓縮過的打包檔，不要直接改。
   `node tools/patch-park.js` 只在它裡面插一小段「掛鉤」（window.__park）和一行
   <script src="park-public.js">，之後改這個檔案就好。

   window.__park：ve 場景、ye 相機、Ot 玩家位置 [x,y]、Kr(x,y) 原本的地面高度、data 原檔場景資料、
     me 劇情階段、ts 遊戲開始了沒、busy 劇情進行中、lang 'zh'/'en'、audio 音效、
     wrapWalk(f) 包住走路碰撞、wrapGround(f) 包住地面高度

   座標：公尺，z 朝上。木棧道 x 約 -2.5 ~ 2.4，y 從咖啡廳後門 0 到瀑布幕 25。左邊 x < -3.5 是草坡。
   朝向 face（度）：0 = 面向瀑布（+y），90 = 面向左邊（-x），-90 = 面向右邊水池（+x）。
   ===================================================================== */
(function parkPublic() {
  // 語言跟著大廳（lobby）選的設定走（沒有設定時預設英文），右上角的中文／EN 一律藏起來，不用再選一次
  (function followLobbyLang() {
    const q = new URLSearchParams(location.search).get('lang');
    let l = q;
    try { l = l || (parent !== window && parent.GAME_SETTINGS && parent.GAME_SETTINGS.lang); } catch (e) { /* 跨網域讀不到 */ }
    try { l = l || (parent !== window && JSON.parse(localStorage.getItem('fw-settings') || '{}').lang); } catch (e) { /* 無痕模式等 */ }
    l = l || 'en';
    const bar = document.getElementById('lang');
    if (l === 'en' || l === 'zh') { const b = bar && bar.querySelector(`[data-l="${l}"]`); if (b) b.click(); }
    if (bar) bar.style.display = 'none';
    addEventListener('message', (m) => {   // 遊戲外層也可以送 {park:'lang', lang}
      const d = m.data || {};
      if (d.park === 'lang' && bar) { const b = bar.querySelector(`[data-l="${d.lang === 'en' ? 'en' : 'zh'}"]`); if (b) b.click(); }
    });
  })();
  const P = window.__park;
  if (!P) return console.warn('[park] 找不到 window.__park，先跑 node tools/patch-park.js');
  const { ve, Ot } = P;
  let T = null;

  /* =====================================================================
     設定：想加人、加動物、移位置，改這一段就好
     ===================================================================== */
  // 遊客
  //   path: [[x,y], ...]  沿著這些點來回散步（走到底會停下來看風景）
  //   at: [x, y]          站著；face 是面向的角度
  //   f: true 女生（Michelle）；否則男生（ReadyPlayerMe）
  //   男生：top / bottom 上衣褲子顏色、hair 頭髮、beard: false 拿掉鬍子、hat: true 戴帽子
  //   女生：pants 褲子顏色、acc 耳機眼鏡改成的顏色
  //   s：身高比例
  const PEOPLE = [
    // 棧道上散步
    { path: [[-0.95, 2.4], [-0.95, 22.4]], speed: 1.0, phase: 0.05, f: true, pants: 0x3a4450 },
    { path: [[-0.5, 2.4], [-0.5, 22.4]], speed: 1.0, phase: 0.09, top: 0xb9b4a8, bottom: 0x4a4f57, hair: 0x15130f, s: 0.96 },
    { path: [[0.85, 2.8], [0.85, 21.8]], speed: 1.1, phase: 0.55, top: 0x3e4448, bottom: 0x6b6257, hair: 0x3b2f25 },
    { path: [[-0.05, 3.2], [-0.05, 22.8]], speed: 0.9, phase: 0.78, f: true, pants: 0x6b6257, dog: 'shiba' },   // 牽著柴犬
    { path: [[0.4, 2.2], [0.4, 20.8]], speed: 1.2, phase: 0.32, top: 0x5d6b5a, bottom: 0x2b2e33, hair: 0x1c1915 },
    { path: [[0.1, 4.0], [0.1, 19.5]], speed: 0.85, phase: 0.6, f: true, pants: 0x2b2e33 },
    // 草坡上散步（從石階上去）
    { path: [[-4.3, 12.7], [-5.6, 13.1], [-7.2, 13.9], [-8.8, 15.4], [-10.2, 17.0], [-11.4, 18.4]], speed: 0.8, phase: 0.2, f: true, pants: 0x4a4f57 },
    { path: [[-4.6, 11.8], [-7.0, 11.0], [-9.5, 10.4], [-11.8, 11.6], [-11.0, 14.5], [-8.0, 19.5], [-5.5, 21.5]], speed: 1.0, phase: 0.7, top: 0x6a7470, bottom: 0x2b2e33, hair: 0x2a221d, robodog: true },   // 機器狗跟在旁邊
    // 看標語
    { at: [1.85, 7.15], face: -80, f: true, pants: 0x55606a },
    { at: [1.9, 8.75], face: -100, top: 0x2f3a4a, bottom: 0x7d786c, hat: true },
    // 摸全息蕨類
    { at: [-2.0, 14.1], face: 95, f: true, pants: 0x7a6a5a, s: 0.97 },
    { at: [-1.6, 14.9], face: 125, top: 0x9aa0a0, bottom: 0x1f2328, hair: 0x4a3b2e },
    // 靠在欄杆看水池
    { at: [1.98, 15.4], face: -95, top: 0x55606a, bottom: 0x6b6257, hat: true },
    // 在瀑布前拍照（中間留給主角走過去）
    { at: [-1.75, 21.7], face: 8, f: true, pants: 0x3a3f46 },
    { at: [1.65, 22.3], face: -12, top: 0x44505a, bottom: 0x2b2e33, hair: 0x8a857c },
    { at: [1.15, 22.95], face: -4, f: true, pants: 0x1f2328, s: 0.95 },
    // 草坡上站著聊天
    { at: [-9.6, 20.6], face: -60, f: true, pants: 0x3a4450 },
    { at: [-9.0, 21.2], face: -150, top: 0xc8c2b6, bottom: 0x3a3f46, hair: 0x15130f, beard: false },
  ];

  // 長椅 at: [x, y]，face 是坐的人面向的角度；people 裡的 seat 是坐的位置（-0.6 ~ 0.6，沿著椅子）
  const BENCHES = [
    { at: [-2.22, 19.6], face: -90, people: [{ seat: -0.38, f: true, pants: 0x2b2e33 }, { seat: 0.4, top: 0x4f5b63, bottom: 0x4a4f57, hair: 0x3b2f25 }] },
    { at: [-2.22, 17.7], face: -90, people: [{ seat: 0.3, top: 0xa59e90, bottom: 0x1f2328, hair: 0x6e6a64 }], robocat: -0.35 },   // 旁邊坐著一隻機器貓
    { at: [1.78, 10.0], face: -90, people: [{ seat: -0.2, f: true, pants: 0x6b6257 }] },   // 面向水池
    { at: [1.78, 14.0], face: -90, people: [{ seat: -0.35, top: 0xc8c2b6, bottom: 0x3a3f46, hair: 0x15130f }, { seat: 0.35, f: true, pants: 0x3a4450 }] },
  ];
  // 咖啡廳門口的戶外座位：小圓桌 at: [x, y]，前後各一張椅子；people 是 [前面的人, 後面的人]（null = 空位）
  const CAFE = [
    { at: [-1.95, 2.9], people: [{ f: true, pants: 0x4a4f57 }, { top: 0x4a5560, bottom: 0x4a4f57, hair: 0x2a221d }] },
    { at: [-1.95, 5.7], people: [null, { f: true, pants: 0x2b2e33 }] },
  ];
  // 草坡上的野餐墊 at: [x, y]，face 是坐的人面向的角度
  const PICNIC = [
    { at: [-5.7, 9.5], face: -100, color: ['#b9ab8f', '#6f7f86'], people: [{ off: [-0.35, -0.3], f: true, pants: 0x3a3f46 }, { off: [0.3, 0.25], face: -150, top: 0x55606a, bottom: 0x6b6257, hair: 0x3b2f25 }] },
    { at: [-11.6, 23.3], face: -80, color: ['#a8868a', '#d8d0c0'], people: [{ off: [0, 0], f: true, pants: 0x1f2328 }] },
    { at: [-8.8, 23.0], face: -70, color: ['#8e9a80', '#cfc6b2'], people: [{ off: [-0.2, 0.1], top: 0x9aa0a8, bottom: 0x2b2e33, hair: 0x8a857c }, { off: [0.35, -0.3], face: -30, f: true, pants: 0x6b6257 }] },
  ];
  // 園燈 [x, y]
  const LAMPS = [[-2.45, 8.9], [-2.45, 15.3], [-2.45, 21.0], [2.3, 7.95], [2.3, 20.4]];
  // 上草坡的石階：從棧道邊 x0 爬到草坡 x1，寬度是 y0 ~ y1
  const STAIRS = { x0: -2.55, x1: -3.8, y0: 12.1, y1: 13.3 };   // 避開 (-2.8, 11) 那棵樹的樹幹
  // 草坡上清掉矮灌木、變成一大片可以走的草坪的範圍（樹和最外圍的灌木保留）
  const LAWN = { x0: -12.8, x1: -3.3, y0: 8.8, y1: 24.2 };
  // 草坡上的石階步道：從入口沿著坡一路往上爬（每一階的高度跟著地形）
  const HILL_STEPS = { path: [[-4.1, 12.7], [-5.6, 13.1], [-7.2, 13.9], [-8.8, 15.4], [-10.2, 17.0], [-11.6, 18.6]], width: 1.3, depth: 0.45 };
  // 自己走來走去的動物（牽著的柴犬、跟著主人的機器狗、長椅上的機器貓在上面設定）
  //   kind: 'cat' 真的貓、'robodog' 機器狗；area: 'deck' 棧道、'hill' 草坡；at 是出生的位置
  const ANIMALS = [
    { kind: 'cat', fur: { base: '#7a6a58', stripe: '#3a3028', belly: '#cbbfae' }, at: [-1.3, 7.4], area: 'deck' },   // 咖啡座附近的虎斑貓
    { kind: 'cat', fur: { base: '#8d8f8f', belly: '#dcdad4' }, at: [-9.3, 16.0], area: 'hill', eye: ['#9fc7a0', '#4f7a52'] },   // 草坡上的灰貓
    { kind: 'cat', fur: { base: '#1d1b1a', belly: '#e8e4dc' }, at: [-6.5, 22.0], area: 'hill', s: 0.9 },   // 黑白貓
    { kind: 'robodog', at: [-5.5, 19.6], area: 'hill' },
  ];
  // 撞到人時，對方會說的話（✏️ 可以改）：未來的人很有邊界感
  const ANGRY = [
    ['Hey. Keep your distance.', '喂，保持距離。'],
    ['Please don’t touch me.', '請不要碰我。'],
    ['You’re in my space.', '你越界了。'],
    ['Back off a little, please.', '拜託，退後一點。'],
    ['…Can I help you?', '……有事嗎？'],
  ];

  /* =====================================================================
     小工具
     ===================================================================== */
  const rot = (dx, dy, deg) => { const a = deg * Math.PI / 180; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
  const lerpA = (a, b, k) => { let d = ((b - a + 540) % 360 + 360) % 360 - 180; return a + d * Math.min(1, k); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const rr = (a, b) => a + rnd() * (b - a);
  const faceTo = (fx, fy, tx, ty) => Math.atan2(-(tx - fx), ty - fy) * 180 / Math.PI;   // 從 (fx,fy) 看向 (tx,ty) 的朝向角度

  // 坐著的人也加進遊客清單（位置由設施算出來）
  for (const b of BENCHES) for (const q of b.people || []) {
    const [dx, dy] = rot(q.seat, -0.05, b.face);
    PEOPLE.push({ ...q, sit: 'chair', pos: [b.at[0] + dx, b.at[1] + dy], face: b.face, seatZ: 0.46 });
  }
  for (const t of CAFE) t.people.forEach((q, i) => {
    if (!q) return;
    PEOPLE.push({ ...q, sit: 'chair', pos: [t.at[0], t.at[1] + (i ? 0.62 : -0.62)], face: i ? 180 : 0, seatZ: 0.46 });
  });
  for (const k of PICNIC) for (const q of k.people) {
    const [dx, dy] = rot(q.off[0], q.off[1], k.face);
    PEOPLE.push({ ...q, sit: 'ground', pos: [k.at[0] + dx, k.at[1] + dy], face: q.face ?? k.face, seatZ: 0 });
  }

  /* =====================================================================
     草坡：高度、哪裡可以走
     原檔把幾何壓成 0~1 的整數，在 shader 裡才用 lo + position * sz 還原成公尺；nm.w 是材質編號
     park 幾何的材質：14 = soil 土壤、15 = barkp 樹幹、16 = rockf 岩石
     ===================================================================== */
  const GX0 = -20, GY0 = 6, GS = 0.5, GW = 42, GH = 44;   // x -20 ~ 1、y 6 ~ 28，每格 0.5 m
  let GZ = null, GB = null;   // GZ 高度、GB 擋路（灌木、樹幹、岩石、太陡）
  const meshOf = (dk) => ve.children.find((o) => o.isMesh && o.geometry.attributes.nm && o.material.uniforms && o.material.uniforms.dk && Math.abs(o.material.uniforms.dk.value - dk) < 1e-3);
  function eachVert(m, fn) {
    const u = m.material.uniforms, lo = u.lo.value, sz = u.sz.value, pos = m.geometry.attributes.position, nm = m.geometry.attributes.nm;
    for (let i = 0; i < pos.count; i++) fn(lo.x + pos.getX(i) * sz.x, lo.y + pos.getY(i) * sz.y, lo.z + pos.getZ(i) * sz.z, Math.round(nm.getW(i)), nm.getZ(i));
  }
  const cellOf = (x, y) => { const cx = Math.round((x - GX0) / GS), cy = Math.round((y - GY0) / GS); return (cx < 0 || cy < 0 || cx >= GW || cy >= GH) ? -1 : cy * GW + cx; };
  function buildGround() {
    const park = meshOf(0.35); if (!park) return false;
    // 灌木（veg）和發光物件（glow）都是 dk = 0，要等有貼圖的 veg 載入才算數
    if (!ve.children.some((o) => o.isMesh && o.material.uniforms && o.material.uniforms.dk && o.material.uniforms.dk.value === 0 && o.material.uniforms.has && o.material.uniforms.has.value === 1)) return false;
    // 花台上的樹籬是原檔最後才建的葉叢（ip/iq/ic 屬性）和全息蕨類，也要等它們都好了（石階要在樹籬上挖入口）
    if (!ve.children.some((o) => o.isMesh && o.material && /attribute vec4 ip,iq,ic/.test(o.material.vertexShader || ''))) return false;
    if (!ve.children.some((o) => o.isMesh && o.material && (o.material.fragmentShader || '').indexOf('vec3(.10,.75,.78)') >= 0)) return false;
    const z = new Float32Array(GW * GH).fill(-99);
    eachVert(park, (x, y, h, mat, nz) => {
      if (mat !== 14 || nz < 50) return;   // 只要朝上的土壤
      const k = cellOf(x, y); if (k >= 0 && h > z[k]) z[k] = h;
    });
    for (let pass = 0; pass < 2; pass++) {   // 補洞：空格子用周圍的平均
      const src = z.slice();
      for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
        if (src[cy * GW + cx] > -90) continue;
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = cx + dx, yy = cy + dy; if (xx < 0 || yy < 0 || xx >= GW || yy >= GH) continue;
          const v = src[yy * GW + xx]; if (v > -90) { s += v; n++; }
        }
        if (n >= 3) z[cy * GW + cx] = s / n;
      }
    }
    GZ = z;
    // 擋路的格子
    const b = new Uint8Array(GW * GH);
    eachVert(park, (x, y, h, mat) => { if (mat === 15 || mat === 16) { const k = cellOf(x, y); if (k >= 0) b[k] = 1; } });   // 樹幹、岩石
    const veg = ve.children.find((o) => o.isMesh && o.geometry.attributes.nm && o.material.uniforms && o.material.uniforms.dk && o.material.uniforms.dk.value === 0 && o.material.uniforms.has && o.material.uniforms.has.value === 1);
    const inLawn = (x, y) => x > LAWN.x0 && x < LAWN.x1 && y > LAWN.y0 && y < LAWN.y1;   // 草坪範圍裡的灌木會被清掉，不擋路
    if (veg) eachVert(veg, (x, y, h) => { if (inLawn(x, y)) return; const k = cellOf(x, y); if (k >= 0 && z[k] > -90 && h > z[k] + 0.1 && h < z[k] + 1.3) b[k] = 1; });   // 低矮的葉子＝灌木
    for (const c of (P.data && P.data.cl) || []) {   // 原檔的灌木叢（橢球）
      const [x, y, zc, sx, sy, sz] = c; if (x > -3.2 || inLawn(x, y)) continue;
      const k0 = cellOf(x, y); if (k0 < 0 || zc - sz > z[k0] + 1.2) continue;
      for (let yy = y - sy; yy <= y + sy; yy += GS) for (let xx = x - sx; xx <= x + sx; xx += GS) {
        if (((xx - x) / sx) ** 2 + ((yy - y) / sy) ** 2 > 0.8) continue;
        const k = cellOf(xx, yy); if (k >= 0) b[k] = 1;
      }
    }
    for (let cy = 1; cy < GH - 1; cy++) for (let cx = 1; cx < GW - 1; cx++) {   // 太陡的地方
      const k = cy * GW + cx, h = z[k]; if (h < -90) { b[k] = 1; continue; }
      for (const d of [1, -1, GW, -GW]) if (z[k + d] > -90 && Math.abs(z[k + d] - h) > 0.6) b[k] = 1;
    }
    GB = b;
    return true;
  }
  const gAt = (cx, cy) => (cx < 0 || cy < 0 || cx >= GW || cy >= GH) ? -99 : GZ[cy * GW + cx];
  function ground(x, y) {   // 草坡上 (x, y) 的高度；不在草坡上回傳 null
    if (!GZ) return null;
    const fx = (x - GX0) / GS, fy = (y - GY0) / GS, cx = Math.floor(fx), cy = Math.floor(fy), ax = fx - cx, ay = fy - cy;
    const a = gAt(cx, cy), b = gAt(cx + 1, cy), c = gAt(cx, cy + 1), d = gAt(cx + 1, cy + 1);
    if (a < -90 || b < -90 || c < -90 || d < -90) { const m = Math.max(a, b, c, d); return m < -90 ? null : m; }
    return (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay;
  }
  const S = STAIRS;
  // 草坡石階步道：最近的步道位置、每一階的高度
  const HS = HILL_STEPS, hsSegs = []; let stepTops = null;
  { let L = 0; for (let i = 0; i < HS.path.length - 1; i++) { const a = HS.path[i], b = HS.path[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); hsSegs.push({ a, b, l, s0: L }); L += l; } HS.L = L; }
  function stepAt(x, y) {   // { s 沿著步道的距離, d 離步道中線的距離 }
    let best = null;
    for (const g of hsSegs) {
      const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], t = clamp(((x - g.a[0]) * dx + (y - g.a[1]) * dy) / (g.l * g.l), 0, 1);
      const d = Math.hypot(x - g.a[0] - dx * t, y - g.a[1] - dy * t);
      if (!best || d < best.d) best = { s: g.s0 + t * g.l, d };
    }
    return best;
  }
  const onSteps = (x, y) => { const q = stepAt(x, y); return q.d < HS.width / 2 && q.s > 0 && q.s < HS.L; };
  function stepTop(x, y) {
    if (!stepTops) return null;
    const q = stepAt(x, y); if (q.d > HS.width / 2 || q.s <= 0 || q.s >= HS.L) return null;
    return stepTops[Math.min(stepTops.length - 1, Math.floor(q.s / HS.depth))];
  }
  function stepPoint(s) {
    for (const g of hsSegs) if (s <= g.s0 + g.l) { const t = (s - g.s0) / g.l; return [g.a[0] + (g.b[0] - g.a[0]) * t, g.a[1] + (g.b[1] - g.a[1]) * t, Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0])]; }
    const g = hsSegs[hsSegs.length - 1]; return [g.b[0], g.b[1], Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0])];
  }  let stairTop = 0.6;
  const inStairs = (x, y, e = 0) => y > S.y0 + e && y < S.y1 - e && x <= -2.2 && x >= S.x1 - 0.6;   // 石階頂端多一小塊平台接到草坡
  const stairZ = (x) => clamp((S.x0 - x) / (S.x0 - S.x1), 0, 1) * stairTop;
  function hillOK(x, y, e = 0.2) {
    if (!GB || x > -3.55 || x < -14.5 || y < 8.6 || y > 24.0) return false;
    if (ground(x, y) == null) return false;
    if (onSteps(x, y)) return true;   // 石階步道上一定可以走
    for (const [dx, dy] of [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]]) { const k = cellOf(x + dx, y + dy); if (k < 0 || (GB[k] && !inStairs(x + dx, y + dy))) return false; }
    return true;
  }
  // 地面高度：草坡、石階用自己的，其他照原檔
  let origKr = P.Kr, origEl = null;
  const H = (x, y) => {
    if (y < 25.3 && x < -4.0) { const st = stepTop(x, y); if (st != null) return st; }
    if (y < 25.3 && x < -2.55) { if (inStairs(x, y) && x >= S.x1) return stairZ(x); const g = ground(x, y); return g == null ? (inStairs(x, y) ? stairTop : 0) : g; }
    return origKr(x, y);
  };
  // 蹲下：只有主角的鏡頭高度往下降（原檔用 Kr(...Ot) 算鏡頭高度，麻糬用自己的位置，不受影響）
  let crouchK = 0, crouchOn = false, playerSpeed = 0;
  P.wrapGround((orig) => { origKr = orig; return (x, y) => (x === Ot[0] && y === Ot[1]) ? H(x, y) - 0.78 * crouchK : H(x, y); });

  /* =====================================================================
     走路碰撞：棧道（原檔）＋石階＋草坡；玩家不能穿過遊客、動物、長椅
     ===================================================================== */
  const VIS = [];            // 遊客、動物、擋路的設施
  const RAD = 0.32;
  const areaOK = (x, y, e) => (origEl && origEl(x, y, e, 0)) || inStairs(x, y, e * 0.5) || hillOK(x, y, e);
  let walkFn = null;
  P.wrapWalk((orig) => {
    origEl = orig;
    return walkFn = function (x, y, e = 0.24, n = 1) {
      if (!(orig(x, y, e, n) || inStairs(x, y, e * 0.5) || hillOK(x, y, e))) return false;
      if (!n) return true;
      let hit = null;
      for (const v of VIS) {
        const d = Math.hypot(x - v.x, y - v.y), now = Math.hypot(Ot[0] - v.x, Ot[1] - v.y);
        if (d < (v.r || RAD) + e * 0.6 && d < now - 1e-4) { if (!v.static) { hit = v; break; } hit = hit || v; }   // 只擋「越走越近」；人和動物優先（才知道撞到誰）
      }
      if (hit) {
        if (hit.static) {   // 被長椅、桌子擋住：旁邊坐著的人也算被撞到
          let best = null, bd = 0.75;
          for (const v of VIS) if (v.human) { const d = Math.hypot(x - v.x, y - v.y); if (d < bd) { bd = d; best = v; } }
          if (best) hit = best;
        }
        const t = performance.now();   // 一直往對方身上擠超過 0.25 秒就會生氣
        if (t - (hit.bumpT || 0) > 400) hit.bumpStart = t;
        hit.bumpT = t;
        if (hit.human && !auto && t - hit.bumpStart > 250) getAngry(hit);   // 自動走過去擠到人不算
        return false;
      }
      return true;
    };
  });
  // 遊客、動物可不可以站在 (x, y)：在可以走的地方，而且不要撞到別人（self 除外）
  function freeAt(x, y, self, r = 0.3) {
    if (!areaOK(x, y, 0.2)) return false;
    for (const v of VIS) if (v !== self && Math.hypot(x - v.x, y - v.y) < (v.r || RAD) + r) return false;
    return true;
  }

  /* =====================================================================
     載入
     ===================================================================== */
  const BASE = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r188/examples/models/gltf/';
  let murmur = null, board = null, RoundedBox = null;
  const bubbles = document.createElement('div'); bubbles.id = 'park-bubbles'; document.body.appendChild(bubbles);
  const css = document.createElement('style');
  css.textContent = '.pbub{position:fixed;left:0;top:0;transform:translate(-50%,-100%);padding:6px 12px;border-radius:6px;background:rgba(0,0,0,.66);color:#f2f0ec;font:15px/1.4 "PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .25s;z-index:3}.pbub.on{opacity:1}.pbub::after{content:"";position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:rgba(0,0,0,.66)}';
  document.head.appendChild(css);

  async function load() {
    T = await import('three');   // 和原檔同一版（r188），import map 由 patch-park.js 加
    const [{ GLTFLoader }, SkeletonUtils, RB] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/utils/SkeletonUtils.js'), import('three/addons/geometries/RoundedBoxGeometry.js')]);
    RoundedBox = RB.RoundedBoxGeometry;
    const loader = new GLTFLoader();
    const get = (n) => new Promise((res, rej) => loader.load(BASE + n, res, undefined, rej));
    const [man, woman, sol] = await Promise.all([get('readyplayer.me.glb'), get('Michelle.glb'), get('Soldier.glb')]);

    // 原檔的場景沒有燈（全部用自訂 shader 算光），要自己補一組跟它一樣方向的陰天光
    const SUN = new T.Vector3(-0.711, 0.452, 0.538);
    const hemi = new T.HemisphereLight(0xc2ccd2, 0x4d463d, 3.2); hemi.position.set(0, 0, 1); ve.add(hemi);
    const sun = new T.DirectionalLight(0xffe2c0, 3.0); sun.position.copy(SUN).multiplyScalar(20); ve.add(sun);

    // 要先等原檔的地形載入，才知道草坡多高
    for (let t = 0; t < 200 && !buildGround(); t++) await new Promise((r) => setTimeout(r, 250));
    stairTop = ground(S.x1 - 0.1, (S.y0 + S.y1) / 2) ?? 0.6;
    buildPark();
    buildPeople(man, woman, sol, SkeletonUtils);
    buildAnimals();
    buildBoard();
  }

  /* =====================================================================
     遊客
     ===================================================================== */
  function buildPeople(man, woman, sol, SkeletonUtils) {
    // 腳下的影子（軟的圓形）
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const cx = sc.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const shadowMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false });
    const shadowGeo = new T.PlaneGeometry(0.9, 0.9);

    // 男生的短髮：ReadyPlayerMe 的頭髮原本藏在帽子底下，拿掉帽子要自己補
    const hairGeo = new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const hairMats = {};
    const hairMat = (c) => hairMats[c] || (hairMats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0 }));

    // 動畫借 Soldier 的 Idle/Walk（同一套 Mixamo 骨架）。臀部那一軌不套用：原始方向不同，套了整個人會橫躺
    // ReadyPlayerMe 的骨頭沒有 mixamorig 前綴，要改名；Michelle 有前綴，直接用
    const clip = (name, prefix) => {
      const c = sol.animations.find((a) => a.name === name).clone();
      c.tracks = c.tracks.filter((tr) => /\.quaternion$/.test(tr.name) && !/Hips\.quaternion$/.test(tr.name));
      if (!prefix) c.tracks.forEach((tr) => { tr.name = tr.name.replace('mixamorig', ''); });
      return c;
    };

    // Michelle 原本是螢光黃燈籠褲、橘色耳機（很卡通）：在 shader 裡把鮮豔的顏色換成低飽和的日常色
    const womanMat = (src, p) => {
      const m = src.clone();
      m.envMapIntensity = 0; m.metalness = 0; m.roughness = Math.max(m.roughness ?? 1, 0.8);
      const uP = { value: new T.Color(p.pants || 0x3a4450) }, uA = { value: new T.Color(p.acc || 0x1c1c1e) };
      m.onBeforeCompile = (s) => {
        s.uniforms.uPants = uP; s.uniforms.uAcc = uA;
        s.fragmentShader = 'uniform vec3 uPants, uAcc;\n' + s.fragmentShader.replace('#include <map_fragment>', `
          #ifdef USE_MAP
            vec4 sdc = texture2D(map, vMapUv);
            vec3 cc = sdc.rgb;
            float mx = max(cc.r, max(cc.g, cc.b)), mn = min(cc.r, min(cc.g, cc.b)), sat = (mx - mn) / (mx + 1e-4);
            float hue = 0.0;
            if (mx - mn > 1e-4) {
              if (mx == cc.r) hue = mod((cc.g - cc.b) / (mx - mn), 6.0);
              else if (mx == cc.g) hue = (cc.b - cc.r) / (mx - mn) + 2.0;
              else hue = (cc.r - cc.g) / (mx - mn) + 4.0;
            }
            hue *= 60.0;
            float lum = dot(cc, vec3(0.299, 0.587, 0.114));
            float yel = step(38.0, hue) * step(hue, 75.0) * step(0.45, sat) * step(0.12, mx);       // 黃色褲子
            float cya = step(160.0, hue) * step(hue, 210.0) * step(0.35, sat);                       // 褲子上的青色線條
            float org = step(hue, 35.0) * step(0.62, sat) * step(0.42, mx);                          // 橘紅色耳機、眼鏡
            cc = mix(cc, uPants * (0.55 + lum * 0.9), clamp(yel + cya, 0.0, 1.0));
            cc = mix(cc, uAcc * (0.6 + lum), org);
            cc = mix(vec3(dot(cc, vec3(0.299, 0.587, 0.114))), cc, 0.78);                           // 整體再降一點飽和
            diffuseColor *= vec4(cc, sdc.a);
          #endif`);
      };
      m.customProgramCacheKey = () => 'park-woman';
      return m;
    };

    PEOPLE.forEach((p, i) => {
      const fem = !!p.f;
      const inner = SkeletonUtils.clone((fem ? woman : man).scene);
      const meshes = [];
      inner.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false; meshes.push(o);
        if (/Teeth/.test(o.name)) o.visible = false;   // 看不到的牙齒不用畫
        if (fem) { o.material = womanMat(o.material, p); return; }
        o.material = o.material.clone();
        o.material.envMapIntensity = 0; o.material.metalness = 0;
        o.material.roughness = Math.max(o.material.roughness ?? 1, 0.75);
        const n = o.material.name || '';
        if (/Outfit_Top/.test(n)) { o.material.map = null; o.material.color.set(p.top || 0x6f7a80); }
        if (/Outfit_Bottom/.test(n)) { o.material.map = null; o.material.color.set(p.bottom || 0x2b2e33); }
        if (/Beard/.test(n) && p.beard === false) o.visible = false;
        if (/Headwear/.test(n) && !p.hat) o.visible = false;
      });
      const bone = (n) => inner.getObjectByName(n) || inner.getObjectByName('mixamorig' + n);
      if (!fem && !p.hat) {
        const head = bone('Head'), top = bone('HeadTop_End');
        if (head && top) {
          const up = top.position.clone(), L = up.length(); up.normalize();
          const hair = new T.Mesh(hairGeo, hairMat(p.hair || 0x2a221d));
          // 頭骨座標：y 往頭頂、+z 是臉的方向。整片往後傾，前面髮際線高、後腦和兩側低
          hair.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -0.62));
          hair.position.copy(up).multiplyScalar(L * 0.5).add(new T.Vector3(0, 0, -L * 0.08));
          hair.scale.set(L * 0.5, L * 0.5, L * 0.55);
          head.add(hair);
        }
      }
      // glTF 是 y 朝上，這裡是 z 朝上：把人轉正，並讓臉朝 +y
      inner.rotation.set(Math.PI / 2, Math.PI, 0);
      inner.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(inner, true);
      let h = box.max.z - box.min.z; if (!(h > 0.3 && h < 50)) h = 1.7;
      const tall = (fem ? 1.65 : 1.75) * (p.s || 1);
      const k = tall / h;
      inner.scale.multiplyScalar(k);
      inner.position.z -= box.min.z * k;

      const g = new T.Group(); g.add(inner);
      const sh = new T.Mesh(shadowGeo, shadowMat); sh.position.z = 0.012; sh.scale.setScalar(p.s || 1); sh.renderOrder = 2; g.add(sh);

      const mixer = new T.AnimationMixer(inner);
      const idle = mixer.clipAction(clip('Idle', fem)), walk = mixer.clipAction(clip('Walk', fem));
      idle.play(); walk.play();
      idle.time = rnd() * 3; walk.time = rnd();
      const v = { human: true, meshes, g, inner, mixer, idle, walk, w: 0, p, x: 0, y: 0, h: p.face || 0, face0: p.face || 0, tall, bone, off: 0, pause: 0, angry: 0, push: 0 };
      if (p.path) {
        const pts = p.path.map(([x, y]) => [x, y]);
        let L = 0; const segs = [];
        for (let j = 0; j < pts.length - 1; j++) { const l = Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); segs.push([L, l]); L += l; }
        v.pts = pts; v.segs = segs; v.L = L; v.s = L * (p.phase || 0); v.dir = i % 2 ? -1 : 1;
        walk.timeScale = p.speed || 1;
        const q = pathAt(v, v.s); v.x = q[0]; v.y = q[1]; v.h = faceTo(0, 0, q[2] * v.dir, q[3] * v.dir);
      } else {
        [v.x, v.y] = p.pos || p.at;
        v.home = [v.x, v.y];
      }
      const baseZ = H(v.x, v.y);
      g.position.set(v.x, v.y, baseZ);
      g.rotation.z = v.h * Math.PI / 180;
      if (p.sit) {   // 坐著：記下骨頭和站著時臀部的高度，每一格再把腿折起來、整個人往下放
        v.legs = [bone('LeftUpLeg'), bone('RightUpLeg'), bone('LeftLeg'), bone('RightLeg')];
        v.innerZ0 = inner.position.z;
        g.updateMatrixWorld(true);
        v.hip0 = bone('Hips').getWorldPosition(new T.Vector3()).z - baseZ;
        sh.visible = p.sit === 'ground';
      }
      ve.add(g); VIS.push(v);
      skipInMirror(meshes, v);
    });
  }
  // 路線上距離 s 的位置和方向 [x, y, dx, dy]
  function pathAt(v, s) {
    for (let j = 0; j < v.segs.length; j++) {
      const [a, l] = v.segs[j];
      if (s <= a + l || j === v.segs.length - 1) {
        const t = clamp((s - a) / (l || 1), 0, 1), p0 = v.pts[j], p1 = v.pts[j + 1];
        return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t, (p1[0] - p0[0]) / (l || 1), (p1[1] - p0[1]) / (l || 1)];
      }
    }
    return [v.pts[0][0], v.pts[0][1], 0, 1];
  }

  /* ---------- 撞到人：生氣 ---------- */
  function bubble(v, text, ms = 2800) {
    if (!v.bub) { v.bub = document.createElement('div'); v.bub.className = 'pbub'; bubbles.appendChild(v.bub); }
    v.bub.textContent = text; v.bub.classList.add('on'); v.bubUntil = performance.now() + ms;
  }
  function hmph(pitch) {
    const A = P.audio; if (!A) return;
    const t = A.currentTime, o = A.createOscillator(), g = A.createGain(), f = A.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch * 1.25, t); o.frequency.exponentialRampToValueAtTime(pitch * 0.8, t + 0.28);
    f.type = 'bandpass'; f.frequency.value = pitch * 4; f.Q.value = 1.4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.03); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(f).connect(g).connect(A.destination); o.start(t); o.stop(t + 0.35);
  }
  function getAngry(v) {
    const now = performance.now();
    if (now < (v.angryCool || 0)) return;
    v.angry = 3.2; v.angryCool = now + 6500; v.push = 0;
    const line = ANGRY[(rnd() * ANGRY.length) | 0];
    bubble(v, line[P.lang === 'zh' ? 1 : 0]);
    hmph(v.p.f ? 230 : 140);
    v.flee = 0.9;   // 氣完往旁邊退開一點
  }

  /* =====================================================================
     公園設施
     ===================================================================== */
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  let M = null;
  const box = (w, d, h, x, y, z, mat, parent) => { const m = new T.Mesh(new T.BoxGeometry(w, d, h), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const place = (g, x, y, deg, z = 0) => { g.position.set(x, y, z); g.rotation.z = deg * Math.PI / 180; ve.add(g); };
  const block = (x, y, r) => VIS.push({ x, y, r, static: true });

  function buildPark() {
    M = {
      wood: new T.MeshStandardMaterial({ color: 0x6a5242, roughness: 0.85 }),
      wood2: new T.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9 }),
      iron: new T.MeshStandardMaterial({ color: 0x2a2d2f, roughness: 0.55, metalness: 0.6 }),
      top: new T.MeshStandardMaterial({ color: 0xc4beb2, roughness: 0.7 }),
      stone: new T.MeshStandardMaterial({ color: 0x4f4c47, roughness: 0.95 }),
      stone2: new T.MeshStandardMaterial({ color: 0x46433f, roughness: 0.95 }),
      edge: new T.MeshStandardMaterial({ color: 0x7a766e, roughness: 0.9 }),
    };

    /* 草坪：沿著草坡的地形鋪一層草（只鋪在有土的地方） */
    if (GZ) {
      const grass = canvasTex(512, 512, (x, w, h) => {
        x.fillStyle = '#3d4a2f'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) {
          const px = rnd() * w, py = rnd() * h, l = 4 + rnd() * 10, g = 70 + rnd() * 60 | 0;
          x.strokeStyle = `rgba(${g * 0.75 | 0},${g},${g * 0.55 | 0},${0.35 + rnd() * 0.4})`; x.lineWidth = 1 + rnd();
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 4, py - l); x.stroke();
        }
        for (let i = 0; i < 60; i++) {
          const px = rnd() * w, py = rnd() * h, r = 20 + rnd() * 60, gr = x.createRadialGradient(px, py, 0, px, py, r);
          gr.addColorStop(0, rnd() < 0.5 ? 'rgba(120,112,70,.18)' : 'rgba(20,30,15,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = gr; x.fillRect(0, 0, w, h);
        }
      }, true);
      const vs = [], uv = [], idx = [], id = new Int32Array(GW * GH).fill(-1);
      for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
        const h = GZ[cy * GW + cx]; if (h < -90) continue;
        const x = GX0 + cx * GS, y = GY0 + cy * GS;
        if (x > -3.1) continue;
        id[cy * GW + cx] = vs.length / 3; vs.push(x, y, h + 0.04); uv.push(x / 2.2, y / 2.2);
      }
      for (let cy = 0; cy < GH - 1; cy++) for (let cx = 0; cx < GW - 1; cx++) {
        const a = id[cy * GW + cx], b = id[cy * GW + cx + 1], c = id[(cy + 1) * GW + cx], d = id[(cy + 1) * GW + cx + 1];
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        idx.push(a, b, d, a, d, c);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(vs, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      ve.add(new T.Mesh(geo, new T.MeshStandardMaterial({ map: grass, color: 0x9ea792, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));

      // 一叢叢短草
      const blade = canvasTex(128, 128, (x, w, h) => {
        for (let i = 0; i < 26; i++) {
          const bx = w / 2 + (rnd() - 0.5) * 50, tip = bx + (rnd() - 0.5) * 70, g = 80 + rnd() * 70 | 0;
          x.strokeStyle = `rgb(${g * 0.72 | 0},${g},${g * 0.5 | 0})`; x.lineWidth = 2 + rnd() * 2;
          x.beginPath(); x.moveTo(bx, h); x.quadraticCurveTo(bx, h * 0.5, tip, h * (0.05 + rnd() * 0.35)); x.stroke();
        }
      });
      const card = new T.PlaneGeometry(1, 1); card.translate(0, 0.5, 0); card.rotateX(Math.PI / 2);
      const card2 = card.clone(); card2.rotateZ(Math.PI / 2);
      const tuftGeo = new T.BufferGeometry();
      tuftGeo.setAttribute('position', new T.Float32BufferAttribute([...card.attributes.position.array, ...card2.attributes.position.array], 3));
      tuftGeo.setAttribute('uv', new T.Float32BufferAttribute([...card.attributes.uv.array, ...card2.attributes.uv.array], 2));
      tuftGeo.setAttribute('normal', new T.Float32BufferAttribute([...card.attributes.normal.array, ...card2.attributes.normal.array], 3));
      tuftGeo.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
      const N = 3200, tufts = new T.InstancedMesh(tuftGeo, new T.MeshStandardMaterial({ map: blade, alphaTest: 0.5, side: T.DoubleSide, roughness: 1 }), N);
      const mtx = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), col = new T.Color(), Z = new T.Vector3(0, 0, 1);
      let n = 0;
      for (let t = 0; t < N * 4 && n < N; t++) {
        const x = -16 + rnd() * 12.9, y = 7.5 + rnd() * 18, h = ground(x, y);
        if (h == null || x > -3.15) continue;
        { const q = stepAt(x, y); if (q.d < HS.width / 2 + 0.2 && q.s > -0.3 && q.s < HS.L + 0.3) continue; }   // 石階上不長草
        const k = 0.1 + rnd() * 0.14;
        q.setFromAxisAngle(Z, rnd() * 6.28); s.set(k * 1.7, k * 1.7, k); p.set(x, y, h + 0.02);
        tufts.setMatrixAt(n, mtx.compose(p, q, s)); tufts.setColorAt(n, col.setRGB(0.5 + rnd() * 0.25, 0.55 + rnd() * 0.2, 0.42 + rnd() * 0.18)); n++;
      }
      tufts.count = n; tufts.frustumCulled = false; ve.add(tufts);
    }

    /* 上草坡的石階 */
    {
      // 真的把草坪範圍裡的矮灌木、石階入口的樹籬從幾何裡刪掉（只在 shader 裡不畫的話，顯示卡還是要算它們）
      const cutHere = (x, y, z) => {
        if (x < -2.2 && x > -4.3 && y > S.y0 - 0.15 && y < S.y1 + 0.15 && z < 2.4) return true;
        if (x > LAWN.x0 && x < LAWN.x1 && y > LAWN.y0 && y < LAWN.y1) { const g = ground(x, y); return g != null && z < g + 1.7; }
        return false;
      };
      const done = new Set();
      for (const o of ve.children) {
        if (!o.isMesh || !o.geometry || done.has(o.geometry)) continue;
        const geo = o.geometry, m = o.material;
        if (geo.isInstancedBufferGeometry && geo.attributes.ip && /attribute vec4 ip,iq,ic/.test((m && m.vertexShader) || '')) {   // 原檔的葉叢（一片片的葉子）
          done.add(geo);
          const ip = geo.attributes.ip, iq = geo.attributes.iq, ic = geo.attributes.ic, n = geo.instanceCount;
          let j = 0;
          for (let i = 0; i < n; i++) {
            if (cutHere(ip.array[i * 4], ip.array[i * 4 + 1], ip.array[i * 4 + 2])) continue;
            if (j !== i) for (const a of [ip, iq, ic]) for (let k = 0; k < 4; k++) a.array[j * 4 + k] = a.array[i * 4 + k];
            j++;
          }
          geo.instanceCount = j; ip.needsUpdate = iq.needsUpdate = ic.needsUpdate = true;
        } else if (m && m.uniforms && m.uniforms.dk && m.uniforms.dk.value === 0 && m.uniforms.has && m.uniforms.has.value === 1 && geo.index) {   // 原檔的灌木幾何
          done.add(geo);
          const u = m.uniforms, lo = u.lo.value, sz = u.sz.value, pos = geo.attributes.position, idx = geo.index.array;
          const vx = (i) => lo.x + pos.getX(i) * sz.x, vy = (i) => lo.y + pos.getY(i) * sz.y, vz = (i) => lo.z + pos.getZ(i) * sz.z;
          let j = 0;
          for (let t = 0; t < idx.length; t += 3) {
            const a = idx[t], b = idx[t + 1], cc = idx[t + 2];
            if (cutHere((vx(a) + vx(b) + vx(cc)) / 3, (vy(a) + vy(b) + vy(cc)) / 3, (vz(a) + vz(b) + vz(cc)) / 3)) continue;
            idx[j] = a; idx[j + 1] = b; idx[j + 2] = cc; j += 3;
          }
          geo.index.needsUpdate = true; geo.setDrawRange(0, j);
        }
      }
      // 草坡的高度圖做成貼圖給灌木的 shader 用（R = 高度 / 8 m）
      const hd = new Uint8Array(GW * GH * 4);
      for (let k = 0; k < GW * GH; k++) { const h = GZ ? GZ[k] : -99; hd[k * 4] = h > -90 ? clamp(Math.round(h / 8 * 255), 1, 255) : 0; hd[k * 4 + 3] = 255; }
      const heightTex = new T.DataTexture(hd, GW, GH); heightTex.magFilter = heightTex.minFilter = T.LinearFilter; heightTex.needsUpdate = true;
      // 花台上是一整排矮樹籬：在原檔的灌木 shader 裡，把石階那一段的葉子挖掉，開出入口
      for (const o of ve.children) {
        const m = o.material, u = o.isMesh && m && m.uniforms;
        if (!u || !m.fragmentShader || m.fragmentShader.indexOf('void main(){') < 0) continue;
        const isVeg = u.dk && u.dk.value === 0 && u.has && u.has.value === 1;             // 原檔的灌木幾何
        const isLeaf = /attribute vec4 ip,iq,ic/.test(m.vertexShader || '');              // 原檔的葉叢
        const isFern = m.fragmentShader.indexOf('vec3(.10,.75,.78)') >= 0;               // 全息蕨類的光線
        if (!isVeg && !isLeaf && !isFern) continue;
        if (m.userData.parkCut) continue;   // 同一個材質可能被好幾個物件共用，只改一次
        m.userData.parkCut = true;
        let head = `void main(){if(vp.x<-2.2&&vp.x>-4.3&&vp.y>${(S.y0 - 0.15).toFixed(2)}&&vp.y<${(S.y1 + 0.15).toFixed(2)}&&vp.z<2.4)discard;`;
        if (isVeg || isLeaf) {   // 草坪範圍：離地 1.7 m 以下的葉子（矮灌木）都清掉，樹冠留著
          m.uniforms.parkH = { value: heightTex };
          head = `uniform sampler2D parkH;\n` + head + `if(vp.x>${LAWN.x0.toFixed(2)}&&vp.x<${LAWN.x1.toFixed(2)}&&vp.y>${LAWN.y0.toFixed(2)}&&vp.y<${LAWN.y1.toFixed(2)}){vec2 hu=vec2(((vp.x-(${GX0.toFixed(1)}))/${GS.toFixed(2)}+.5)/${GW.toFixed(1)},((vp.y-(${GY0.toFixed(1)}))/${GS.toFixed(2)}+.5)/${GH.toFixed(1)});float gh=texture2D(parkH,hu).r*8.;if(gh>.02&&vp.z<gh+1.7)discard;}`;
        }
        m.fragmentShader = m.fragmentShader.replace('void main(){', head);
        m.needsUpdate = true;
      }
      const n = 4, w = S.y1 - S.y0, L = S.x0 - S.x1;
      for (let i = 0; i < n; i++) {
        const top = stairTop * (i + 1) / n, x = S.x0 - L * (i + 0.5) / n;
        box(L / n + 0.02, w, top + 0.3, x, (S.y0 + S.y1) / 2, (top - 0.3) / 2, i % 2 ? M.stone : M.stone2, ve);
        box(0.06, w, 0.03, x + L / n / 2 - 0.02, (S.y0 + S.y1) / 2, top + 0.005, M.edge, ve);   // 每一階前緣淺色的邊
      }
      // 石階兩側的矮石牆
      for (const yy of [S.y0 - 0.06, S.y1 + 0.06]) box(L + 0.1, 0.12, stairTop + 0.35, S.x0 - L / 2, yy, (stairTop + 0.35) / 2 - 0.1, M.stone, ve);
    }

    /* 草坡上的石階步道：一塊塊水平的石板，高度跟著地形往上疊 */
    {
      const n = Math.floor(HS.L / HS.depth), tops = [];
      let prev = -99;
      for (let i = 0; i < n; i++) {
        const [x, y] = stepPoint((i + 0.5) * HS.depth);
        const g = ground(x, y) ?? prev;
        prev = Math.max(prev, g + 0.06); tops.push(prev);   // 一路往上，不會忽高忽低
      }
      for (let i = 0; i < n; i++) {
        const [x, y, ang] = stepPoint((i + 0.5) * HS.depth), top = tops[i];
        let low = top;
        for (const [dx, dy] of [[0.3, 0.6], [-0.3, 0.6], [0.3, -0.6], [-0.3, -0.6]]) { const g = ground(x + dx, y + dy); if (g != null) low = Math.min(low, g); }
        const th = top - low + 0.15;
        const slab = box(HS.depth + 0.02, HS.width, th, x, y, top - th / 2, i % 2 ? M.stone : M.stone2, ve); slab.rotation.z = ang;
        const edge = box(0.05, HS.width, 0.025, x - Math.cos(ang) * (HS.depth / 2 - 0.02), y - Math.sin(ang) * (HS.depth / 2 - 0.02), top + 0.003, M.edge, ve); edge.rotation.z = ang;   // 每一階前緣淺色的邊
      }
      stepTops = tops;
    }
    /* 長椅 */
    const bench = () => {
      const g = new T.Group();
      for (const sx of [-0.72, 0.72]) {
        box(0.05, 0.06, 0.44, sx, 0.17, 0.22, M.iron, g);
        const back = box(0.05, 0.06, 0.86, sx, -0.2, 0.43, M.iron, g); back.rotation.x = 0.12;
        box(0.05, 0.46, 0.05, sx, -0.02, 0.43, M.iron, g);
        box(0.05, 0.42, 0.04, sx, 0.0, 0.66, M.iron, g);
      }
      for (let i = 0; i < 4; i++) box(1.62, 0.085, 0.03, 0, 0.16 - i * 0.105, 0.46, i % 2 ? M.wood2 : M.wood, g);
      for (let i = 0; i < 3; i++) { const s = box(1.62, 0.025, 0.08, 0, -0.24 - i * 0.012, 0.6 + i * 0.11, i % 2 ? M.wood : M.wood2, g); s.rotation.x = 0.12; }
      return g;
    };
    for (const b of BENCHES) {
      place(bench(), b.at[0], b.at[1], b.face);
      for (const o of [-0.55, 0, 0.55]) { const [dx, dy] = rot(o, 0.05, b.face); block(b.at[0] + dx, b.at[1] + dy, 0.3); }
    }

    /* 咖啡廳門口的小圓桌和椅子 */
    const chair = () => {
      const g = new T.Group();
      for (const [x, y] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) box(0.03, 0.03, 0.45, x, y, 0.225, M.iron, g);
      box(0.42, 0.42, 0.03, 0, 0, 0.46, M.wood, g);
      const bk = box(0.42, 0.03, 0.36, 0, -0.2, 0.66, M.wood, g); bk.rotation.x = 0.1;
      return g;
    };
    for (const t of CAFE) {
      const g = new T.Group();
      const top = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.03, 32), M.top); top.rotation.x = Math.PI / 2; top.position.z = 0.74; g.add(top);
      const leg = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.72, 10), M.iron); leg.rotation.x = Math.PI / 2; leg.position.z = 0.36; g.add(leg);
      const foot = new T.Mesh(new T.CylinderGeometry(0.2, 0.22, 0.03, 24), M.iron); foot.rotation.x = Math.PI / 2; foot.position.z = 0.015; g.add(foot);
      for (const [dx, dy, r] of [[-0.1, 0.05, 0.045], [0.12, -0.06, 0.04]]) {
        const cup = new T.Mesh(new T.CylinderGeometry(r, r * 0.8, 0.08, 16), M.top); cup.rotation.x = Math.PI / 2; cup.position.set(dx, dy, 0.795); g.add(cup);
      }
      place(g, t.at[0], t.at[1], 0);
      place(chair(), t.at[0], t.at[1] - 0.62, 0);
      place(chair(), t.at[0], t.at[1] + 0.62, 180);
      block(t.at[0], t.at[1], 0.42); block(t.at[0], t.at[1] - 0.62, 0.28); block(t.at[0], t.at[1] + 0.62, 0.28);
    }

    /* 園燈 */
    const lampGlow = new T.MeshStandardMaterial({ color: 0xe8dcc4, emissive: 0xffd9a0, emissiveIntensity: 0.5, roughness: 0.4 });
    for (const [x, y] of LAMPS) {
      const g = new T.Group();
      const pole = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, 3.2, 12), M.iron); pole.rotation.x = Math.PI / 2; pole.position.z = 1.6; g.add(pole);
      const base = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.25, 16), M.iron); base.rotation.x = Math.PI / 2; base.position.z = 0.125; g.add(base);
      const shade = new T.Mesh(new T.CylinderGeometry(0.08, 0.2, 0.14, 24, 1, true), M.iron); shade.rotation.x = Math.PI / 2; shade.position.z = 3.2; g.add(shade);
      const bulb = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.02, 20), lampGlow); bulb.rotation.x = Math.PI / 2; bulb.position.z = 3.13; g.add(bulb);
      place(g, x, y, 0); block(x, y, 0.15);
    }

    /* 咖啡廳室內：跟 s1 咖啡廳（scene1-digient-cat-cafe.html）銜接
       從棧道看進去的室內改成咖啡廳那種白色無塵溫室：牆、書架、吧台變成乳白色，拿掉架上的書和瓶罐，
       擺上白色貝殼椅（橘色坐墊）、圓桌、帶青色光圈的貓跳台、「零過敏・零疾病・零離別」全息招牌、數位貓 */
    {
      const CAFE_IN = { x0: -5.9, x1: -2.62, y0: -0.95, y1: 8.15, z1: 3.28 };   // 公園座標裡的咖啡廳室內
      const park = meshOf(0.35);
      if (park && !park.material.userData.cafeIn) {
        const m = park.material; m.userData.cafeIn = true;
        m.vertexShader = m.vertexShader.replace('void main(){vec3 w=lo+position*sz;', 'varying float vmi;void main(){vmi=nm.w;vec3 w=lo+position*sz;');
        const inside = `vp.x>${CAFE_IN.x0.toFixed(2)}&&vp.x<${CAFE_IN.x1.toFixed(2)}&&vp.y>${CAFE_IN.y0.toFixed(2)}&&vp.y<${CAFE_IN.y1.toFixed(2)}&&vp.z<${CAFE_IN.z1.toFixed(2)}`;
        m.fragmentShader = m.fragmentShader
          .replace('void main(){', `varying float vmi;\nvoid main(){if(vmi>5.5&&vmi<11.5&&${inside})discard;`)   // 6~11 是書和陶瓷
          .replace('gl_FragColor=vec4(fog(b,vp),1.);', `if(${inside}&&vq.z<.5){float lm=dot(b,vec3(.299,.587,.114));b=mix(b,vec3(lm)*vec3(1.02,1.0,.96)*1.9+.012,.88);}gl_FragColor=vec4(fog(b,vp),1.);`);
        m.needsUpdate = true;
      }
      const W = {
        shell: new T.MeshStandardMaterial({ color: 0xf1eee8, roughness: 0.35 }),
        cushion: new T.MeshStandardMaterial({ color: 0xc98a4a, roughness: 0.8 }),
        top: new T.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.25 }),
        wood: new T.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.6 }),
        teal: new T.MeshStandardMaterial({ color: 0x9fe8ee, emissive: 0x5fd8e0, emissiveIntensity: 1.2 }),
      };
      const cyl = (r0, r1, h, x, y, z, mat, seg = 24) => { const o = new T.Mesh(new T.CylinderGeometry(r0, r1, h, seg), mat); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); ve.add(o); return o; };
      // 白色貝殼椅：半個球殼＋橘色坐墊＋細腳
      const shellChair = (x, y, deg) => {
        const g = new T.Group();
        const sh = new T.Mesh(new T.SphereGeometry(0.34, 24, 12, Math.PI * 0.15, Math.PI * 1.7, 0, Math.PI * 0.55), W.shell); sh.material.side = T.DoubleSide;
        sh.rotation.x = Math.PI / 2; sh.rotation.y = Math.PI; sh.position.z = 0.42; sh.scale.set(1, 1.15, 1); g.add(sh);
        const cu = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 0.07, 24), W.cushion); cu.rotation.x = Math.PI / 2; cu.position.z = 0.46; g.add(cu);
        const leg = new T.Mesh(new T.CylinderGeometry(0.03, 0.05, 0.42, 10), W.wood); leg.rotation.x = Math.PI / 2; leg.position.z = 0.21; g.add(leg);
        place(g, x, y, deg);
      };
      const table = (x, y) => { cyl(0.36, 0.36, 0.03, x, y, 0.74, W.top, 32); cyl(0.035, 0.035, 0.72, x, y, 0.36, W.wood, 10); cyl(0.2, 0.22, 0.03, x, y, 0.015, W.wood); };
      table(-4.1, 2.3); shellChair(-4.1, 1.62, 0); shellChair(-4.1, 2.98, 180);
      table(-4.0, 5.2); shellChair(-3.35, 5.2, 90); shellChair(-4.65, 5.2, -90);
      // 貓跳台：木頭柱子＋三片圓台，每片邊緣一圈青色光
      cyl(0.09, 0.1, 3.2, -4.7, 7.1, 1.6, W.wood, 16);
      const discs = [[0.9, 0.42], [1.7, 0.36], [2.5, 0.32]];
      for (const [z, r] of discs) {
        cyl(r, r, 0.05, -4.7, 7.1, z, W.wood, 32);
        const ring = new T.Mesh(new T.TorusGeometry(r, 0.012, 6, 48), W.teal); ring.position.set(-4.7, 7.1, z + 0.02); ve.add(ring);
      }
      // 全息招牌（掛在原本書架那面牆，面向窗外的棧道）
      const drawSign = (x, w, h) => {
        x.clearRect(0, 0, w, h);
        x.fillStyle = 'rgba(10,40,46,.72)'; x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(150,235,240,.8)'; x.lineWidth = 5; x.strokeRect(10, 10, w - 20, h - 20);
        x.fillStyle = '#d8fbfc'; x.textAlign = 'center';
        const zh = P.lang === 'zh', F = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
        x.font = (zh ? '600 96px ' : '600 46px ') + F; x.fillText(zh ? '零過敏・零疾病・零離別' : 'ZERO ALLERGIES · ZERO ILLNESS · ZERO GOODBYES', w / 2, zh ? 190 : 180);
        x.font = '400 50px ' + F; x.fillStyle = '#a8eef2'; x.fillText(zh ? '給您永恆不變的陪伴' : 'Companionship that never changes', w / 2, 300);
        x.fillRect(w / 2 - 60, 345, 120, 6);
      };
      let signLang = P.lang;
      const sign = canvasTex(1024, 420, drawSign);
      setInterval(() => { if (P.lang !== signLang) { signLang = P.lang; drawSign(sign.image.getContext('2d'), 1024, 420); sign.needsUpdate = true; } }, 1000);   // 換語言時重畫
      const sp = new T.Mesh(new T.PlaneGeometry(2.7, 1.1), new T.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false }));
      sp.rotation.set(Math.PI / 2, Math.PI / 2, 0); sp.position.set(-5.2, 3.6, 1.85); sp.renderOrder = 3; ve.add(sp);   // 正面朝 +x（窗外的棧道）
      // 數位貓：白色的坐在跳台最上面，橘色的窩在桌邊
      const still = (g) => { animQuad(g, { moving: false, sit: true, attend: false, phase: 0 }, 0, 1); animQuad(g, { moving: false, sit: true, attend: false, phase: 0 }, 0, 1); };
      const wc = makeQuad({ kind: 'cat', robot: true, s: 1 }); wc.position.set(-4.62, 7.1, 2.53); wc.rotation.z = -Math.PI / 2; ve.add(wc); still(wc);
      const oc = makeQuad({ kind: 'cat', robot: true, robotColor: 0xe0a060, s: 0.95 }); oc.position.set(-3.5, 3.4, 0); oc.rotation.z = -Math.PI * 0.6; ve.add(oc); still(oc);
    }
    /* 野餐墊（跟著坡度斜放） */
    for (const k of PICNIC) {
      const h = ground(k.at[0], k.at[1]); if (h == null) continue;
      const [c1, c2] = k.color;
      const tex = canvasTex(256, 200, (x, w, hh) => {
        x.fillStyle = c1; x.fillRect(0, 0, w, hh);
        x.fillStyle = c2; x.globalAlpha = 0.55;
        for (let i = 0; i < w; i += 40) x.fillRect(i, 0, 16, hh);
        for (let j = 0; j < hh; j += 40) x.fillRect(0, j, w, 16);
        x.globalAlpha = 1;
      });
      const mat = new T.MeshStandardMaterial({ map: tex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const blanket = new T.Mesh(new T.PlaneGeometry(1.8, 1.4, 8, 6), mat);
      const pa = blanket.geometry.attributes.position, a = k.face * Math.PI / 180;
      for (let i = 0; i < pa.count; i++) {
        const lx = pa.getX(i), ly = pa.getY(i), wx = k.at[0] + lx * Math.cos(a) - ly * Math.sin(a), wy = k.at[1] + lx * Math.sin(a) + ly * Math.cos(a);
        pa.setXYZ(i, wx, wy, (ground(wx, wy) ?? h) + 0.07);
      }
      blanket.geometry.computeVertexNormals(); ve.add(blanket);
      const basket = box(0.36, 0.24, 0.2, 0, 0, 0, M.wood2, ve); const [bx, by] = rot(0.62, 0.4, k.face);
      basket.position.set(k.at[0] + bx, k.at[1] + by, (ground(k.at[0] + bx, k.at[1] + by) ?? h) + 0.17); basket.rotation.z = a;
      block(k.at[0], k.at[1], 0.75);
    }
  }

  /* =====================================================================
     動物
     真的貓狗：手工模型＋多層「殼」做出毛（跟 street.html 的貓同一套做法）
     機器寵物：白色外殼、深色關節、淡藍色感應燈
     ===================================================================== */
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const toTex = (c, rep) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); } return t; };
  let strandTex = null;
  function hairs(x, w, h, n) { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},${rr(.03, .09)})`; x.fillRect(rnd() * w, rnd() * h, 1, rr(2, 6)); } }
  function furLathe(o) {   // 膠囊（軀幹、腿、尾巴）：u 繞一圈（0 和 1 是肚子，0.5 是背）
    const c = cvs(256, 256), x = c.getContext('2d');
    x.fillStyle = o.base; x.fillRect(0, 0, 256, 256);
    x.filter = 'blur(3px)';
    if (o.stripe) {
      x.fillStyle = o.stripe; x.fillRect(112, 0, 32, 256);
      for (let i = 0; i < 13; i++) { const Y = i * 20 + rr(-4, 4); x.strokeStyle = o.stripe; x.lineWidth = rr(5, 10); x.beginPath(); x.moveTo(30, Y + rr(-6, 6)); x.quadraticCurveTo(128, Y - 10, 226, Y + rr(-6, 6)); x.stroke(); }
    }
    const g = x.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, o.belly); g.addColorStop(.24, o.belly + '00'); g.addColorStop(.76, o.belly + '00'); g.addColorStop(1, o.belly);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.filter = 'none'; hairs(x, 256, 256, 3500);
    return toTex(c);
  }
  function furSphere(o, forehead) {   // 球體（胸口、頭、大腿）：上面是背（深），下面是肚子（淡）
    const c = cvs(256, 256), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, o.base); g.addColorStop(.5, o.base); g.addColorStop(.78, o.belly); g.addColorStop(1, o.belly);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    if (o.stripe) {
      x.filter = 'blur(2.5px)'; x.strokeStyle = o.stripe;
      for (let i = 0; i < 16; i++) { const X = i * 16 + rr(-3, 3); x.lineWidth = rr(3, 7); x.beginPath(); x.moveTo(X, 0); x.lineTo(X + rr(-6, 6), rr(50, 95)); x.stroke(); }
      if (forehead) { x.lineWidth = 4; for (const X of [100, 118, 138, 156]) { x.beginPath(); x.moveTo(X, 20); x.lineTo(X + rr(-3, 3), 70); x.stroke(); } }
      x.filter = 'none';
    }
    hairs(x, 256, 256, 3000);
    return toTex(c);
  }
  function furShells(tex, N, len) {
    const mats = [];
    for (let k = 1; k <= N; k++) {
      const m = new T.MeshStandardMaterial({ map: tex, alphaMap: strandTex, alphaTest: .1 + .82 * k / N, roughness: 1, color: new T.Color().setScalar(.58 + .42 * k / N) });
      const off = (k / N * len).toFixed(4);
      m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${off};`); };
      m.customProgramCacheKey = () => 'fur' + off;
      mats.push(m);
    }
    return mats;
  }
  const furry = (mesh, shells) => { shells.forEach((m) => mesh.add(new T.Mesh(mesh.geometry, m))); return mesh; };
  function eyeTex(col, round) {
    const c = cvs(128, 128), x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, col[0]); g.addColorStop(.85, col[1]); g.addColorStop(1, '#2a2410');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 60; i++) { const a = rnd() * 6.28; x.strokeStyle = `rgba(0,0,0,${rr(.05, .18)})`; x.lineWidth = 1; x.beginPath(); x.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); x.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); x.stroke(); }
    x.fillStyle = '#060606'; x.beginPath(); round ? x.arc(64, 64, 26, 0, 7) : x.ellipse(64, 64, 8, 40, 0, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(48, 44, 7, 5, -.5, 0, 7); x.fill();
    return toTex(c);
  }
  // 貓或狗（模型是 y 朝上、頭朝 +z，外面再包一層轉成 z 朝上）
  function makeQuad(o) {
    const dog = o.kind === 'dog', robot = !!o.robot;
    o = Object.assign({ belly: o.base || '#fff' }, o);
    const K = dog ? { y: .44, tr: .12, tl: .4, ch: .125, chz: .2, th: .075, thz: -.21, thx: .065, nk: [.08, .28], nkr: .06, hd: [.1, .08], sk: .085, lx: .07, lf: .22, lb: -.22, L1f: .17, L2f: .16, L1b: .16, L2b: .15, hk: .09, leg: 1.5, tail: 7, tr0: .028 }
                : { y: .24, tr: .085, tl: .27, ch: .088, chz: .13, th: .056, thz: -.14, thx: .048, nk: [.055, .19], nkr: .046, hd: [.068, .062], sk: .062, lx: .05, lf: .13, lb: -.15, L1f: .1, L2f: .1, L1b: .085, L2b: .09, hk: .065, leg: 1, tail: 8, tr0: .02 };
    const g = new T.Group();
    const lt = robot ? null : furLathe(o), sp = robot ? null : furSphere(o), hd = robot ? null : furSphere(o, !dog);
    const pale = robot ? null : furSphere({ base: o.belly, belly: o.belly });
    const robotM = robot ? new T.MeshStandardMaterial({ color: o.robotColor || 0xdcdad5, roughness: .35, metalness: .15, emissive: 0x2a2620, emissiveIntensity: .3 }) : null;
    const Mt = (tex) => robotM || new T.MeshStandardMaterial({ map: tex, roughness: 1 });
    const mLathe = Mt(lt), mSphere = Mt(sp), mHead = Mt(hd), mPale = Mt(pale);
    const none = [];
    const f = dog ? 0.75 : 1;   // 狗的毛比較短
    const body = robot ? none : furShells(lt, 4, .016 * f), bodyS = robot ? none : furShells(sp, 4, .016 * f);
    const headF = robot ? none : furShells(hd, 3, .007), legF = robot ? none : furShells(lt, 2, .011 * f), tailF = robot ? none : furShells(lt, 3, (dog ? .03 : .026));
    const spine = new T.Group(); spine.position.y = K.y; g.add(spine);
    const torso = new T.Mesh(new T.CapsuleGeometry(K.tr, K.tl, 4, 10), mLathe); torso.rotation.x = Math.PI / 2; torso.scale.set(.95, 1, 1.05); spine.add(torso); furry(torso, body);
    const chest = new T.Mesh(new T.SphereGeometry(K.ch, 14, 10), mSphere); chest.scale.set(.92, 1.1, 1.05); chest.position.set(0, .01, K.chz); spine.add(chest); furry(chest, bodyS);
    for (const s of [-1, 1]) { const th = new T.Mesh(new T.SphereGeometry(K.th, 14, 10), mSphere); th.scale.set(.78, 1.2, 1.25); th.position.set(s * K.thx, -.025 * K.leg, K.thz); spine.add(th); furry(th, bodyS); }
    const neck = new T.Group(); neck.position.set(0, K.nk[0], K.nk[1]); spine.add(neck);
    const nk = new T.Mesh(new T.CapsuleGeometry(K.nkr, dog ? .09 : .05, 4, 10), mSphere); nk.rotation.x = dog ? -.9 : -.75; nk.position.set(0, .02 * K.leg, .02 * K.leg); neck.add(nk); furry(nk, bodyS);
    const head = new T.Group(); head.position.set(0, K.hd[0], K.hd[1]); head.scale.setScalar(dog ? 1 : 1.16); neck.add(head);
    const skull = new T.Mesh(new T.SphereGeometry(K.sk, 14, 10), mHead); skull.scale.set(dog ? 1 : 1.12, .92, dog ? 1.05 : 1); head.add(skull); furry(skull, headF);
    const eyes = [], ears = [];
    if (dog) {   // 狗：往前伸的口鼻、黑鼻頭
      const muz = new T.Mesh(new T.CapsuleGeometry(.04, .07, 4, 10), mPale); muz.rotation.x = Math.PI / 2; muz.position.set(0, -.025, .09); head.add(muz); furry(muz, headF);
      const nose = new T.Mesh(new T.SphereGeometry(.018, 14, 10), new T.MeshStandardMaterial({ color: 0x111010, roughness: .3 })); nose.scale.set(1.25, .9, .8); nose.position.set(0, -.01, .148); head.add(nose);
    } else {
      const bridge = new T.Mesh(new T.SphereGeometry(.024, 14, 10), mHead); bridge.scale.set(.85, .75, 1.25); bridge.position.set(0, -.006, .05); head.add(bridge);
      for (const s of [-1, 1]) { const ch = new T.Mesh(new T.SphereGeometry(.024, 14, 10), mPale); ch.scale.set(1, .82, 1); ch.position.set(s * .018, -.027, .047); head.add(ch); }
      const chin = new T.Mesh(new T.SphereGeometry(.016, 14, 10), mPale); chin.position.set(0, -.043, .04); head.add(chin);
      const nose = new T.Mesh(new T.SphereGeometry(.0085, 14, 10), new T.MeshStandardMaterial({ color: robot ? 0x9fc8e0 : 0xc98a86, roughness: .35, emissive: robot ? 0x6fa8c8 : 0, emissiveIntensity: robot ? .8 : 0 })); nose.scale.set(1.3, .8, .7); nose.position.set(0, -.013, .074); head.add(nose);
    }
    const eyeM = robot ? new T.MeshStandardMaterial({ color: 0xcfe8f5, emissive: 0x8fc4e0, emissiveIntensity: 1.2 })
                       : new T.MeshPhysicalMaterial({ map: eyeTex(o.eye || (dog ? ['#6a4424', '#2a1a0c'] : ['#d8c24a', '#8a7a1c']), dog), roughness: .03, clearcoat: 1 });
    const innerM = new T.MeshStandardMaterial({ color: robot ? 0xbfd8e6 : 0xd9a2a0, roughness: .8, side: T.DoubleSide });
    const wM = new T.LineBasicMaterial({ color: 0xf6f6f2, transparent: true, opacity: .8 });
    for (const s of [-1, 1]) {
      const e = new T.Mesh(new T.SphereGeometry(dog ? .013 : .0145, 14, 10), eyeM);
      if (dog) { e.position.set(s * .034, .022, .066); e.scale.set(1, .85, .6); } else { e.position.set(s * .027, .008, .051); e.rotation.set(0, s * .38, s * .18); e.scale.set(1, .72, .62); }
      head.add(e); eyes.push(e);
      const ear = new T.Group(); head.add(ear); ears.push(ear);
      if (dog) { ear.position.set(s * .048, .066, -.01); ear.rotation.set(-.05, s * .15, -s * .28); } else { ear.position.set(s * .036, .048, -.006); ear.rotation.set(-.12, s * .2, -s * .32); }
      const er = dog ? [.038, .075] : [.03, .062];
      const outer = new T.Mesh(new T.ConeGeometry(er[0], er[1], 3), mHead); outer.rotation.y = Math.PI / 6; outer.scale.set(1, 1, .45); outer.position.y = er[1] * .45; ear.add(outer); furry(outer, headF);
      const inner = new T.Mesh(new T.ConeGeometry(er[0] * .7, er[1] * .74, 3), innerM); inner.rotation.y = Math.PI / 6; inner.scale.set(1, 1, .3); inner.position.set(0, er[1] * .39, .007); ear.add(inner);
      if (!dog) for (let k = 0; k < 4; k++) {
        const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(s * .02, -.024, .058), new T.Vector3(s * .075, -.026 + (k - 1.5) * .008, .06), new T.Vector3(s * .13, -.04 + (k - 1.5) * .02, .045)]);
        head.add(new T.Line(geo, wM));
      }
    }
    const legs = [];
    for (const [x0, z0, front] of [[-K.lx, K.lf, 1], [K.lx, K.lf, 1], [-K.lx, K.lb, 0], [K.lx, K.lb, 0]]) {
      const up = new T.Group(); up.position.set(x0, -.02 * K.leg, z0); spine.add(up);
      const L1 = front ? K.L1f : K.L1b, L2 = front ? K.L2f : K.L2b, r0 = front ? .2 : -.35, r1 = front ? -.2 : .8, r2 = -.45;
      const um = new T.Mesh(new T.CapsuleGeometry((front ? .026 : .03) * K.leg, L1 - .04, 3, 8), mLathe); um.position.y = -L1 / 2; up.add(um); furry(um, legF);
      const knee = new T.Group(); knee.position.y = -L1; up.add(knee);
      const lm = new T.Mesh(new T.CapsuleGeometry((front ? .021 : .02) * K.leg, L2 - .035, 3, 8), mLathe); lm.position.y = -L2 / 2; knee.add(lm); furry(lm, legF);
      let hock = null, footParent = knee, footY = -L2;
      if (!front) {
        hock = new T.Group(); hock.position.y = -L2; knee.add(hock);
        const mt = new T.Mesh(new T.CapsuleGeometry(.016 * K.leg, K.hk - .025, 4, 10), mLathe); mt.position.y = -K.hk / 2; hock.add(mt);
        footParent = hock; footY = -K.hk;
      }
      const paw = new T.Mesh(new T.SphereGeometry(.019 * K.leg, 14, 10), mPale); paw.scale.set(1, .5, 1.3); paw.position.set(0, footY - .004, .012); footParent.add(paw);
      legs.push({ up, knee, hock, front, r0, r1, r2 });
    }
    const tail = []; let parent = spine, p0 = new T.Vector3(0, .035 * K.leg, -(K.tl / 2 + K.tr * .9));
    for (let i = 0; i < K.tail; i++) {
      const seg = new T.Group(); seg.position.copy(p0); parent.add(seg);
      const m = new T.Mesh(new T.CapsuleGeometry(K.tr0 - i * K.tr0 * .06, .04, 4, 10), mLathe); m.rotation.x = Math.PI / 2; m.position.z = -.025; seg.add(m); furry(m, tailF);
      tail.push(seg); parent = seg; p0 = new T.Vector3(0, 0, -.05);
    }
    // 轉成 z 朝上、頭朝 +y
    g.rotation.set(Math.PI / 2, Math.PI, 0);
    const outer = new T.Group(); outer.add(g); outer.scale.setScalar(o.s || 1);
    outer.userData = { spine, neck, head, legs, tail, eyes, ears, dog, robot, baseY: K.y, seed: rnd() * 10, sit: 0, att: 0 };
    return outer;
  }
  function animQuad(c, st, t, dt) {   // st: { moving, sit, attend, phase }
    const u = c.userData, p = st.phase, sd = u.seed, k = Math.min(1, dt * 5);
    u.sit += ((st.sit ? 1 : 0) - u.sit) * Math.min(1, dt * 4);
    u.att += ((st.attend ? 1 : 0) - u.att) * k;
    const S = u.sit, A = u.att, sc = u.dog ? 1.8 : 1;
    u.spine.position.y = u.baseY + (st.moving ? Math.abs(Math.sin(p)) * .007 * sc : 0) - S * .07 * sc;
    u.spine.position.z = -S * .05 * sc;
    u.spine.rotation.x = -S * .62;
    u.legs.forEach((l, i) => {
      const off = (i === 0 || i === 3) ? 0 : Math.PI, w = st.moving ? Math.sin(p + off) : 0, lift = st.moving ? Math.max(0, -Math.sin(p + off)) : 0;
      if (l.front) { l.up.rotation.x = l.r0 + w * .5 + S * .62; l.knee.rotation.x = l.r1 - lift * .9; }
      else { l.up.rotation.x = l.r0 + w * .45 - S * 1.05; l.knee.rotation.x = l.r1 + lift * .5 + S * 1.55; l.hock.rotation.x = l.r2 - lift * .5 - S * .95; }
    });
    u.neck.rotation.x = S * .55 - A * .12 + Math.sin(t * .7 + sd) * .03;
    u.head.rotation.y = st.look != null ? clamp(st.look, -1, 1) * A + Math.sin(t * .5 + sd) * .25 * (1 - A) : Math.sin(t * .5 + sd) * .25;
    u.head.rotation.z = st.tilt ? Math.sin(t * 3) * .35 : A * .15 * (sd % 2 > 1 ? 1 : -1);
    u.ears.forEach((e, i) => { e.rotation.x = -.12 - A * .18 + (Math.sin(t * 5 + sd * 7 + i * 3) > .993 ? .5 : 0); });
    const blink = Math.sin(t * .9 + sd * 3) > .985;
    u.eyes.forEach((e) => (e.scale.y = (u.dog ? .85 : .72) * (st.purr ? .28 : blink ? .12 : 1 + A * .12)));   // 被摸的時候瞇眼
    u.tail.forEach((s, i) => {
      if (u.dog) {   // 柴犬的尾巴捲在背上，開心的時候搖
        s.rotation.x = i === 0 ? -1.5 : -.42;
        s.rotation.y = Math.sin(t * (st.moving ? 9 : 4) + i * .3) * (i === 0 ? .25 : .05);
        return;
      }
      const up = A > .5 || st.purr;
      let x = i === 0 ? (up ? -1.15 : S > .5 ? .95 : -.5) : (up ? (i > 5 ? .28 : -.04) : S > .5 ? .22 : .1);
      s.rotation.x = x + (st.moving ? Math.sin(p * .5 + i) * .05 : 0);
      s.rotation.y = Math.sin(t * 1.3 + i * .55 + sd) * (S > .5 ? .3 : .16);
    });
  }
  function makeRoboDog() {   // 機器狗（y 朝上、頭朝 +z）
    const RM = {
      white: new T.MeshStandardMaterial({ color: 0xe3e1dc, roughness: .35, metalness: .1 }),
      dark: new T.MeshStandardMaterial({ color: 0x2a2d30, roughness: .5, metalness: .5 }),
      cool: new T.MeshStandardMaterial({ color: 0x9fd8ff, emissive: 0x7fc0e8, emissiveIntensity: 1.1 }),
      visor: new T.MeshStandardMaterial({ color: 0x0c0f12, roughness: .15, metalness: .6 }),
    };
    const g = new T.Group();
    const body = new T.Mesh(new RoundedBox(.32, .22, .6, 3, .08), RM.white); body.position.y = .42; g.add(body);
    const stripe = new T.Mesh(new T.BoxGeometry(.33, .02, .4), RM.dark); stripe.position.y = .45; g.add(stripe);
    const head = new T.Group(); head.position.set(0, .56, .33); g.add(head);
    head.add(new T.Mesh(new RoundedBox(.24, .18, .22, 3, .06), RM.white));
    const visor = new T.Mesh(new RoundedBox(.2, .08, .04, 2, .02), RM.visor); visor.position.set(0, .01, .11); head.add(visor);
    for (const s of [-1, 1]) {
      const e = new T.Mesh(new T.CircleGeometry(.018, 16), RM.cool); e.position.set(s * .05, .012, .132); head.add(e);
      const ear = new T.Mesh(new RoundedBox(.05, .12, .03, 2, .01), RM.white); ear.position.set(s * .09, .12, -.02); ear.rotation.z = -s * .25; head.add(ear);
    }
    const legs = [];
    for (const [x0, z0] of [[-.12, .22], [.12, .22], [-.12, -.22], [.12, -.22]]) {
      const up = new T.Group(); up.position.set(x0, .38, z0); g.add(up);
      const a = new T.Mesh(new T.CapsuleGeometry(.035, .14, 4, 8), RM.dark); a.position.y = -.1; up.add(a);
      const knee = new T.Group(); knee.position.y = -.2; up.add(knee);
      const b = new T.Mesh(new T.CapsuleGeometry(.03, .12, 4, 8), RM.white); b.position.y = -.08; knee.add(b);
      legs.push({ up, knee });
    }
    const tail = new T.Group(); tail.position.set(0, .5, -.3); g.add(tail);
    const ant = new T.Mesh(new T.CylinderGeometry(.008, .012, .22, 6), RM.dark); ant.position.y = .11; tail.add(ant);
    const tip = new T.Mesh(new T.SphereGeometry(.025, 10, 8), RM.cool); tip.position.y = .23; tail.add(tip);
    g.rotation.set(Math.PI / 2, Math.PI, 0);
    const outer = new T.Group(); outer.add(g); outer.scale.setScalar(.85);
    outer.userData = { head, legs, tail, robodog: true, seed: rnd() * 10 };
    return outer;
  }
  function animRoboDog(c, moving, phase, t, happy) {
    const u = c.userData;
    u.legs.forEach((l, i) => {
      const off = (i === 0 || i === 3) ? 0 : Math.PI, w = moving ? Math.sin(phase + off) : 0;
      l.up.rotation.x = w * .45; l.knee.rotation.x = moving ? -Math.max(0, -Math.sin(phase + off)) * .7 : -.05;
    });
    u.head.rotation.y = Math.sin(t * .8 + u.seed) * .35; u.head.rotation.x = Math.sin(t * 1.3 + u.seed) * .06;
    u.tail.rotation.z = Math.sin(t * (happy ? 18 : 7)) * (happy ? .6 : .35);
    if (happy) u.head.rotation.z = Math.sin(t * 4) * .25;
  }

  const ANI = [];   // 所有動物
  function buildAnimals() {
    const c = cvs(512, 512), x = c.getContext('2d'), d = x.createImageData(512, 512);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.pow(Math.random(), 1.4) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
    strandTex = new T.CanvasTexture(c); strandTex.wrapS = strandTex.wrapT = T.RepeatWrapping; strandTex.repeat.set(30, 30);
    strandTex.magFilter = strandTex.minFilter = T.NearestFilter; strandTex.generateMipmaps = false;

    const add = (a) => {
      ve.add(a.g); ANI.push(a); VIS.push(a);
      const ms = []; a.g.traverse((o) => { if (o.isMesh) ms.push(o); });
      a.shells = ms.filter((o) => o.material && o.material.alphaMap);   // 毛的殼：遠的時候收起來
      skipInMirror(ms, a);
      return a;
    };
    for (const o of ANIMALS) {
      const g = o.kind === 'robodog' ? makeRoboDog() : makeQuad({ kind: o.kind, ...o.fur, eye: o.eye, s: o.s });
      add({ animal: o.kind, g, x: o.at[0], y: o.at[1], h: rnd() * 360, r: o.kind === 'cat' ? 0.2 : 0.3, area: o.area, phase: 0, wait: rr(1, 4), tgt: null, sit: 0 });
    }
    // 牽著的柴犬、跟著主人的機器狗
    for (const v of VIS.filter((v) => v.human && (v.p.dog || v.p.robodog))) {
      const robo = !!v.p.robodog;
      const g = robo ? makeRoboDog() : makeQuad({ kind: 'dog', base: '#b0733f', belly: '#efe3cf', s: 1 });
      const a = add({ animal: robo ? 'robodog' : 'dog', g, x: v.x + 0.6, y: v.y - 0.6, h: v.h, r: 0.3, owner: v, phase: 0 });
      if (!robo) {   // 牽繩
        const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(), new T.Vector3()]);
        a.leash = new T.Line(geo, new T.LineBasicMaterial({ color: 0x2a2624 }));
        a.leash.frustumCulled = false; ve.add(a.leash);
      }
    }
    // 長椅上的機器貓
    for (const b of BENCHES) if (b.robocat != null) {
      const g = makeQuad({ kind: 'cat', robot: true, s: 1.05 });
      const [dx, dy] = rot(b.robocat, -0.02, b.face);
      const a = add({ animal: 'robocat', g, x: b.at[0] + dx, y: b.at[1] + dy, h: b.face, r: 0.01, onBench: 0.47, phase: 0 });
      a.sit = 1;
    }
  }
  let tmpV = null;
  function tickAnimals(dt, t) {
    const V = tmpV || (tmpV = new T.Vector3());
    for (const a of ANI) {
      let moving = false, attend = false, look = null;
      const pd = Math.hypot(Ot[0] - a.x, Ot[1] - a.y);
      if (a.owner && performance.now() < (a.petUntil || 0)) {   // 牽著的狗被摸：坐下來看著主角
        a.sit = 1; attend = true; a.h = lerpA(a.h, faceTo(a.x, a.y, Ot[0], Ot[1]), dt * 4);
      } else if (a.owner) {   // 跟在主人右後方（牽繩在右手）
        const o = a.owner, [ox, oy] = rot(0.45, -0.7, o.h);
        const tx = o.x + ox, ty = o.y + oy;
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
        if (d > 0.08) { const sp = Math.min(d * 2.5, 1.8); a.x += dx / d * sp * dt; a.y += dy / d * sp * dt; a.h = lerpA(a.h, faceTo(0, 0, dx, dy), dt * 6); moving = sp > 0.25; a.phase += sp * dt * (a.animal === 'dog' ? 9 : 7); }
        else a.h = lerpA(a.h, o.h, dt * 3);
        if (a.leash) {
          const hand = o.bone('RightHand');
          const p0 = hand ? hand.getWorldPosition(V).clone() : new T.Vector3(o.x, o.y, H(o.x, o.y) + 0.9);
          a.g.userData.neck.getWorldPosition(V); const p2 = V.clone();
          const mid = p0.clone().lerp(p2, 0.5); mid.z -= 0.12;
          const pa = a.leash.geometry.attributes.position; pa.setXYZ(0, p0.x, p0.y, p0.z); pa.setXYZ(1, mid.x, mid.y, mid.z); pa.setXYZ(2, p2.x, p2.y, p2.z); pa.needsUpdate = true;
        }
      } else if (a.onBench) {   // 長椅上的機器貓：主角靠近就轉頭看
        attend = pd < 2.2; look = attend ? ((faceTo(a.x, a.y, Ot[0], Ot[1]) - a.h + 540) % 360 - 180) / 60 : null;
      } else {
        const now = performance.now(), petting = now < (a.petUntil || 0), lookP = () => ((faceTo(a.x, a.y, Ot[0], Ot[1]) - a.h + 540) % 360 - 180) / 60;
        if (petting) {   // 正在被摸：坐好、看著主角
          a.tgt = null; a.fleeing = false; a.sit = a.animal === 'robodog' ? 0 : 1; a.wait = 3; attend = true; look = lookP();
          a.h = lerpA(a.h, faceTo(a.x, a.y, Ot[0], Ot[1]), dt * 4);
        } else if (crouchK > 0.5 && pd > 0.8 && pd < 5 && !a.fleeing) {   // 主角蹲下：慢慢走過來
          const ax = (a.x - Ot[0]) / pd, ay = (a.y - Ot[1]) / pd, tx = Ot[0] + ax * 0.65, ty = Ot[1] + ay * 0.65;
          if (!a.tgt || Math.hypot(a.tgt[0] - tx, a.tgt[1] - ty) > 0.3) a.tgt = (areaOK(tx, ty, 0.1) || areaOK(Ot[0], Ot[1], 0.1)) ? [tx, ty] : null;
          a.sit = 0; a.wait = 3; attend = true;
        } else if (crouchK > 0.5 && pd <= 0.8) {   // 走到主角面前了：坐下來看著你
          a.tgt = null; a.sit = 1; a.wait = 3; attend = true; look = lookP();
          a.h = lerpA(a.h, faceTo(a.x, a.y, Ot[0], Ot[1]), dt * 3);
        }
        // 主角快步衝過來（沒有蹲下）：貓會跑開，機器狗會後退；剛被摸過的不會
        if (!petting && crouchK < 0.5 && playerSpeed > 0.9 && now > (a.calmUntil || 0) && pd < (a.animal === 'cat' ? 1.3 : 1.0) && !a.fleeing) {
          const ax = (a.x - Ot[0]) / (pd || 1), ay = (a.y - Ot[1]) / (pd || 1);
          for (const k of [2.6, 1.8, 1.2]) for (const sgn of [0, 0.6, -0.6]) {
            const c = Math.cos(sgn), s = Math.sin(sgn), tx = a.x + (ax * c - ay * s) * k, ty = a.y + (ax * s + ay * c) * k;
            if (!a.tgt && freeAt(tx, ty, a, 0.2) && (a.area !== 'hill' || hillOK(tx, ty)) && (a.area !== 'deck' || !hillOK(tx, ty))) a.tgt = [tx, ty];
          }
          if (a.tgt) { a.fleeing = true; a.sit = 0; if (a.animal === 'robodog') beep(); }
        }
        if (!a.tgt) {
          a.wait -= dt;
          attend = pd < 3.5; look = attend ? ((faceTo(a.x, a.y, Ot[0], Ot[1]) - a.h + 540) % 360 - 180) / 60 : null;
          if (a.wait < 0) {   // 隨便找個地方走過去，或坐下來休息
            a.wait = rr(2.5, 7);
            if (rnd() < (a.animal === 'cat' ? 0.45 : 0.25)) a.sit = 1;
            else {
              a.sit = 0;
              for (let k = 0; k < 12 && !a.tgt; k++) {
                const tx = a.x + rr(-3, 3), ty = a.y + rr(-3, 3);
                if (!freeAt(tx, ty, a, 0.2)) continue;
                if (a.area === 'hill' && !hillOK(tx, ty)) continue;
                if (a.area === 'deck' && (tx < -2.3 || tx > 2.1 || ty < 1 || ty > 23)) continue;
                a.tgt = [tx, ty];
              }
            }
          }
        }
        if (a.tgt) {
          const dx = a.tgt[0] - a.x, dy = a.tgt[1] - a.y, d = Math.hypot(dx, dy);
          const sp = a.fleeing ? (a.animal === 'cat' ? 2.4 : 1.2) : (a.animal === 'cat' ? 0.55 : 0.9);
          if (d < 0.08) { a.tgt = null; a.fleeing = false; }
          else {
            const nx = a.x + dx / d * sp * dt, ny = a.y + dy / d * sp * dt;
            if (freeAt(nx, ny, a, 0.15) || a.fleeing || !areaOK(a.x, a.y, 0.2)) { a.x = nx; a.y = ny; } else { a.tgt = null; a.fleeing = false; }   // 現在站的地方本來就不能走時，也讓牠走出來
            a.h = lerpA(a.h, faceTo(0, 0, dx, dy), dt * 7); moving = true; a.phase += sp * dt * (a.animal === 'cat' ? 14 : 8);
          }
        }
      }
      a.g.position.set(a.x, a.y, (a.onBench || 0) + H(a.x, a.y));
      a.g.rotation.z = a.h * Math.PI / 180;
      a.d = pd;
      if (!cull(a, 18)) continue;
      const fur = pd < 6; if (a.furOn !== fur) { a.furOn = fur; a.shells.forEach((s) => (s.visible = fur)); }
      const happy = performance.now() < (a.petUntil || 0);
      if (a.g.userData.robodog) { animRoboDog(a.g, moving, a.phase, t, happy); if (happy) a.g.position.z += Math.abs(Math.sin(t * 9)) * 0.05; }   // 被摸的機器狗開心地跳
      const hov = performance.now() < (a.hoverUntil || 0);   // 被滑鼠指到
      if (hov && !moving) { attend = true; look = ((faceTo(a.x, a.y, Ot[0], Ot[1]) - a.h + 540) % 360 - 180) / 60; }
      if (a.g.userData.robodog) {} else animQuad(a.g, { moving, sit: !moving && a.sit, attend, look, phase: a.phase, purr: happy && a.animal !== 'robocat', tilt: happy && a.animal === 'robocat' }, t, dt);
    }
  }
  function beep() {
    const A = P.audio; if (!A) return;
    const t = A.currentTime;
    for (let i = 0; i < 2; i++) { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = 1400 + i * 300; g.gain.setValueAtTime(0, t + i * .1); g.gain.linearRampToValueAtTime(.04, t + i * .1 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .1 + .08); o.connect(g).connect(A.destination); o.start(t + i * .1); o.stop(t + i * .1 + .1); }
  }

  /* =====================================================================
     入園資訊牌（咖啡廳後門出來的右手邊） ✏️ 文字可以改
     ===================================================================== */
  function buildBoard() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    let count = 12480 + Math.floor(rnd() * 300), lang = '';
    const F = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
    const draw = () => {
      const x = c.getContext('2d'), zh = P.lang === 'zh';
      x.fillStyle = '#1b2224'; x.fillRect(0, 0, 1024, 768);
      x.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 90; i++) x.fillRect(Math.random() * 1024, Math.random() * 768, 2 + Math.random() * 40, 1);
      x.strokeStyle = 'rgba(210,225,222,.35)'; x.lineWidth = 4; x.strokeRect(26, 26, 972, 716);
      x.fillStyle = '#dfe7e4'; x.textAlign = 'left';
      x.font = '600 76px ' + F;
      x.fillText(zh ? '生態公園' : 'ECO PARK', 70, 140);
      x.font = '400 34px ' + F; x.fillStyle = '#9fb0ad';
      x.fillText(zh ? '全天開放・免費入園・歡迎攜帶數位寵物' : 'Open 24 h · Free entry · Digital pets welcome', 72, 200);
      x.fillStyle = 'rgba(210,225,222,.25)'; x.fillRect(70, 236, 884, 3);
      x.fillStyle = '#9fb0ad'; x.font = '400 36px ' + F;
      x.fillText(zh ? '今日入園' : 'Visitors today', 72, 312);
      x.fillStyle = '#7fe0e4'; x.font = '600 120px "Segoe UI",system-ui,sans-serif';
      x.fillText(count.toLocaleString('en-US'), 66, 436);
      x.fillStyle = '#9fb0ad'; x.font = '400 34px ' + F;
      const rows = zh
        ? ['A 水景步道　1.2 km　往瀑布', 'B 冷卻森林　2.8 km　往白色巨樹', 'C 草坡野餐區　左側石階上去']
        : ['A Waterside Walk   1.2 km  to the falls', 'B Cooling Forest   2.8 km  to the white trees', 'C Picnic Lawn   up the stone steps on the left'];
      rows.forEach((r, i) => x.fillText(r, 72, 530 + i * 62));
      tex.needsUpdate = true; lang = P.lang;
    };
    draw();
    setInterval(() => { const near = Math.hypot(Ot[0] - 2.05, Ot[1] - 1.55) < 14; count += 1 + (Math.random() * 4 | 0); if (near || lang !== P.lang) draw(); }, 5000);   // 只有在附近才重畫（重畫貼圖很吃效能）

    const g = new T.Group();
    const metal = new T.MeshStandardMaterial({ color: 0x3b3f40, roughness: 0.7, metalness: 0.6 });
    for (const s of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 1.9), metal); post.position.set(s * 0.58, 0, 0.95); g.add(post); }
    const back = new T.Mesh(new T.BoxGeometry(1.24, 0.05, 0.95), metal); back.position.set(0, -0.01, 1.3); g.add(back);
    const face = new T.Mesh(new T.PlaneGeometry(1.16, 0.87), new T.MeshBasicMaterial({ map: tex, color: 0xb8c0c0 }));
    face.rotation.set(Math.PI / 2, Math.PI, 0);   // 正面朝 +y（整組轉過去後朝走道）
    face.position.set(0, 0.04, 1.3);
    g.add(face);
    g.position.set(2.05, 1.55, 0); g.rotation.z = Math.PI / 2;
    ve.add(g); board = g;
    block(2.05, 1.55, 0.32);
  }

  /* =====================================================================
     人聲（遠遠的講話聲），下到礦坑就聽不到
     ===================================================================== */
  function startMurmur(A) {
    const sr = A.sampleRate, buf = A.createBuffer(1, sr * 3, sr), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const out = A.createGain(); out.gain.value = 0; out.connect(A.destination);
    const voices = [];
    for (let i = 0; i < 5; i++) {
      const src = A.createBufferSource(); src.buffer = buf; src.loop = true; src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380 + i * 170; f.Q.value = 5;
      const g = A.createGain(); g.gain.value = 0;
      src.connect(f).connect(g).connect(out); src.start();
      voices.push({ g, f });
    }
    murmur = { out, voices };
  }

  /* =====================================================================
     每一格：遊客走路、閃開主角、生氣；動物；人聲；對話泡泡
     ===================================================================== */
  const AVOID = 1.05;   // 遊客和主角保持的距離（公尺）
  let last = performance.now();
  const V3 = () => new T.Vector3();
  function tickPeople(dt, now) {
    for (const v of VIS) {
      if (!v.human) continue;
      const p = v.p;
      let moving = 0;
      // 被撞：一直往對方身上擠就會生氣
      if (v.angry > 0) v.angry -= dt;
      const pd = Math.hypot(Ot[0] - v.x, Ot[1] - v.y);

      if (p.sit) {
        // 坐著的人不會起來，但生氣時會轉頭看你（用泡泡表示）
      } else if (v.pts) {
        // 沿著路線散步；主角在前面就往旁邊閃，閃不開才停下來
        let blocked = false;
        if (v.pause > 0) v.pause -= dt;
        const q = pathAt(v, v.s), tx = q[2] * v.dir, ty = q[3] * v.dir, px = -ty, py = tx;
        const rx = Ot[0] - q[0], ry = Ot[1] - q[1], ahead = rx * tx + ry * ty, side = rx * px + ry * py;
        let want = 0;
        if (ahead > -0.8 && ahead < 2.8 && Math.abs(side - v.off) < AVOID) {
          const cands = [side + AVOID, side - AVOID].sort((a, b) => Math.abs(a) - Math.abs(b));
          want = null;
          for (const c of cands) { const cx = q[0] + px * c, cy = q[1] + py * c; if (Math.abs(c) < 1.8 && freeAt(cx, cy, v, 0.25)) { want = c; break; } }
          if (want == null) { want = v.off; blocked = ahead > 0 && ahead < 1.2; }
        }
        v.off += clamp(want - v.off, -1.6 * dt, 1.6 * dt);
        if (v.hold > 0) { v.hold -= dt; blocked = true; }   // 停下來讓主角摸他的狗
        if (!blocked && v.pause <= 0 && v.angry <= 0) {
          const sp = p.speed || 1;
          v.s += v.dir * sp * dt; moving = 1;
          if (v.s > v.L) { v.s = v.L; v.dir = -1; v.pause = rr(2, 5); }
          if (v.s < 0) { v.s = 0; v.dir = 1; v.pause = rr(2, 5); }
        } else if (Math.abs(want - v.off) > 0.05) moving = 0.6;
        const q2 = pathAt(v, v.s);
        const nx = q2[0] + (-q2[3] * v.dir) * v.off, ny = q2[1] + (q2[2] * v.dir) * v.off;
        v.x = nx; v.y = ny;
        let face = v.pause > 0 ? faceTo(0, 0, -q2[2] * v.dir, -q2[3] * v.dir) : faceTo(0, 0, q2[2] * v.dir, q2[3] * v.dir);
        if (v.angry > 0 || v.hold > 0) face = faceTo(v.x, v.y, Ot[0], Ot[1]);
        v.h = lerpA(v.h, face, dt * 4);
      } else {
        // 站著的人：主角靠太近就往旁邊退開；生氣時瞪著你
        if (!v.moveTo && (pd < AVOID * 0.85 || v.flee > 0)) {
          const ax = (v.x - Ot[0]) / (pd || 1), ay = (v.y - Ot[1]) / (pd || 1);
          for (const k of [0.8, 0.55]) for (const a of [0, 0.7, -0.7, 1.3, -1.3]) {
            if (v.moveTo) break;
            const c = Math.cos(a), s = Math.sin(a), tx = v.x + (ax * c - ay * s) * k, ty = v.y + (ax * s + ay * c) * k;
            if (freeAt(tx, ty, v, 0.3)) v.moveTo = [tx, ty];
          }
          v.flee = 0;
        }
        if (v.moveTo && v.angry <= 1.5) {
          const dx = v.moveTo[0] - v.x, dy = v.moveTo[1] - v.y, d = Math.hypot(dx, dy);
          if (d < 0.04) v.moveTo = null;
          else { const st = Math.min(d, 1.1 * dt); v.x += dx / d * st; v.y += dy / d * st; moving = 1; v.h = lerpA(v.h, faceTo(0, 0, dx, dy), dt * 6); }
        } else {
          const face = v.angry > 0 ? faceTo(v.x, v.y, Ot[0], Ot[1]) : (pd < 2.2 ? lerpA(v.face0, faceTo(v.x, v.y, Ot[0], Ot[1]), 0.35) : v.face0);
          v.h = lerpA(v.h, face, dt * 3);
        }
      }
      v.d = pd;
      if (!cull(v, 26)) { if (!p.sit) { v.g.position.set(v.x, v.y, H(v.x, v.y)); v.g.rotation.z = v.h * Math.PI / 180; } continue; }   // 看不到的人不更新動畫
      v.w += (moving - v.w) * Math.min(1, dt * 5);
      v.walk.setEffectiveWeight(v.w); v.idle.setEffectiveWeight(1 - v.w);
      v.acc = (v.acc || 0) + dt; v.fi = (v.fi || 0) + 1;
      if (pd > 12 && v.fi % 3) { if (!p.sit) { v.g.position.set(v.x, v.y, H(v.x, v.y)); v.g.rotation.z = v.h * Math.PI / 180; } continue; }   // 遠的人動畫每 3 格更新一次
      v.mixer.update(v.acc); v.acc = 0;
      if (p.sit) {   // 坐姿：大腿往前抬、小腿往下折（坐地上時腿往前伸），再把臀部放到椅面／地面
        const gnd = p.sit === 'ground', a = 1.5, kn = gnd ? 0.3 : 1.55;
        if (v.legs[0]) { v.legs[0].rotateX(-a); v.legs[1].rotateX(-a); v.legs[2].rotateX(kn); v.legs[3].rotateX(kn); }
        v.inner.position.z = v.innerZ0 - (v.hip0 - p.seatZ - (gnd ? 0.08 : 0.02));
      } else {
        v.g.position.set(v.x, v.y, H(v.x, v.y));
        v.g.rotation.z = v.h * Math.PI / 180;
      }
    }
  }
  function tickBubbles(now) {
    const cam = P.ye, v3 = new T.Vector3();
    for (const v of VIS) {
      if (!v.bub) continue;
      if (now > v.bubUntil) { v.bub.classList.remove('on'); continue; }
      const top = v.p && v.p.sit ? (v.p.sit === 'ground' ? 1.05 : 1.35) : v.tall + 0.25;
      v3.set(v.x, v.y, H(v.x, v.y) + top).project(cam);
      if (v3.z > 1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) { v.bub.style.visibility = 'hidden'; continue; }
      v.bub.style.visibility = 'visible';
      v.bub.style.transform = `translate(${((v3.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v3.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
  /* ---------- 效能：看不到、太遠的不畫；水面倒影只畫近的 ---------- */
  let FR = null, PM = null, SPH = null;
  function updateFrustum() {
    if (!FR) { FR = new T.Frustum(); PM = new T.Matrix4(); SPH = new T.Sphere(new T.Vector3(), 1.6); }
    PM.multiplyMatrices(P.ye.projectionMatrix, P.ye.matrixWorldInverse); FR.setFromProjectionMatrix(PM);
  }
  function cull(v, maxD) {
    const d = v.d != null ? v.d : Math.hypot(Ot[0] - v.x, Ot[1] - v.y);
    SPH.center.set(v.x, v.y, H(v.x, v.y) + 0.8);
    const on = d < maxD && FR.intersectsSphere(SPH);
    v.g.visible = on;
    return on;
  }
  // 水面倒影（原檔用另一台相機再畫一次整個場景）：離主角 6 公尺以外的人和動物不進倒影
  function skipInMirror(meshes, owner) {
    for (const o of meshes) {
      o.onBeforeRender = (r, s, cam, geo) => { if (cam !== P.ye && owner.d > 6 && geo.drawRange.count !== 0) { o.__dr = geo.drawRange.count; geo.drawRange.count = 0; } };
      o.onAfterRender = (r, s, cam, geo) => { if (o.__dr != null) { geo.drawRange.count = o.__dr; o.__dr = null; } };
    }
  }
  // 原檔的故障特效：麻糬閃爍之後會一直留 25% 的雜訊，看起來像電腦當機 → 降到 7%（閃爍那一下還是完整的）
  setInterval(() => { const g = P.glitch; if (g > 0.2 && g < 0.26) P.glitch = 0.07; }, 200);

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (nowMs - last) / 1000)); last = nowMs;
    if (!T || !VIS.length) return;
    const now = performance.now();
    updateFrustum();
    tickPeople(dt, now);
    if (ANI.length) tickAnimals(dt, now / 1000);
    tickBubbles(now);
    const A = P.audio;
    if (A && P.ts) {
      if (!murmur) startMurmur(A);
      const up = Ot[1] < 25 ? 1 : Math.max(0, 1 - (Ot[1] - 25) / 6);
      murmur.out.gain.setTargetAtTime(0.05 * up, A.currentTime, 0.5);
      for (const vo of murmur.voices) if (Math.random() < dt * 1.4) vo.g.gain.setTargetAtTime(Math.random() < 0.45 ? Math.random() * 0.9 : 0, A.currentTime, 0.12);
    }
  }
  /* =====================================================================
     跟動物互動：蹲下（C）、摸摸（點白點或按 E）
     ===================================================================== */
  // ✏️ 摸動物時主角說的話、牽狗的人說的話、白點上的字
  const PET_LINES = {
    cat: [['Hey there. You’re real, aren’t you.', '嗨。你是真的貓，對吧。'], ['So soft.', '好軟。']],
    dog: [['Hi, buddy.', '嗨，小傢伙。']],
    robodog: [['Good boy. …Good unit.', '乖狗狗。……乖機器。']],
    robocat: [['You’re warm. Like a laptop.', '你是溫的，像筆電。']],
  };
  const OWNER_LINE = ['Go ahead, he’s friendly.', '可以摸，牠很親人。'];
  const PET_LABEL = { cat: ['Pet the cat', '摸摸貓咪'], dog: ['Pet the shiba', '摸摸柴犬'], robodog: ['Pat the robot dog', '摸摸機器狗'], robocat: ['Pet the robot cat', '摸摸機器貓'] };
  const TOUCH = matchMedia('(pointer:coarse)').matches;
  const L = (pair) => pair[P.lang === 'zh' ? 1 : 0];

  // 右下角的「蹲下」按鈕（跟原檔的按鈕同一種毛玻璃膠囊）
  const crouchBtn = document.createElement('button');
  crouchBtn.className = 'glass hide'; crouchBtn.id = 'park-crouch';
  crouchBtn.style.cssText = 'position:fixed;right:calc(18px + env(safe-area-inset-right));bottom:calc(30px + env(safe-area-inset-bottom));height:48px;padding:0 22px;border-radius:24px;font-size:16px;z-index:6;white-space:nowrap';
  document.body.appendChild(crouchBtn);
  const setCrouch = (on) => { crouchOn = on; };
  crouchBtn.onclick = () => setCrouch(!crouchOn);
  // 動物頭上的白點（用原檔的 .spot 樣式）
  const petSpot = document.createElement('button');
  petSpot.className = 'spot hide'; petSpot.innerHTML = '<i></i><span></span>';
  (document.querySelector('#spots') || document.body).appendChild(petSpot);
  let spotTarget = null;
  petSpot.onclick = () => { if (spotTarget) pet(spotTarget); petSpot.blur(); };
  addEventListener('keydown', (e) => {
    if (!P.ts || P.busy || e.repeat) return;
    if (e.code === 'KeyC') setCrouch(!crouchOn);
    if (/^(Key[WASD]|Arrow)/.test(e.code)) auto = null;   // 自己走就取消自動走過去
    // E：原檔自己的白點沒出現時，才給動物用
    if (e.code === 'KeyE' && spotTarget && ![...document.querySelectorAll('#spots .spot:not(.hide)')].some((s) => s !== petSpot)) pet(spotTarget);
  });

  let petCrouchUntil = 0, hintShown = false;

  /* ---------- 鏡頭平滑轉向一個目標（緩動曲線，不會一下子甩過去） ---------- */
  let cam = null;
  function camTo(target, ms, until) {
    const st = window.__dbg && window.__dbg.st ? window.__dbg.st() : null;
    cam = { target, t0: performance.now(), dur: 750, until: performance.now() + ms, stop: until, y0: st ? st.yaw : null, p0: st ? st.pitch : null };
  }
  function tickCam(now) {
    if (!cam) return;
    if (now > cam.until || (cam.stop && cam.stop())) { cam = null; return; }
    const [tx, ty, tz] = cam.target(), dx = tx - Ot[0], dy = ty - Ot[1], d = Math.max(0.3, Math.hypot(dx, dy));
    const eye = H(Ot[0], Ot[1]) + 1.58 - 0.78 * crouchK;
    let yaw = Math.atan2(-dx, dy) * 180 / Math.PI, pitch = clamp(Math.atan2(tz - eye, d) * 180 / Math.PI, -60, 10);
    const k = clamp((now - cam.t0) / cam.dur, 0, 1), e = k * k * (3 - 2 * k);
    if (cam.y0 != null && e < 1) { const dyaw = ((yaw - cam.y0 + 540) % 360 + 360) % 360 - 180; yaw = cam.y0 + dyaw * e; pitch = cam.p0 + (pitch - cam.p0) * e; }
    P.look(yaw, pitch);
  }
  const aniTarget = (a) => () => [a.x, a.y, H(a.x, a.y) + (a.onBench || 0) + (a.animal === 'dog' || a.animal === 'robodog' ? 0.4 : 0.22)];
  const mochiTarget = () => [P.cat.pos[0], P.cat.pos[1], (P.cat.z || 0) + 0.22];
  function sub(text, ms = 2800) {   // 用原檔的字幕位置（原檔正在講台詞時不蓋過去）
    const s = document.querySelector('#sub'); if (!s || P.line) return;
    s.textContent = text; s.classList.add('on');
    clearTimeout(sub.t); sub.t = setTimeout(() => { if (!P.line) s.classList.remove('on'); }, ms);
  }
  function purr(sec) {
    const A = P.audio; if (!A) return;
    const t = A.currentTime, o = A.createOscillator(), f = A.createBiquadFilter(), g = A.createGain(), lfo = A.createOscillator(), lg = A.createGain();
    o.type = 'sawtooth'; o.frequency.value = 26; f.type = 'lowpass'; f.frequency.value = 180;
    lfo.frequency.value = 1.6; lg.gain.value = 0.04; lfo.connect(lg).connect(g.gain);   // 一吸一吐
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.4); g.gain.setValueAtTime(0.09, t + sec - 0.6); g.gain.linearRampToValueAtTime(0, t + sec);
    o.connect(f).connect(g).connect(A.destination); o.start(t); lfo.start(t); o.stop(t + sec); lfo.stop(t + sec);
  }
  function chirp() {   // 機器寵物開心的嗶嗶聲
    const A = P.audio; if (!A) return;
    const t = A.currentTime;
    [1200, 1600, 2000, 1600].forEach((fq, i) => { const o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = fq; g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.035, t + i * .09 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .09 + .08); o.connect(g).connect(A.destination); o.start(t + i * .09); o.stop(t + i * .09 + .1); });
  }
  function pet(a) {
    const now = performance.now();
    a.petUntil = now + 3200; a.calmUntil = now + 10000; a.fleeing = false; a.tgt = null;
    petCrouchUntil = now + 3200; camTo(aniTarget(a), 3200);
    const lines = PET_LINES[a.animal] || PET_LINES.cat;
    sub(L(lines[(rnd() * lines.length) | 0]));
    if (a.animal === 'cat' || a.animal === 'dog') purr(a.animal === 'cat' ? 3 : 0.01); else chirp();
    if (a.owner) { a.owner.hold = 3.4; bubble(a.owner, L(OWNER_LINE), 2600); }
    spotTarget = null; petSpot.classList.add('hide');
  }
  /* ---------- 直接點動物（或麻糬）就能互動；滑鼠移到牠身上，牠會轉頭看你 ---------- */
  // ✏️ 平常點麻糬時主角說的話（礦坑裡原檔自己的「摸摸麻糬」不受影響）
  const MOCHI_PET = ['Mochi rubs his head against my hand.', '麻糬用頭蹭了蹭我的手。'];
  let auto = null, mochiPetUntil = 0;   // auto：點了遠一點的動物，主角自己走過去
  function walkTo(getPos, reach, onArrive) { auto = { getPos, reach, onArrive, t0: performance.now(), stuck: 0 }; }
  function tickAuto(now, dt) {
    if (!auto) return;
    if (P.busy || now - auto.t0 > 6000) { auto = null; return; }
    const [tx, ty] = auto.getPos(), dx = tx - Ot[0], dy = ty - Ot[1], d = Math.hypot(dx, dy);
    if (d <= auto.reach) { const f = auto.onArrive; auto = null; f(); return; }
    const st = Math.min(d - auto.reach + 0.02, 1.7 * dt), ux = Ot[0] + dx / d * st, uy = Ot[1] + dy / d * st;
    let moved = false;
    if (walkFn(ux, Ot[1])) { Ot[0] = ux; moved = true; }
    if (walkFn(Ot[0], uy)) { Ot[1] = uy; moved = true; }
    if (!moved && (auto.stuck += dt) > 0.6) { auto = null; return; }
    P.look(Math.atan2(-dx, dy) * 180 / Math.PI, -10);
  }
  function petMochi() {
    const now = performance.now();
    if (now < mochiPetUntil) return;
    // 礦坑裡原檔自己的「摸摸麻糬」白點出現時，就按它（劇情會往下走）
    const label = L(['Pet Mochi', '摸摸麻糬']);
    const own = [...document.querySelectorAll('#spots .spot:not(.hide)')].find((s) => s !== petSpot && s.textContent.trim() === label);
    if (own) { own.click(); return; }
    if (P.busy) return;
    mochiPetUntil = now + 4000; petCrouchUntil = now + 2800; camTo(mochiTarget, 2800);
    purr(2.6); sub(L(MOCHI_PET));
  }
  // 螢幕上 (px, py) 點到的是哪隻動物（或麻糬）：把牠們投影到畫面上，看離點的位置夠不夠近
  function pickAt(px, py) {
    if (!T || !P.ye) return null;
    const v3 = new T.Vector3(), focal = innerHeight / 2 / Math.tan((P.ye.fov || 60) * Math.PI / 360);
    let best = null, bs = 1e9;
    const test = (x, y, z, size, hit) => {
      const d = Math.hypot(x - Ot[0], y - Ot[1]); if (d > 7) return;
      v3.set(x, y, z).project(P.ye); if (v3.z > 1) return;
      const sx = (v3.x + 1) / 2 * innerWidth, sy = (1 - v3.y) / 2 * innerHeight, r = Math.max(34, size / Math.max(d, 0.3) * focal);
      const dist = Math.hypot(sx - px, sy - py);
      if (dist < r && dist / r < bs) { bs = dist / r; best = hit; }
    };
    for (const a of ANI) test(a.x, a.y, H(a.x, a.y) + (a.onBench || 0) + (a.animal === 'dog' || a.animal === 'robodog' ? 0.38 : 0.2), 0.34, { a });
    if (P.cat && P.cat.pos) test(P.cat.pos[0], P.cat.pos[1], (P.cat.z || 0) + 0.2, 0.32, { mochi: true });
    return best;
  }
  function tapAt(px, py) {
    if (!P.ts) return;
    const hit = pickAt(px, py); if (!hit) return;
    const pos = hit.mochi ? () => [P.cat.pos[0], P.cat.pos[1]] : () => [hit.a.x, hit.a.y];
    const act = hit.mochi ? petMochi : () => pet(hit.a);
    const [x, y] = pos();
    if (Math.hypot(x - Ot[0], y - Ot[1]) < 1.6) act(); else walkTo(pos, 1.1, act);
  }
  {
    const cv = document.querySelector('#c');
    let down = null;
    if (cv) {
      cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
      cv.addEventListener('pointerup', (e) => {
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && performance.now() - down.t < 450) tapAt(e.clientX, e.clientY);   // 點一下（不是拖曳轉頭）
        down = null;
      });
      cv.addEventListener('pointermove', (e) => {
        if (e.buttons || e.pointerType !== 'mouse') return;
        const hit = P.ts ? pickAt(e.clientX, e.clientY) : null;
        cv.style.cursor = hit ? 'pointer' : '';
        if (hit && hit.a) hit.a.hoverUntil = performance.now() + 400;   // 被滑鼠指到：轉頭看你
      });
    }
  }
  // 每一格：蹲下的高度、白點、鏡頭對準被摸的動物、第一次靠近動物的提示
  let lastOt = [Ot[0], Ot[1]], lastT = performance.now();
  function tickInteract(now) {
    const dt = Math.max(1e-3, (now - lastT) / 1000); lastT = now;
    const sp = Math.hypot(Ot[0] - lastOt[0], Ot[1] - lastOt[1]) / dt; lastOt = [Ot[0], Ot[1]];
    playerSpeed += (Math.min(sp, 5) - playerSpeed) * Math.min(1, dt * 6);
    const free = P.ts && !P.busy && !document.body.classList.contains('hold');   // 礦坑裡也可以蹲
    const inPark = free && Ot[1] < 25.3;
    if (P.line === 'pet' || P.line === 'leave') petCrouchUntil = now + 500;   // 摸麻糬、牠留下逗貓棒：蹲下來
    const want = (crouchOn && free) || now < petCrouchUntil ? 1 : 0;
    crouchK += (want - crouchK) * Math.min(1, dt * 6);
    crouchBtn.classList.toggle('hide', !free);
    tickAuto(now, dt);
    tickCam(now);
    crouchBtn.textContent = L(crouchOn ? ['Stand up', '站起來'] : ['Crouch', '蹲下']) + (TOUCH ? '' : ' (C)');
    // 最近、在前方的動物 → 白點
    spotTarget = null;
    if (inPark && ANI.length && T) {
      let best = null, bd = 1.8;
      for (const a of ANI) { const d = Math.hypot(a.x - Ot[0], a.y - Ot[1]); if (d < bd && now > (a.petUntil || 0)) { bd = d; best = a; } }
      if (best) {
        const v3 = new T.Vector3(best.x, best.y, H(best.x, best.y) + (best.onBench || 0) + (best.animal === 'dog' || best.animal === 'robodog' ? 0.75 : 0.5)).project(P.ye);
        if (v3.z < 1 && Math.abs(v3.x) < 0.9 && Math.abs(v3.y) < 0.85) {
          spotTarget = best;
          petSpot.lastChild.textContent = L(PET_LABEL[best.animal] || PET_LABEL.cat);
          petSpot.style.transform = `translate(${((v3.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v3.y) / 2 * innerHeight).toFixed(1)}px)`;
        }
      }
      // 第一次走到動物附近：提示可以蹲下
      if (!hintShown) for (const a of ANI) if (!a.owner && !a.onBench && Math.hypot(a.x - Ot[0], a.y - Ot[1]) < 3.5) {
        hintShown = true;
        const h = document.querySelector('#hint');
        if (h) { delete h.dataset.k; h.textContent = L(TOUCH ? ['Tap Crouch — animals will come to you', '點「蹲下」，動物會靠過來'] : ['Press C to crouch — animals will come to you', '按 C 蹲下，動物會靠過來']); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 6000); }
        break;
      }
    }
    petSpot.classList.toggle('hide', !spotTarget);
  }
  setInterval(() => tickInteract(performance.now()), 33);
  /* =====================================================================
     麻糬：配音的發音、說到麻糬時鏡頭轉過去
     ===================================================================== */
  // 原本的配音把「Mochi」念成像「matcha」。有 Mochi 的三句重新配音（assets/s2park/voice/），
  // 讓原檔的同名配音寫不進去，遊戲播這三句時就會用新的。要換回原本的，把 voice 資料夾裡的檔案刪掉就好。
  const VOICE_FIX = ['start', 'glitch', 'pet'];
  (async () => {
    if (!P.voices) return;
    const files = {};
    await Promise.all(VOICE_FIX.map(async (k) => {
      try { const r = await fetch('voice/' + k + '.mp3'); if (r.ok) files[k] = await r.arrayBuffer(); } catch (e) { /* 沒有檔案就用原本的 */ }
    }));
    const mine = {};
    for (const k in files) Object.defineProperty(P.voices, k, { configurable: true, get: () => mine[k], set: () => {} });
    while (!P.audio) await new Promise((r) => setTimeout(r, 100));   // 按下開始才有音效
    for (const k in files) mine[k] = await P.audio.decodeAudioData(files[k]);
  })();

  // 說到麻糬的台詞：鏡頭用緩動曲線轉向麻糬（開場、麻糬閃爍各 1.8 秒；牠不能再往前、摸牠：整句都看著牠）
  // 「牠留下逗貓棒」那句不管：原檔自己會把鏡頭轉回前方的出口
  const MOCHI_LINES = { start: 1800, glitch: 1800, stop: 0, pet: 0 };
  let lastLine = null;
  setInterval(() => {
    const ln = P.line;
    if (ln === lastLine) return;
    lastLine = ln;
    if (!ln || !(ln in MOCHI_LINES) || !P.cat || !P.cat.pos) return;
    const ms = MOCHI_LINES[ln];
    camTo(mochiTarget, ms || 8000, ms ? null : () => P.line !== ln);
  }, 50);
  requestAnimationFrame(frame);

  load().catch((e) => console.warn('[park] 遊客載入失敗（需要網路）', e));
  // 除錯：__dbg.vis 遊客、__dbg.park() 內部狀態、__dbg.walkmap() 印出草坡哪裡可以走
  if (window.__dbg) {
    window.__dbg.vis = VIS;
    window.__dbg.park = () => ({ T, board, ANI, H, hillOK, stairTop });
    // 模擬主角往 (dx, dy) 方向走 n 步（每步 1/60 秒，跟原檔一樣分開判斷 x、y）
    window.__dbg.sim = (dx, dy, n = 60, sp = 1.95) => { const l = Math.hypot(dx, dy) || 1; for (let i = 0; i < n; i++) { const u = Ot[0] + dx / l * sp / 60, w = Ot[1] + dy / l * sp / 60; if (walkFn(u, Ot[1])) Ot[0] = u; if (walkFn(Ot[0], w)) Ot[1] = w; } return [+Ot[0].toFixed(2), +Ot[1].toFixed(2), +H(Ot[0], Ot[1]).toFixed(2)]; };
    // 棧道左邊花台上哪裡有灌木（找石階的位置用）
    window.__dbg.planter = () => { const veg = ve.children.find((o) => o.isMesh && o.geometry.attributes.nm && o.material.uniforms.dk && o.material.uniforms.dk.value === 0 && o.material.uniforms.has.value === 1); const cnt = {}; eachVert(veg, (x, y, z) => { if (x < -2.4 && x > -4.2 && z > 0.15 && z < 1.6) { const k = (Math.floor(y * 2) / 2).toFixed(1); cnt[k] = (cnt[k] || 0) + 1; } }); const out = []; for (let y = 8.5; y < 24; y += 0.5) out.push(y.toFixed(1) + ':' + (cnt[y.toFixed(1)] || 0) + (hillOK(-4.1, y + 0.25) ? 'H' : '')); return out.join(' '); };
    window.__dbg.walkmap = () => {
      if (!GB) return 'no ground';
      const rows = [];
      for (let cy = GH - 1; cy >= 0; cy--) {
        let r = String((GY0 + cy * GS).toFixed(1)).padStart(5) + ' ';
        for (let cx = 0; cx < GW; cx++) { const x = GX0 + cx * GS, y = GY0 + cy * GS; r += inStairs(x, y) ? 'S' : hillOK(x, y, 0) ? '.' : GZ[cy * GW + cx] > -90 ? '#' : ' '; }
        rows.push(r);
      }
      const marks = PEOPLE.filter((p) => p.path).map((p) => p.path.map(([x, y]) => `${x},${y}:${hillOK(x, y) || (origEl && origEl(x, y, 0.2, 0)) || inStairs(x, y) ? 'ok' : 'X'}`).join(' '));
      return 'x ' + GX0 + ' → ' + (GX0 + GW * GS) + '\n' + rows.join('\n') + '\n' + marks.join('\n');
    };
  }
})();
