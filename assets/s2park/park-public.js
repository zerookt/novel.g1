/* =====================================================================
   生態公園「對外開放」：遊客、入園資訊牌、人聲（組員要求：公園要像國家公園，很多人來玩）
   ---------------------------------------------------------------------
   組員 3 的公園檔 scene2-cooling-basin-park.html 是壓縮過的打包檔，不要直接改。
   `node tools/patch-park.js` 只在它裡面插一小段「掛鉤」（window.__park）和一行
   <script src="park-public.js">，之後改這個檔案就好，不用再動那個 24 MB 的檔。

   window.__park 提供：
     ve 場景、ye 相機、Ot 玩家位置 [x,y]、Kr(x,y) 地面高度、
     me 劇情階段、ts 遊戲開始了沒、busy 劇情進行中、lang 語言 'zh'/'en'、audio 音效、
     wrapWalk(f) 包住原本的走路碰撞函式

   座標：公尺，z 朝上。木棧道 x 約 -2.5 ~ 2.4，y 從咖啡廳後門 0 到瀑布幕 25。
   朝向 face（度）：0 = 面向瀑布（+y），90 = 面向左邊（-x），-90 = 面向右邊水池（+x）。
   ===================================================================== */
(function parkPublic() {
  const P = window.__park;
  if (!P) return console.warn('[park] 找不到 window.__park，先跑 node tools/patch-park.js');
  const { ve, Ot, Kr } = P;
  const VIS = [];           // 所有遊客（和擋路的東西）
  const RAD = 0.32;         // 遊客的身體半徑（玩家不能穿過去）

  /* ---------- 遊客清單：想加人、移位置，改這裡就好 ---------- */
  // walk: [x, 起點 y, 終點 y]  在兩點之間來回散步，走到底會停下來看一下風景
  // at:   [x, y]               站著不動；face 是面向的角度
  // top / bottom：上衣、褲子的顏色；hair：頭髮顏色；beard: false 拿掉鬍子；hat: true 戴帽子；s：身高比例
  const PEOPLE = [
    { walk: [-0.95, 2.4, 22.4], speed: 1.0, phase: 0.05, top: 0x6f7a80, bottom: 0x2b2e33, hair: 0x2a221d, beard: false },
    { walk: [-0.5, 2.4, 22.4], speed: 1.0, phase: 0.09, top: 0xb9b4a8, bottom: 0x4a4f57, hair: 0x15130f, s: 0.96 },   // 和前一位並肩散步
    { walk: [0.85, 2.8, 21.8], speed: 1.1, phase: 0.55, top: 0x3e4448, bottom: 0x6b6257, hair: 0x3b2f25 },
    { walk: [-0.05, 3.2, 22.8], speed: 0.9, phase: 0.78, top: 0x8a6f5a, bottom: 0x1f2328, hair: 0x6e6a64, beard: false, s: 0.95 },
    { walk: [0.4, 2.2, 20.8], speed: 1.2, phase: 0.32, top: 0x5d6b5a, bottom: 0x2b2e33, hair: 0x1c1915 },
    // 看標語的兩個人
    { at: [1.85, 7.15], face: -80, top: 0xd0d0cc, bottom: 0x4a4f57, hair: 0x2a221d, beard: false },
    { at: [1.9, 8.75], face: -100, top: 0x2f3a4a, bottom: 0x7d786c, hat: true },
    // 伸手摸全息蕨類
    { at: [-2.0, 13.3], face: 95, top: 0x7a5a5e, bottom: 0x2b2e33, hair: 0x15130f, beard: false, s: 0.94 },
    { at: [-1.7, 14.3], face: 125, top: 0x9aa0a0, bottom: 0x1f2328, hair: 0x4a3b2e },
    // 靠在欄杆看水池
    { at: [1.98, 15.4], face: -95, top: 0x55606a, bottom: 0x6b6257, hat: true },
    // 在瀑布前拍照（中間留給主角走過去）
    { at: [-1.75, 21.7], face: 8, top: 0xbfb6a6, bottom: 0x3a3f46, hair: 0x2a221d, beard: false },
    { at: [1.65, 22.3], face: -12, top: 0x44505a, bottom: 0x2b2e33, hair: 0x8a857c },
    { at: [1.15, 22.95], face: -4, top: 0x8c7f6c, bottom: 0x1f2328, hair: 0x15130f, beard: false, s: 0.93 },
  ];

  /* ---------- 公園設施：想加長椅、桌椅、野餐墊、園燈，改這裡 ---------- */
  // 長椅 at: [x, y]，face 是坐的人面向的角度；people 裡的 seat 是坐的位置（-0.6 ~ 0.6，沿著椅子）
  const BENCHES = [
    { at: [-2.22, 10.6], face: -90, people: [{ seat: -0.38, top: 0x6a5d52, bottom: 0x2b2e33, hair: 0x15130f, beard: false }, { seat: 0.4, top: 0x4f5b63, bottom: 0x4a4f57, hair: 0x3b2f25 }] },
    { at: [-2.22, 17.7], face: -90, people: [{ seat: 0.3, top: 0xa59e90, bottom: 0x1f2328, hair: 0x6e6a64 }] },
    { at: [1.78, 10.0], face: -90, people: [{ seat: -0.2, top: 0x39424a, bottom: 0x6b6257, hair: 0x2a221d, beard: false }] },   // 面向水池
    { at: [1.78, 14.0], face: -90, people: [{ seat: -0.35, top: 0xc8c2b6, bottom: 0x3a3f46, hair: 0x15130f }, { seat: 0.35, top: 0x5d6b5a, bottom: 0x1f2328, hair: 0x4a3b2e, beard: false }] },
  ];
  // 咖啡廳門口的戶外座位：小圓桌 at: [x, y]，前後各一張椅子；people 是 [前面的人, 後面的人]（null = 空位）
  const CAFE = [
    { at: [-1.95, 2.9], people: [{ top: 0x8a7a6a, bottom: 0x2b2e33, hair: 0x15130f, beard: false }, { top: 0x4a5560, bottom: 0x4a4f57, hair: 0x2a221d }] },
    { at: [-1.95, 5.7], people: [null, { top: 0xb7b0a2, bottom: 0x1f2328, hair: 0x6e6a64, beard: false }] },
  ];
  // 草坡上的野餐墊 at: [x, y]，face 是坐的人面向的角度
  const PICNIC = [
    { at: [-7.2, 14.6], face: -100, color: ['#b9ab8f', '#6f7f86'], people: [{ off: [-0.35, -0.3], top: 0xd2cabb, bottom: 0x3a3f46, hair: 0x15130f, beard: false }, { off: [0.3, 0.25], face: -150, top: 0x55606a, bottom: 0x6b6257, hair: 0x3b2f25 }] },
    { at: [-9.6, 20.2], face: -80, color: ['#a8868a', '#d8d0c0'], people: [{ off: [0, 0], top: 0x7a6a5a, bottom: 0x1f2328, hair: 0x2a221d, beard: false }] },
    { at: [-6.6, 22.6], face: -70, color: ['#8e9a80', '#cfc6b2'], people: [{ off: [-0.2, 0.1], top: 0x9aa0a8, bottom: 0x2b2e33, hair: 0x8a857c }, { off: [0.35, -0.3], face: -30, top: 0x6f5a4a, bottom: 0x4a4f57, hair: 0x15130f, beard: false }] },
  ];
  // 園燈 [x, y]
  const LAMPS = [[-2.45, 8.9], [-2.45, 15.3], [-2.45, 21.0], [2.3, 7.95], [2.3, 20.4]];

  // 坐著的人也加進遊客清單（位置由上面的設施算出來）
  const rot = (dx, dy, deg) => { const a = deg * Math.PI / 180; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
  for (const b of BENCHES) for (const q of b.people || []) {
    const [dx, dy] = rot(q.seat, -0.05, b.face);
    PEOPLE.push({ ...q, sit: 'chair', pos: [b.at[0] + dx, b.at[1] + dy], face: b.face, seatZ: 0.46 });
  }
  for (const t of CAFE) t.people.forEach((q, i) => {
    if (!q) return;
    const s = i ? 1 : -1;   // 前面的椅子在 y-0.6 面向 +y，後面的在 y+0.6 面向 -y
    PEOPLE.push({ ...q, sit: 'chair', pos: [t.at[0], t.at[1] + s * 0.62], face: i ? 180 : 0, seatZ: 0.46 });
  });
  for (const k of PICNIC) for (const q of k.people) {
    const [dx, dy] = rot(q.off[0], q.off[1], k.face);
    PEOPLE.push({ ...q, sit: 'ground', pos: [k.at[0] + dx, k.at[1] + dy], face: q.face ?? k.face, seatZ: 0 });
  }

  /* ---------- 玩家不能穿過遊客（只擋玩家，麻糬照走） ---------- */
  P.wrapWalk((orig) => function (x, y, e = 0.24, n = 1) {
    if (!orig(x, y, e, n)) return false;
    if (n) for (const v of VIS) {
      const d = Math.hypot(x - v.x, y - v.y), now = Math.hypot(Ot[0] - v.x, Ot[1] - v.y);
      if (d < (v.r || RAD) + e * 0.6 && d < now - 1e-4) return false;   // 只擋「越走越近」，被擠到時還是能走開
    }
    return true;
  });

  const lerpA = (a, b, k) => { let d = ((b - a + 540) % 360 + 360) % 360 - 180; return a + d * Math.min(1, k); };

  /* ---------- 載入人物：three.js 官方範例的 ReadyPlayerMe 寫實人物（一般外套、長褲），動畫借 Soldier 的 Idle/Walk ---------- */
  const BASE = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r188/examples/models/gltf/';
  let T = null, murmur = null, board = null;

  async function load() {
    T = await import('three');   // 和原檔同一版（r188），import map 由 patch-park.js 加
    const [{ GLTFLoader }, SkeletonUtils] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/utils/SkeletonUtils.js')]);
    const loader = new GLTFLoader();
    const get = (n) => new Promise((res, rej) => loader.load(BASE + n, res, undefined, rej));
    const [human, mal] = await Promise.all([get('readyplayer.me.glb'), get('Soldier.glb')]);

    // 原檔的場景沒有燈（全部用自訂 shader 算光），人物要自己補一組跟它一樣方向的陰天光
    const SUN = new T.Vector3(-0.711, 0.452, 0.538);
    const hemi = new T.HemisphereLight(0xc2ccd2, 0x4d463d, 3.2); hemi.position.set(0, 0, 1); ve.add(hemi);
    const sun = new T.DirectionalLight(0xffe2c0, 3.0); sun.position.copy(SUN).multiplyScalar(20); ve.add(sun);

    // 腳下的影子（軟的圓形）
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const cx = sc.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const shadowMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false });
    const shadowGeo = new T.PlaneGeometry(0.9, 0.9);

    // 草坪、長椅、桌椅、園燈、野餐墊（要先等原檔的地形載入，才知道草坡多高）
    for (let t = 0; t < 200 && !buildGround(); t++) await new Promise((r) => setTimeout(r, 250));
    buildPark();

    // 短髮：這個人物的頭髮原本藏在帽子底下（模型裡沒有頭髮），拿掉帽子要自己補一片貼著頭頂的髮型
    const hairGeo = new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const hairMats = {};
    const hairMat = (c) => hairMats[c] || (hairMats[c] = new T.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0 }));

    // Soldier 的骨頭叫 mixamorigHips…，ReadyPlayerMe 叫 Hips…（同一套 Mixamo 骨架），改名就能共用動畫；只用旋轉，不用位移
    const clip = (name) => {
      const c = mal.animations.find((a) => a.name === name).clone();
      // 臀部那一軌不套用：Soldier 的臀部原始方向和 ReadyPlayerMe 不同，套了整個人會橫躺
      c.tracks = c.tracks.filter((tr) => /\.quaternion$/.test(tr.name) && !/Hips\.quaternion$/.test(tr.name));
      c.tracks.forEach((tr) => { tr.name = tr.name.replace('mixamorig', ''); });
      return c;
    };

    PEOPLE.forEach((p, i) => {
      const inner = SkeletonUtils.clone(human.scene);
      inner.traverse((o) => {
        if (!o.isMesh) return;
        o.frustumCulled = false;
        o.material = o.material.clone();
        o.material.envMapIntensity = 0;
        o.material.metalness = 0;
        o.material.roughness = Math.max(o.material.roughness ?? 1, 0.75);
        // 每個人換不同的上衣和褲子（低飽和的城市色調，跟公園的灰藍調一致）
        const n = o.material.name || '';
        if (/Outfit_Top/.test(n)) { o.material.map = null; o.material.color.set(p.top || 0x6f7a80); }
        if (/Outfit_Bottom/.test(n)) { o.material.map = null; o.material.color.set(p.bottom || 0x2b2e33); }
        if (/Beard/.test(n) && p.beard === false) o.visible = false;
        if (/Headwear/.test(n) && !p.hat) o.visible = false;   // 原本每個人都戴同一頂紳士帽，只留 hat: true 的人
      });
      if (!p.hat) {
        const head = inner.getObjectByName('Head'), top = inner.getObjectByName('HeadTop_End');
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
      const k = 1.75 * (p.s || 1) / h;
      inner.scale.multiplyScalar(k);
      inner.position.z -= box.min.z * k;

      const g = new T.Group(); g.add(inner);
      const sh = new T.Mesh(shadowGeo, shadowMat); sh.position.z = 0.012; sh.scale.setScalar(p.s || 1); sh.renderOrder = 2; g.add(sh);

      const mixer = new T.AnimationMixer(inner);
      const idle = mixer.clipAction(clip('Idle')), walk = mixer.clipAction(clip('Walk'));
      idle.play(); walk.play();
      idle.time = Math.random() * 3; walk.time = Math.random();
      const v = { g, mixer, idle, walk, w: 0, p, x: 0, y: 0, h: p.face || 0, dir: 1, pause: 0 };
      if (p.walk) {
        const [x, a, b] = p.walk, t = p.phase || 0;
        v.x = x; v.y = a + (b - a) * t; v.dir = i % 2 ? -1 : 1; v.h = v.dir > 0 ? 0 : 180;
        walk.timeScale = p.speed || 1;
      } else {
        [v.x, v.y] = p.pos || p.at;
      }
      const baseZ = p.sit === 'ground' ? (ground(v.x, v.y) ?? 0) : Kr(v.x, v.y);
      g.position.set(v.x, v.y, baseZ);
      g.rotation.z = v.h * Math.PI / 180;
      if (p.sit) {   // 坐著：記下骨頭和站著時臀部的高度，每一格再把腿折起來、整個人往下放
        const bn = (n) => inner.getObjectByName(n);
        v.legs = [bn('LeftUpLeg'), bn('RightUpLeg'), bn('LeftLeg'), bn('RightLeg')];
        v.inner = inner; v.innerZ0 = inner.position.z;
        g.rotation.z = v.h * Math.PI / 180; g.updateMatrixWorld(true);
        v.hip0 = bn('Hips').getWorldPosition(new T.Vector3()).z - baseZ;
        sh.visible = p.sit === 'ground';
      }
      ve.add(g); VIS.push(v);
    });
    buildBoard();
  }

  /* ---------- 草坡的高度：從原檔的地形（土壤材質）讀出來 ---------- */
  // 原檔把幾何壓成 0~1 的整數，在 shader 裡才用 lo + position * sz 還原成公尺；nm.w 是材質編號，14 = soil（土壤）
  const GX0 = -20, GY0 = 6, GS = 0.5, GW = 42, GH = 44;   // 左邊草坡：x -20 ~ 1、y 6 ~ 28，每格 0.5 m
  let GZ = null;
  function buildGround() {
    const m = ve.children.find((o) => o.isMesh && o.geometry.attributes.nm && o.material.uniforms && o.material.uniforms.dk && Math.abs(o.material.uniforms.dk.value - 0.35) < 1e-3);
    if (!m) return false;
    const u = m.material.uniforms, lo = u.lo.value, sz = u.sz.value, pos = m.geometry.attributes.position, nm = m.geometry.attributes.nm;
    const z = new Float32Array(GW * GH).fill(-99);
    for (let i = 0; i < pos.count; i++) {
      if (Math.round(nm.getW(i)) !== 14 || nm.getZ(i) < 50) continue;   // 只要朝上的土壤
      const x = lo.x + pos.getX(i) * sz.x, y = lo.y + pos.getY(i) * sz.y, h = lo.z + pos.getZ(i) * sz.z;
      const cx = Math.round((x - GX0) / GS), cy = Math.round((y - GY0) / GS);
      if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) continue;
      if (h > z[cy * GW + cx]) z[cy * GW + cx] = h;
    }
    // 補洞：空格子用周圍的平均（兩輪）
    for (let pass = 0; pass < 2; pass++) {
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
    GZ = z; return true;
  }
  const gAt = (cx, cy) => (cx < 0 || cy < 0 || cx >= GW || cy >= GH) ? -99 : GZ[cy * GW + cx];
  function ground(x, y) {   // 草坡上 (x, y) 的高度；不在草坡上回傳 null
    if (!GZ) return null;
    const fx = (x - GX0) / GS, fy = (y - GY0) / GS, cx = Math.floor(fx), cy = Math.floor(fy), ax = fx - cx, ay = fy - cy;
    const a = gAt(cx, cy), b = gAt(cx + 1, cy), c = gAt(cx, cy + 1), d = gAt(cx + 1, cy + 1);
    if (a < -90 || b < -90 || c < -90 || d < -90) { const m = Math.max(a, b, c, d); return m < -90 ? null : m; }
    return (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay;
  }

  /* ---------- 公園設施 ---------- */
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }
  const rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })();

  function buildPark() {
    const M = {
      wood: new T.MeshStandardMaterial({ color: 0x6a5242, roughness: 0.85 }),
      wood2: new T.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9 }),
      iron: new T.MeshStandardMaterial({ color: 0x2a2d2f, roughness: 0.55, metalness: 0.6 }),
      top: new T.MeshStandardMaterial({ color: 0xc4beb2, roughness: 0.7 }),
    };
    const box = (w, d, h, x, y, z, mat, parent) => { const m = new T.Mesh(new T.BoxGeometry(w, d, h), mat); m.position.set(x, y, z); parent.add(m); return m; };
    const place = (g, x, y, deg) => { g.position.set(x, y, 0); g.rotation.z = deg * Math.PI / 180; ve.add(g); };
    const block = (x, y, r) => VIS.push({ x, y, r, static: true });

    /* 草坪：沿著草坡的地形鋪一層草（只鋪在有土的地方） */
    if (GZ) {
      const grass = canvasTex(512, 512, (x, w, h) => {
        x.fillStyle = '#3d4a2f'; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 9000; i++) {
          const px = rnd() * w, py = rnd() * h, l = 4 + rnd() * 10, g = 70 + rnd() * 60 | 0;
          x.strokeStyle = `rgba(${g * 0.75 | 0},${g},${g * 0.55 | 0},${0.35 + rnd() * 0.4})`; x.lineWidth = 1 + rnd();
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rnd() - 0.5) * 4, py - l); x.stroke();
        }
        for (let i = 0; i < 60; i++) {   // 一塊塊顏色深淺不同（踩過、曬乾的地方）
          const px = rnd() * w, py = rnd() * h, r = 20 + rnd() * 60, gr = x.createRadialGradient(px, py, 0, px, py, r);
          gr.addColorStop(0, rnd() < 0.5 ? 'rgba(120,112,70,.18)' : 'rgba(20,30,15,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = gr; x.fillRect(0, 0, w, h);
        }
      }, true);
      const vs = [], uv = [], idx = [], id = new Int32Array(GW * GH).fill(-1);
      for (let cy = 0; cy < GH; cy++) for (let cx = 0; cx < GW; cx++) {
        const h = GZ[cy * GW + cx]; if (h < -90) continue;
        const x = GX0 + cx * GS, y = GY0 + cy * GS;
        if (x > -3.1) continue;   // 不要蓋到棧道邊的花台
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
      const lawn = new T.Mesh(geo, new T.MeshStandardMaterial({ map: grass, color: 0x9ea792, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      ve.add(lawn);

      // 一叢叢比較高的草，讓草坪不會像一張貼紙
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
      const mergePos = [...card.attributes.position.array, ...card2.attributes.position.array];
      const mergeUv = [...card.attributes.uv.array, ...card2.attributes.uv.array];
      const mergeN = [...card.attributes.normal.array, ...card2.attributes.normal.array];
      tuftGeo.setAttribute('position', new T.Float32BufferAttribute(mergePos, 3));
      tuftGeo.setAttribute('uv', new T.Float32BufferAttribute(mergeUv, 2));
      tuftGeo.setAttribute('normal', new T.Float32BufferAttribute(mergeN, 3));
      tuftGeo.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]);
      const N = 3200, tufts = new T.InstancedMesh(tuftGeo, new T.MeshStandardMaterial({ map: blade, alphaTest: 0.5, side: T.DoubleSide, roughness: 1 }), N);
      const mtx = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), col = new T.Color();
      let n = 0;
      for (let t = 0; t < N * 4 && n < N; t++) {
        const x = -16 + rnd() * 12.9, y = 7.5 + rnd() * 18, h = ground(x, y);
        if (h == null || x > -3.15) continue;
        const k = 0.1 + rnd() * 0.14;
        q.setFromAxisAngle(new T.Vector3(0, 0, 1), rnd() * 6.28); s.set(k * 1.7, k * 1.7, k); p.set(x, y, h + 0.02);
        tufts.setMatrixAt(n, mtx.compose(p, q, s)); tufts.setColorAt(n, col.setRGB(0.5 + rnd() * 0.25, 0.55 + rnd() * 0.2, 0.42 + rnd() * 0.18)); n++;
      }
      tufts.count = n; tufts.frustumCulled = false; ve.add(tufts);
    }

    /* 長椅：木頭椅面＋鑄鐵椅腳，長度沿著 x、坐的人面向 +y */
    const bench = () => {
      const g = new T.Group();
      for (const sx of [-0.72, 0.72]) {
        box(0.05, 0.06, 0.44, sx, 0.17, 0.22, M.iron, g);                           // 前腳
        const back = box(0.05, 0.06, 0.86, sx, -0.2, 0.43, M.iron, g); back.rotation.x = 0.12;   // 後腳連椅背
        box(0.05, 0.46, 0.05, sx, -0.02, 0.43, M.iron, g);                           // 椅面下的橫桿
        const arm = box(0.05, 0.42, 0.04, sx, 0.0, 0.66, M.iron, g);                  // 扶手
      }
      for (let i = 0; i < 4; i++) box(1.62, 0.085, 0.03, 0, 0.16 - i * 0.105, 0.46, i % 2 ? M.wood2 : M.wood, g);
      for (let i = 0; i < 3; i++) { const s = box(1.62, 0.025, 0.08, 0, -0.24 - i * 0.012, 0.6 + i * 0.11, i % 2 ? M.wood : M.wood2, g); s.rotation.x = 0.12; }
      return g;
    };
    for (const b of BENCHES) {
      const g = bench(); place(g, b.at[0], b.at[1], b.face);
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
      for (const [dx, dy, r] of [[-0.1, 0.05, 0.045], [0.12, -0.06, 0.04]]) {   // 咖啡杯
        const cup = new T.Mesh(new T.CylinderGeometry(r, r * 0.8, 0.08, 16), M.top); cup.rotation.x = Math.PI / 2; cup.position.set(dx, dy, 0.795); g.add(cup);
      }
      place(g, t.at[0], t.at[1], 0);
      const c1 = chair(); place(c1, t.at[0], t.at[1] - 0.62, 0);
      const c2 = chair(); place(c2, t.at[0], t.at[1] + 0.62, 180);
      block(t.at[0], t.at[1], 0.42); block(t.at[0], t.at[1] - 0.62, 0.28); block(t.at[0], t.at[1] + 0.62, 0.28);
    }

    /* 園燈：細長的灰色燈桿，白天只有一點點暖光 */
    const lampGlow = new T.MeshStandardMaterial({ color: 0xe8dcc4, emissive: 0xffd9a0, emissiveIntensity: 0.5, roughness: 0.4 });
    for (const [x, y] of LAMPS) {
      const g = new T.Group();
      const pole = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, 3.2, 12), M.iron); pole.rotation.x = Math.PI / 2; pole.position.z = 1.6; g.add(pole);
      const base = new T.Mesh(new T.CylinderGeometry(0.1, 0.12, 0.25, 16), M.iron); base.rotation.x = Math.PI / 2; base.position.z = 0.125; g.add(base);
      const shade = new T.Mesh(new T.CylinderGeometry(0.08, 0.2, 0.14, 24, 1, true), M.iron); shade.rotation.x = Math.PI / 2; shade.position.z = 3.2; g.add(shade);
      const bulb = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.02, 20), lampGlow); bulb.rotation.x = Math.PI / 2; bulb.position.z = 3.13; g.add(bulb);
      place(g, x, y, 0); block(x, y, 0.15);
    }

    /* 草坡上的野餐墊（跟著坡度斜放） */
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
      const mat2 = new T.Mesh(new T.PlaneGeometry(1.8, 1.4, 8, 6), mat);
      // 每個頂點貼著地面
      const pa = mat2.geometry.attributes.position, a = k.face * Math.PI / 180;
      for (let i = 0; i < pa.count; i++) {
        const lx = pa.getX(i), ly = pa.getY(i), wx = k.at[0] + lx * Math.cos(a) - ly * Math.sin(a), wy = k.at[1] + lx * Math.sin(a) + ly * Math.cos(a);
        pa.setXYZ(i, wx, wy, (ground(wx, wy) ?? h) + 0.07);
      }
      mat2.geometry.computeVertexNormals(); ve.add(mat2);
      const basket = box(0.36, 0.24, 0.2, 0, 0, 0, M.wood2, ve); const [bx, by] = rot(0.62, 0.4, k.face);
      basket.position.set(k.at[0] + bx, k.at[1] + by, (ground(k.at[0] + bx, k.at[1] + by) ?? h) + 0.17); basket.rotation.z = a;
    }
  }

  /* ---------- 入園資訊牌（咖啡廳後門出來的右手邊） ✏️ 文字可以改 ---------- */
  function buildBoard() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 768;
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
    let count = 12480 + Math.floor(Math.random() * 300), lang = '';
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
        ? ['A 水景步道　1.2 km　往瀑布', 'B 冷卻森林　2.8 km　往白色巨樹', 'C 觀景台　　0.6 km　暫停開放']
        : ['A Waterside Walk   1.2 km  to the falls', 'B Cooling Forest   2.8 km  to the white trees', 'C Lookout            0.6 km  closed'];
      rows.forEach((r, i) => x.fillText(r, 72, 530 + i * 62));
      tex.needsUpdate = true; lang = P.lang;
    };
    draw();
    // 入園人數會慢慢往上跳；切換語言時重畫
    setInterval(() => { if (Math.random() < 0.6) { count += 1 + (Math.random() * 3 | 0); draw(); } else if (lang !== P.lang) draw(); }, 1800);

    const g = new T.Group();
    const metal = new T.MeshStandardMaterial({ color: 0x3b3f40, roughness: 0.7, metalness: 0.6 });
    for (const s of [-1, 1]) { const post = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 1.9), metal); post.position.set(s * 0.58, 0, 0.95); g.add(post); }
    const back = new T.Mesh(new T.BoxGeometry(1.24, 0.05, 0.95), metal); back.position.set(0, -0.01, 1.3); g.add(back);
    const face = new T.Mesh(new T.PlaneGeometry(1.16, 0.87), new T.MeshBasicMaterial({ map: tex, color: 0xb8c0c0 }));
    face.rotation.set(Math.PI / 2, Math.PI, 0);   // 正面朝 +y（整組轉過去後朝走道）
    face.position.set(0, 0.04, 1.3);
    g.add(face);
    // 牌子放在右手邊、面向走道（-x）
    g.position.set(2.05, 1.55, 0); g.rotation.z = Math.PI / 2;
    ve.add(g); board = g;
    VIS.push({ x: 2.05, y: 1.55, static: true });   // 玩家也不能穿過牌子
  }

  /* ---------- 人聲（遠遠的講話聲），下到礦坑就聽不到 ---------- */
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

  /* ---------- 每一格 ---------- */
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!VIS.length) return;
    for (const v of VIS) {
      if (v.static || !v.mixer) continue;
      let moving = 0;
      if (v.p.walk) {
        const [x, a, b] = v.p.walk, sp = v.p.speed || 1;
        if (v.pause > 0) v.pause -= dt;
        else {
          // 前面有主角就停下來讓路
          const ahead = (Ot[1] - v.y) * v.dir, side = Math.abs(Ot[0] - v.x);
          const blocked = ahead > 0 && ahead < 1.1 && side < 0.7;
          if (!blocked) {
            v.y += v.dir * sp * dt; moving = 1;
            if (v.y > b) { v.y = b; v.dir = -1; v.pause = 2 + Math.random() * 3; }
            if (v.y < a) { v.y = a; v.dir = 1; v.pause = 2 + Math.random() * 3; }
          }
        }
        v.x = x;
        // 走到底先看風景（還面向原本的方向），休息完才轉身
        v.h = lerpA(v.h, (v.pause > 0) === (v.dir > 0) ? 180 : 0, dt * 3);
      }
      v.w += ((moving ? 1 : 0) - v.w) * Math.min(1, dt * 5);
      v.walk.setEffectiveWeight(v.w); v.idle.setEffectiveWeight(1 - v.w);
      v.mixer.update(dt);
      if (v.p.sit) {   // 坐姿：大腿往前抬、小腿往下折（坐地上時腿往前伸），再把臀部放到椅面／地面
        const gnd = v.p.sit === 'ground', a = 1.5, kn = gnd ? 0.3 : 1.55;
        if (v.legs[0]) { v.legs[0].rotateX(-a); v.legs[1].rotateX(-a); v.legs[2].rotateX(kn); v.legs[3].rotateX(kn); }
        v.inner.position.z = v.innerZ0 - (v.hip0 - v.p.seatZ - (gnd ? 0.08 : 0.02));
        continue;
      }
      v.g.position.set(v.x, v.y, Kr(v.x, v.y));
      v.g.rotation.z = v.h * Math.PI / 180;
    }
    // 人聲：在上面的步道才聽得到
    const A = P.audio;
    if (A && P.ts) {
      if (!murmur) startMurmur(A);
      const up = Ot[1] < 25 ? 1 : Math.max(0, 1 - (Ot[1] - 25) / 6);
      murmur.out.gain.setTargetAtTime(0.05 * up, A.currentTime, 0.5);
      for (const vo of murmur.voices) if (Math.random() < dt * 1.4) vo.g.gain.setTargetAtTime(Math.random() < 0.45 ? Math.random() * 0.9 : 0, A.currentTime, 0.12);
    }
  }
  requestAnimationFrame(frame);

  load().catch((e) => console.warn('[park] 遊客載入失敗（需要網路）', e));
  window.__dbg && (window.__dbg.vis = VIS, window.__dbg.park = () => ({ T, board }));
})();
