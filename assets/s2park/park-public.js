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
    { walk: [-1.45, 2.4, 22.4], speed: 1.0, phase: 0.05, top: 0x6f7a80, bottom: 0x2b2e33, hair: 0x2a221d, beard: false },
    { walk: [-0.95, 2.4, 22.4], speed: 1.0, phase: 0.09, top: 0xb9b4a8, bottom: 0x4a4f57, hair: 0x15130f, s: 0.96 },   // 和前一位並肩散步
    { walk: [0.75, 2.8, 21.8], speed: 1.1, phase: 0.55, top: 0x3e4448, bottom: 0x6b6257, hair: 0x3b2f25 },
    { walk: [-0.35, 3.2, 22.8], speed: 0.9, phase: 0.78, top: 0x8a6f5a, bottom: 0x1f2328, hair: 0x6e6a64, beard: false, s: 0.95 },
    { walk: [0.2, 2.2, 20.8], speed: 1.2, phase: 0.32, top: 0x5d6b5a, bottom: 0x2b2e33, hair: 0x1c1915 },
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

  /* ---------- 玩家不能穿過遊客（只擋玩家，麻糬照走） ---------- */
  P.wrapWalk((orig) => function (x, y, e = 0.24, n = 1) {
    if (!orig(x, y, e, n)) return false;
    if (n) for (const v of VIS) {
      const d = Math.hypot(x - v.x, y - v.y), now = Math.hypot(Ot[0] - v.x, Ot[1] - v.y);
      if (d < RAD + e * 0.6 && d < now - 1e-4) return false;   // 只擋「越走越近」，被擠到時還是能走開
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
        [v.x, v.y] = p.at;
      }
      g.position.set(v.x, v.y, Kr(v.x, v.y));
      g.rotation.z = v.h * Math.PI / 180;
      ve.add(g); VIS.push(v);
    });
    buildBoard();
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
