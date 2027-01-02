/* =====================================================================
   咖啡廳「加大空間」（組員要求：要像一開始給的參考圖一樣寬敞，可以有兩層樓，人物可以自由走動）
   右邊牆打開一個大開口 → 玻璃圓頂大廳（圓頂約 11 m 高）、二樓環形陽台（4.2 m，剛好跟原本天花板同高）、弧形樓梯、
   中間一棵大樹、垂下來的藤蔓、玻璃牆上的貓跳台、環形燈；桌椅和客人是從原檔複製過來的（保留組員的建模）。
   ---------------------------------------------------------------------
   組員 2 的咖啡廳檔 scene1-digient-cat-cafe.html 是壓縮過的打包檔，不要直接改。
   `node tools/patch-cafe.js` 只在它裡面插幾小段掛鉤（window.__cafe、__cafeB 走路範圍、__cafeF 每格呼叫），
   和一行 <script type="module" src="cafe-public.js">，之後改這個檔案就好。

   座標：公尺，z 朝上。原本的店 x -7.5 ~ 7.5、y -14（街道入口）~ 0（後門，通往生態公園）。
   新大廳：圓心 HALL.c、半徑 HALL.r，在 x = 7.5 這面牆開口（y HALL.ya ~ HALL.yb）接到原本的店。
   角度（度）：從圓心量，0 = +x（東），90 = +y（往後門那側），180 = 開口方向。
   劇情（坐下、摸麻糬、逗貓棒、後門）都還在原本的店裡，位置沒動。
   ===================================================================== */
(async function cafePublic() {
const P = window.__cafe;
if (!P) return console.warn('[cafe] 找不到 window.__cafe，先跑 node tools/patch-cafe.js');
const T = await import('three');   // 和原檔同一版（r188），import map 由 patch-cafe.js 加

/* =====================================================================
   設定：想改大小、加桌子、移位置，改這一段就好
   ===================================================================== */
const HALL = {
  c: [15.55, -7.375],   // 圓心
  r: 8.5,               // 玻璃牆半徑
  wallH: 6.2,           // 玻璃直牆高度，上面接圓頂
  domeH: 4.8,           // 圓頂再往上多高（頂點 = wallH + domeH）
  xw: 7.5,              // 原本右牆的位置
  ya: -10.1, yb: -4.65, // 開口範圍（y）
  f2: 4.2,              // 二樓高度
  ri: 5.9,              // 二樓陽台內緣半徑（中間挖空看得到一樓和大樹）
};
// 弧形樓梯：沿著陽台內側，從角度 a0（一樓）爬到 a1（二樓），a1 ~ land 是平台，從這裡走上陽台
const STAIR = { r0: 4.5, r1: 5.8, a0: -150, a1: -75, land: -60, steps: 24 };

// 從原檔複製的桌椅組：center 是原本桌子的位置，半徑 rad 內的東西都會一起複製（npc: true 連坐著的客人一起）
// axis：兩張椅子連線的方向（度），靠玻璃擺的時候用來讓椅子順著弧線排，中間才留得出走道
const SETS = {
  couple: { center: [5.3, -6.3], rad: 1.2, npc: true, axis: 110 },   // 兩個客人
  single: { center: [-1.5, -5.9], rad: 1.15, npc: true, axis: 0 },   // 一個客人
  twoA: { center: [4.6, -10.4], rad: 1.15, axis: 65 },
  twoB: { center: [-1.7, -10.3], rad: 1.15, axis: 125 },
  window: { center: [4.9, -2.5], rad: 1.15, axis: 150 },
};
// 放在新大廳哪裡：r / a 是從大廳圓心量的距離和角度，floor 1 或 2；
// along: true = 椅子順著弧線排（靠玻璃那圈用，走道才不會被擋住），yaw 再多轉幾度
const PLACE = [
  // 一樓：陽台底下靠玻璃
  { set: 'twoA', r: 7.65, a: -125, floor: 1, along: true },
  { set: 'couple', r: 7.65, a: -40, floor: 1, along: true },
  { set: 'twoB', r: 7.65, a: 12, floor: 1, along: true },
  { set: 'single', r: 7.65, a: 62, floor: 1, along: true, yaw: 180 },
  { set: 'window', r: 7.65, a: 118, floor: 1, along: true },
  // 一樓：大樹旁邊
  { set: 'twoA', r: 3.5, a: 25, floor: 1, yaw: 70 },
  { set: 'couple', r: 3.5, a: 100, floor: 1, yaw: 190 },
  { set: 'twoB', r: 3.5, a: -25, floor: 1, yaw: -20 },
  // 二樓陽台（靠玻璃，內側留一條 1 m 的走道可以繞一圈）
  { set: 'single', r: 7.75, a: -118, floor: 2, along: true },
  { set: 'couple', r: 7.75, a: -25, floor: 2, along: true },
  { set: 'twoB', r: 7.75, a: 25, floor: 2, along: true, yaw: 180 },
  { set: 'window', r: 7.75, a: 75, floor: 2, along: true },
  { set: 'twoA', r: 7.75, a: 125, floor: 2, along: true },
  { set: 'single', r: 7.75, a: 158, floor: 2, along: true, yaw: 180 },
];
const EYE = 1.58;   // 原檔的眼睛高度

/* ===================================================================== */
const { Se, Ce, At } = P;
const D2R = Math.PI / 180;
const [CX, CY] = HALL.c;
const pol = (r, a) => [CX + r * Math.cos(a * D2R), CY + r * Math.sin(a * D2R)];
const polar = (x, y) => { const dx = x - CX, dy = y - CY; return [Math.hypot(dx, dy), Math.atan2(dy, dx) / D2R]; };
const ARC = Math.acos((HALL.xw - CX) / HALL.r) / D2R;   // 玻璃牆只在 x ≥ 7.5 的那段（約 ±161°）
const domeZ = (r) => HALL.wallH + HALL.domeH * Math.sqrt(Math.max(0, 1 - (r / HALL.r) ** 2));
const stairH = (a) => HALL.f2 * Math.min(1, Math.max(0, (a - STAIR.a0) / (STAIR.a1 - STAIR.a0)));

while (!P.ready) await new Promise((r) => setTimeout(r, 100));

/* =====================================================================
   1. 在原檔的幾何上開口：右牆（含上下圓角）在開口範圍裁掉，牆上的貓跳台和畫框拿掉
   ===================================================================== */
const geoMesh = (k) => Se.children.find((m) => m.isMesh && m.material && m.material.uniforms && m.material.uniforms.lo
  && m.geometry.attributes.position && m.geometry.attributes.position.count === P.data.geo[k].n && m.geometry.attributes.nm);
const meshes = {};
for (const k of ['deck', 'out', 'shell', 'furn', 'leaf', 'npc', 'me', 'glow']) meshes[k] = geoMesh(k);

function decoder(mesh) {
  const u = mesh.material.uniforms, lo = u.lo.value, sz = u.sz.value;
  const pa = mesh.geometry.attributes.position.array;
  return {
    x: (v) => lo.x + pa[v * 4] / 65535 * sz.x,
    y: (v) => lo.y + pa[v * 4 + 1] / 65535 * sz.y,
    z: (v) => lo.z + pa[v * 4 + 2] / 65535 * sz.z,
    rawY: (y) => (y - lo.y) / sz.y * 65535,
  };
}
// 換掉整個幾何（用原檔自己的類別，避免兩份 three.js 混用）
function rebuild(mesh, pos, nm, uv, idx) {
  const g0 = mesh.geometry, A = g0.attributes.position.constructor;
  const g = new g0.constructor();
  g.setAttribute('position', new A(pos, 4, true));
  g.setAttribute('nm', new A(nm, 4, false));
  g.setAttribute('uv', new A(uv, 2, true));
  g.setIndex(new A(idx, 1));
  mesh.geometry = g; g0.dispose();
}
// 把 test(三角形) 為真的三角形，在 ya < y < yb 的部分裁掉（多出來的頂點用內插，貼圖座標也內插，所以看起來跟原本一樣）
function clipSlab(mesh, test, ya, yb) {
  const g = mesh.geometry, d = decoder(mesh);
  const P0 = g.attributes.position.array, N0 = g.attributes.nm.array, U0 = g.attributes.uv.array, I0 = g.index.array;
  const pos = Array.from(P0), nm = Array.from(N0), uv = Array.from(U0), idx = [];
  const A = d.rawY(ya), B = d.rawY(yb);
  const vert = (v) => ({ p: [P0[v * 4], P0[v * 4 + 1], P0[v * 4 + 2], P0[v * 4 + 3]], n: [N0[v * 4], N0[v * 4 + 1], N0[v * 4 + 2], N0[v * 4 + 3]], u: [U0[v * 2], U0[v * 2 + 1]], i: v });
  const lerp = (a, b, t) => ({ p: a.p.map((x, j) => Math.round(x + (b.p[j] - x) * t)), n: a.n.slice(), u: a.u.map((x, j) => Math.round(x + (b.u[j] - x) * t)), i: -1 });
  const clip = (poly, keepBelow, Y) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ina = keepBelow ? a.p[1] <= Y : a.p[1] >= Y, inb = keepBelow ? b.p[1] <= Y : b.p[1] >= Y;
      if (ina) out.push(a);
      if (ina !== inb) out.push(lerp(a, b, (Y - a.p[1]) / (b.p[1] - a.p[1])));
    }
    return out;
  };
  const emit = (poly) => {
    if (poly.length < 3) return;
    const ids = poly.map((v) => { if (v.i >= 0) return v.i; const k = pos.length / 4; pos.push(...v.p); nm.push(...v.n); uv.push(...v.u); return k; });
    for (let i = 1; i < ids.length - 1; i++) idx.push(ids[0], ids[i], ids[i + 1]);
  };
  let cut = 0;
  for (let t = 0; t < I0.length; t += 3) {
    const vs = [I0[t], I0[t + 1], I0[t + 2]];
    const ys = vs.map(d.y);
    if (!test(vs, d) || Math.max(...ys) <= ya || Math.min(...ys) >= yb) { idx.push(...vs); continue; }
    cut++;
    const poly = vs.map(vert);
    emit(clip(poly, true, A)); emit(clip(poly, false, B));
  }
  rebuild(mesh, new Uint16Array(pos), new Int8Array(nm), new Uint16Array(uv), new Uint32Array(idx));
  return cut;
}
// 以「相連的零件」為單位刪除：零件的中心在 test 裡就整個拿掉
function components(mesh) {
  const I = mesh.geometry.index.array, n = mesh.geometry.attributes.position.count, d = decoder(mesh);
  const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
  const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < I.length; t += 3) { const a = f(I[t]), b = f(I[t + 1]), c = f(I[t + 2]); par[b] = a; par[c] = a; }
  const box = new Map(), triComp = new Int32Array(I.length / 3);
  for (let t = 0; t < I.length; t += 3) {
    const r = f(I[t]); triComp[t / 3] = r;
    let B = box.get(r); if (!B) box.set(r, B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    for (let j = 0; j < 3; j++) { const v = I[t + j], x = d.x(v), y = d.y(v), z = d.z(v);
      B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.min(B[2], z); B[3] = Math.max(B[3], x); B[4] = Math.max(B[4], y); B[5] = Math.max(B[5], z); }
  }
  return { triComp, box };
}
function removeComps(mesh, test) {
  const { triComp, box } = components(mesh), I = mesh.geometry.index.array, keep = [];
  let gone = 0;
  for (let t = 0; t < I.length; t += 3) { if (test(box.get(triComp[t / 3]))) { gone++; continue; } keep.push(I[t], I[t + 1], I[t + 2]); }
  mesh.geometry.setIndex(new mesh.geometry.index.constructor(new Uint32Array(keep), 1));
  return gone;
}
const inOpening = (B, m = 0) => (B[1] + B[4]) / 2 > HALL.ya - m && (B[1] + B[4]) / 2 < HALL.yb + m;
// 先把要複製的桌椅組抓出來（要在刪東西之前）
const setGeo = {};
{
  const comp = { furn: components(meshes.furn), glow: components(meshes.glow), npc: components(meshes.npc) };
  for (const [name, S] of Object.entries(SETS)) {
    const pick = (k, zMax) => {
      const { triComp, box } = comp[k], I = meshes[k].geometry.index.array, tris = [];
      for (let t = 0; t < I.length; t += 3) {
        const B = box.get(triComp[t / 3]);
        if (Math.hypot((B[0] + B[3]) / 2 - S.center[0], (B[1] + B[4]) / 2 - S.center[1]) < S.rad && B[5] < zMax
          && B[3] - B[0] < 2.6 && B[4] - B[1] < 2.6) tris.push(t);
      }
      return tris;
    };
    setGeo[name] = { furn: pick('furn', 2.9), glow: pick('glow', 0.12), npc: S.npc ? pick('npc', 2.2) : [] };
  }
}
const cutWall = clipSlab(meshes.shell, (vs, d) => vs.every((v) => d.x(v) > 7.0), HALL.ya, HALL.yb);
const goneFurn = removeComps(meshes.furn, (B) => (B[0] + B[3]) / 2 > 6.85 && inOpening(B, 0.05));
const goneGlow = removeComps(meshes.glow, (B) => (B[0] + B[3]) / 2 > 7.3 && inOpening(B, 0.05) && B[4] - B[1] < 2);
console.log('[cafe] 開口：牆裁了', cutWall, '個三角形；拿掉家具', goneFurn, '、燈', goneGlow);

/* =====================================================================
   2. 複製原檔的桌椅組（同一種材質和烘焙貼圖，只是在 shader 裡多乘上位置矩陣）
   ===================================================================== */
const cloneMat = new Map();
function movableMaterial(src) {
  if (cloneMat.has(src)) return cloneMat.get(src);
  const m0 = src.material;
  const vs = m0.vertexShader.replace('#define NPC\n', '')
    .replace('vec3 w=lo+position*sz;', 'vec3 w=(modelMatrix*vec4(lo+position*sz,1.)).xyz;')
    .replace('vn=nm.xyz/127.;', 'vn=mat3(modelMatrix)*(nm.xyz/127.);');
  const m = new m0.constructor({ side: m0.side, uniforms: m0.uniforms, vertexShader: vs, fragmentShader: m0.fragmentShader });
  cloneMat.set(src, m);
  return m;
}
function subsetGeometry(src, tris) {
  const g0 = src.geometry, I = g0.index.array, A = g0.attributes.position.constructor;
  const P0 = g0.attributes.position.array, N0 = g0.attributes.nm.array, U0 = g0.attributes.uv.array;
  const map = new Map(), pos = [], nm = [], uv = [], idx = [];
  for (const t of tris) for (let j = 0; j < 3; j++) {
    const v = I[t + j]; let k = map.get(v);
    if (k === undefined) { k = map.size; map.set(v, k); pos.push(P0[v * 4], P0[v * 4 + 1], P0[v * 4 + 2], P0[v * 4 + 3]); nm.push(N0[v * 4], N0[v * 4 + 1], N0[v * 4 + 2], N0[v * 4 + 3]); uv.push(U0[v * 2], U0[v * 2 + 1]); }
    idx.push(k);
  }
  const g = new g0.constructor();
  g.setAttribute('position', new A(new Uint16Array(pos), 4, true));
  g.setAttribute('nm', new A(new Int8Array(nm), 4, false));
  g.setAttribute('uv', new A(new Uint16Array(uv), 2, true));
  g.setIndex(new A(new Uint32Array(idx), 1));
  return g;
}
const ours = new T.Group(); ours.name = 'cafe-public'; Se.add(ours);
const noMirror = (o) => o.traverse((m) => {   // 原檔每格會再畫一次地板倒影；新大廳的東西不進倒影（省效能）
  if (!m.isMesh && !m.isInstancedMesh) return;
  m.onBeforeRender = (r, s, cam, geo) => { geo.drawRange.count = cam === Ce ? Infinity : 0; };
});
const setCache = {};
for (const [name, G] of Object.entries(setGeo)) {
  setCache[name] = ['furn', 'glow', 'npc'].filter((k) => G[k].length).map((k) => ({ geo: subsetGeometry(meshes[k], G[k]), mat: movableMaterial(meshes[k]) }));
}
const OBST = [];   // 碰撞：{x, y, r, floor}
for (const p of PLACE) {
  const S = SETS[p.set], [x, y] = pol(p.r, p.a), z = p.floor === 2 ? HALL.f2 : 0;
  const yaw = (p.along ? p.a + 90 - S.axis : 0) + (p.yaw || 0);
  const grp = new T.Group(); grp.position.set(x, y, z); grp.rotation.z = yaw * D2R;
  for (const part of setCache[p.set]) {
    const m = new meshes.furn.constructor(part.geo, part.mat);
    m.position.set(-S.center[0], -S.center[1], 0); m.frustumCulled = false;
    grp.add(m);
  }
  ours.add(grp);
  if (p.along) {   // 沿著弧線的一長條：桌子＋兩邊椅子
    const tx = -Math.sin(p.a * D2R), ty = Math.cos(p.a * D2R);
    for (const k of [-0.62, 0, 0.62]) OBST.push({ x: x + tx * k, y: y + ty * k, r: 0.45, floor: p.floor });
  } else OBST.push({ x, y, r: 1.0, floor: p.floor });
}

/* =====================================================================
   3. 新大廳：地板、玻璃牆、圓頂、二樓陽台、樓梯、大樹、藤蔓、貓跳台、燈
   ===================================================================== */
const hemi = new T.HemisphereLight(0xeee6da, 0x8a7a68, 1.9); hemi.position.set(0, 0, 1); ours.add(hemi);
const sun = new T.DirectionalLight(0xffdfb8, 2.0); sun.position.set(-0.711, 0.452, 0.538).multiplyScalar(30); ours.add(sun);
const warm1 = new T.PointLight(0xffc58a, 14, 12, 1.6); warm1.position.set(CX, CY, 3.2); ours.add(warm1);
try {
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const pm = new T.PMREMGenerator(P.renderer);
  ours.userData.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
} catch (e) { console.warn('[cafe] 環境反射沒做成', e); }
const ENV = ours.userData.env || null;

const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
};
// 地板：大片淺色石材（跟原檔的淺色地板同一個色調），一格 1.2 m
const floorTex = canvasTex(1024, 1024, (g, w) => {
  g.fillStyle = '#d2c9bb'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 2600; i++) { const x = Math.random() * w, y = Math.random() * w, r = Math.random() * 40 + 6; g.fillStyle = `rgba(${150 + Math.random() * 60},${145 + Math.random() * 55},${135 + Math.random() * 50},0.05)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(120,112,100,0.18)'; g.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * w; g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (Math.random() - 0.3) * 90; y += (Math.random() - 0.5) * 90; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = 'rgba(95,88,78,0.55)'; g.lineWidth = 3;
  for (const p of [0, w / 2]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, w); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
});
floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(1 / 2.4, 1 / 2.4);
const M = {
  floor: new T.MeshStandardMaterial({ map: floorTex, roughness: 0.32, metalness: 0, envMap: ENV, envMapIntensity: 0.5 }),
  ivory: new T.MeshStandardMaterial({ color: 0xd8d0c2, roughness: 0.88, envMap: ENV, envMapIntensity: 0.2 }),
  ivoryB: new T.MeshStandardMaterial({ color: 0xd8d0c2, roughness: 0.88, side: T.BackSide }),
  ivory2: new T.MeshStandardMaterial({ color: 0xd8d0c2, roughness: 0.88, side: T.DoubleSide }),
  walnut: new T.MeshStandardMaterial({ color: 0x5a3c26, roughness: 0.55, envMap: ENV, envMapIntensity: 0.4 }),
  steel: new T.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.32, metalness: 0.25, envMap: ENV, envMapIntensity: 0.7 }),
  glass: new T.MeshStandardMaterial({ color: 0xe6f0f2, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: T.DoubleSide, envMap: ENV, envMapIntensity: 1.2 }),
  rail: new T.MeshStandardMaterial({ color: 0xdfeaec, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide, envMap: ENV, envMapIntensity: 1 }),
  warm: new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.7, 0.9) }),
  cyan: new T.MeshBasicMaterial({ color: new T.Color(0.25, 1.4, 1.6) }),
  bark: new T.MeshStandardMaterial({ color: 0x6b5442, roughness: 0.95 }),
  soil: new T.MeshStandardMaterial({ color: 0x3a2e25, roughness: 1 }),
  ochre: new T.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.9 }),
  stepTop: new T.MeshStandardMaterial({ color: 0xe2ddd4, roughness: 0.45, envMap: ENV, envMapIntensity: 0.4 }),
};
const add = (geo, mat, parent = ours) => { const m = new T.Mesh(geo, mat); parent.add(m); return m; };
// 自己組三角形（z 朝上的世界座標）
function customGeo(quads, uvScale = 1) {
  const pos = [], uv = [];
  for (const q of quads) {   // q: 4 個點 [x,y,z]，依序圍一圈
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); uv.push(q[k][0] * uvScale, q[k][1] * uvScale + q[k][2] * uvScale); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
// 一圈弧形的牆（半徑 r，角度 a0~a1，高度 z0~z1）
function ringWall(r, a0, a1, z0, z1, seg = 64) {
  const q = [];
  for (let i = 0; i < seg; i++) {
    const [x0, y0] = pol(r, a0 + (a1 - a0) * i / seg), [x1, y1] = pol(r, a0 + (a1 - a0) * (i + 1) / seg);
    q.push([[x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]]);
  }
  return customGeo(q);
}
// 扇形環（地板、陽台、台階）：半徑 r0~r1，角度 a0~a1，高度 z，朝上
function ringFlat(r0, r1, a0, a1, z, seg = 64, down = false) {
  const q = [];
  for (let i = 0; i < seg; i++) {
    const A0 = a0 + (a1 - a0) * i / seg, A1 = a0 + (a1 - a0) * (i + 1) / seg;
    const p = [pol(r0, A0), pol(r1, A0), pol(r1, A1), pol(r0, A1)].map(([x, y]) => [x, y, z]);
    q.push(down ? p.reverse() : p);
  }
  return customGeo(q);
}
// 沿著一條線的細管
const tube = (pts, rad, mat, seg = 64) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg, rad, 6, false), mat);
const arcPts = (r, a0, a1, z, n = 48) => Array.from({ length: n + 1 }, (_, i) => [...pol(r, a0 + (a1 - a0) * i / n), typeof z === 'function' ? z(a0 + (a1 - a0) * i / n) : z]);

// --- 圓頂外面的天空：原檔的背景全景圖往上看是灰色的東西，圓頂上方另外蓋一層柔和的午後天空，地平線附近淡出，
//     所以從玻璃牆平視還是看得到原本全景圖裡的公園和城市
{
  const sky = canvasTex(64, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);   // 上 = 天頂，下 = 地平線
    gr.addColorStop(0, 'rgba(150,178,206,1)'); gr.addColorStop(0.45, 'rgba(196,211,224,1)'); gr.addColorStop(0.8, 'rgba(232,224,212,0.85)'); gr.addColorStop(1, 'rgba(236,226,212,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const geo = new T.SphereGeometry(48, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.44);   // 只有上面那塊（地平線上 ~10° 以上）
  geo.rotateX(Math.PI / 2);
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: sky, transparent: true, depthWrite: false, side: T.BackSide, fog: false }));
  m.position.set(CX, CY, 0); m.renderOrder = -4; ours.add(m);
  // 幾朵淡淡的雲
  const cloud = canvasTex(512, 256, (g, w, h) => {
    for (let i = 0; i < 60; i++) { const x = 60 + Math.random() * (w - 120), y = 70 + Math.random() * (h - 140), r = 20 + Math.random() * 50; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,250,244,0.22)'); gr.addColorStop(1, 'rgba(255,250,244,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  });
  for (let k = 0; k < 7; k++) {
    const c = new T.Mesh(new T.PlaneGeometry(26, 13), new T.MeshBasicMaterial({ map: cloud, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }));
    const a = k * 51 * D2R, r = 14 + (k % 3) * 7; c.position.set(CX + r * Math.cos(a), CY + r * Math.sin(a), 34 + (k % 2) * 5); c.rotation.z = a; c.renderOrder = -3; ours.add(c);
  }
}
// --- 地板（x ≥ 7.5 的圓）
{
  const s = new T.Shape(); const pts = arcPts(HALL.r, -ARC, ARC, 0, 96);
  s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]); s.closePath();
  add(new T.ShapeGeometry(s, 1), M.floor).position.z = 0.002;
  // 地板上跟原檔一樣的細細青色光線（一圈）
  const glowRing = add(ringFlat(HALL.r - 0.62, HALL.r - 0.58, -ARC + 2, ARC - 2, 0.004, 96), M.cyan);
  glowRing.userData.glow = 1;
}
// --- 玻璃牆：底下一圈象牙色矮牆＋胡桃木扶手（跟原本玻璃窗那邊一樣），上面玻璃，直的窗框
add(ringWall(HALL.r - 0.02, -ARC, ARC, 0, 0.35, 96), M.ivory2);
add(ringFlat(HALL.r - 0.12, HALL.r + 0.02, -ARC, ARC, 0.38, 96), M.walnut);
add(ringWall(HALL.r - 0.12, -ARC, ARC, 0.34, 0.38, 96), M.walnut);
add(ringWall(HALL.r, -ARC, ARC, 0.35, HALL.wallH, 96), M.glass);
{
  const n = Math.round(ARC * 2 / 7.5), geo = new T.BoxGeometry(0.06, 0.1, HALL.wallH - 0.35);
  const im = new T.InstancedMesh(geo, M.steel, n + 1), o = new T.Object3D();
  for (let i = 0; i <= n; i++) { const a = -ARC + ARC * 2 * i / n, [x, y] = pol(HALL.r - 0.03, a); o.position.set(x, y, 0.35 + (HALL.wallH - 0.35) / 2); o.rotation.set(0, 0, a * D2R); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
  ours.add(im);
  for (const z of [2.2, HALL.f2 + 1.1, HALL.wallH]) tube(arcPts(HALL.r - 0.04, -ARC, ARC, z, 96), 0.035, M.steel, 192);
}
// --- 圓頂（玻璃＋白色肋骨，頂上一圈暖光）
{
  const segA = 96, segP = 24, PH = 80, pos = [], idx = [];
  for (let j = 0; j <= segP; j++) for (let i = 0; i <= segA; i++) {
    const ph = PH * j / segP * D2R, a = 360 * i / segA, r = HALL.r * Math.cos(ph);
    const [x, y] = pol(r, a); pos.push(x, y, HALL.wallH + HALL.domeH * Math.sin(ph));
  }
  for (let j = 0; j < segP; j++) for (let i = 0; i < segA; i++) { const a = j * (segA + 1) + i, b = a + segA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  add(g, M.glass);
  const rib = (a) => Array.from({ length: 21 }, (_, k) => { const ph = PH * k / 20 * D2R, r = HALL.r * Math.cos(ph) - 0.05; return [...pol(r, a), HALL.wallH + HALL.domeH * Math.sin(ph) - 0.04]; });
  for (let a = -180; a < 180; a += 15) tube(rib(a), 0.045, M.steel, 40);
  for (const ph of [28, 55]) { const r = HALL.r * Math.cos(ph * D2R) - 0.05; tube(arcPts(r, 0, 360, HALL.wallH + HALL.domeH * Math.sin(ph * D2R) - 0.04, 96), 0.04, M.steel, 192); }
  const rTop = HALL.r * Math.cos(PH * D2R);
  add(new T.TorusGeometry(rTop, 0.09, 8, 64), M.steel).position.set(CX, CY, domeZ(rTop));
  add(new T.TorusGeometry(rTop - 0.12, 0.03, 6, 64), M.warm).position.set(CX, CY, domeZ(rTop) - 0.06);
  const cap = new T.Mesh(new T.CircleGeometry(rTop, 48), M.glass); cap.position.set(CX, CY, domeZ(rTop) + 0.02); ours.add(cap);
  // 中間懸著兩圈環形燈（參考圖那種）
  for (const [rr, z] of [[3.3, 9.0], [2.3, 9.8]]) {
    add(new T.TorusGeometry(rr, 0.07, 8, 96), M.steel).position.set(CX, CY, z);
    add(new T.TorusGeometry(rr, 0.03, 6, 96), M.warm).position.set(CX, CY, z - 0.07);
    for (let k = 0; k < 3; k++) { const [x, y] = pol(rr, k * 120 + 30); tube([[x, y, z], [x, y, domeZ(rr) - 0.05]], 0.006, M.steel, 2); }
  }
}
// --- 開口上面那面牆（x = 7.5，從 4.2 m 到圓頂）、開口的門框和橫樑、店名招牌
{
  const s = new T.Shape(); s.moveTo(HALL.ya, HALL.f2 - 0.05);
  s.lineTo(HALL.yb, HALL.f2 - 0.05);
  for (let i = 0; i <= 24; i++) { const y = HALL.yb + (HALL.ya - HALL.yb) * i / 24; s.lineTo(y, domeZ(Math.hypot(HALL.xw - CX, y - CY)) + 0.1); }
  s.closePath();
  const g = new T.ShapeGeometry(s, 4); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i); p.setXYZ(i, HALL.xw + 0.005, u, v); }
  g.computeVertexNormals();
  add(g, M.ivory2);
  const box = (x0, x1, y0, y1, z0, z1, mat = M.ivory) => { const m = add(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m; };
  box(7.12, 7.62, HALL.ya, HALL.yb, 3.9, 4.27);               // 橫樑
  box(7.12, 7.62, HALL.ya - 0.16, HALL.ya, 0, 4.27);          // 門框
  box(7.12, 7.62, HALL.yb, HALL.yb + 0.12, 0, 4.27);
  box(7.6, 7.66, HALL.ya, HALL.yb, 3.93, 3.96, M.warm);       // 橫樑下的暖光條
  const sign = canvasTex(1400, 420, (g2, w, h) => {
    g2.clearRect(0, 0, w, h); g2.fillStyle = '#fff'; g2.textAlign = 'center';
    g2.lineWidth = 9; g2.strokeStyle = '#fff';   // 雲朵貓
    g2.beginPath(); g2.arc(700, 118, 62, Math.PI * 0.95, Math.PI * 2.05); g2.stroke();
    g2.beginPath(); g2.moveTo(646, 96); g2.lineTo(652, 40); g2.lineTo(690, 62); g2.moveTo(754, 96); g2.lineTo(748, 40); g2.lineTo(710, 62); g2.stroke();
    g2.beginPath(); g2.arc(678, 120, 6, 0, 7); g2.arc(722, 120, 6, 0, 7); g2.fill();
    g2.font = '600 124px "Segoe UI","PingFang TC","Noto Sans TC",sans-serif'; g2.fillText('Purr-fect Cloud', 700, 300);
    g2.font = '400 54px "Segoe UI","PingFang TC","Noto Sans TC",sans-serif'; g2.fillText('Cat Café  |  Digient Companion', 700, 382);
  });
  sign.wrapS = T.RepeatWrapping; sign.repeat.x = -1;   // 從大廳看是正的
  const sm = new T.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false, color: new T.Color(1.9, 1.75, 1.6) });
  const sg = add(new T.PlaneGeometry(4.2, 1.26), sm);
  sg.position.set(HALL.xw + 0.03, (HALL.ya + HALL.yb) / 2, HALL.f2 + 1.55); sg.rotation.set(Math.PI / 2, Math.PI / 2, 0);
}
// --- 二樓陽台：樓板（上面石材、下面象牙色）、內緣暖光、玻璃欄杆、細柱子
{
  const s = new T.Shape(); const pts = arcPts(HALL.r - 0.02, -ARC, ARC, 0, 96);
  s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) s.lineTo(p[0], p[1]); s.closePath();
  const hole = new T.Path(); const hp = arcPts(HALL.ri, 180, -180, 0, 96); hole.moveTo(hp[0][0], hp[0][1]); for (const p of hp.slice(1)) hole.lineTo(p[0], p[1]); s.holes.push(hole);
  const top = add(new T.ShapeGeometry(s, 1), M.floor); top.position.z = HALL.f2;
  const bot = add(new T.ShapeGeometry(s, 1), M.ivoryB); bot.position.z = HALL.f2 - 0.26;
  add(ringWall(HALL.ri, -180, 180, HALL.f2 - 0.26, HALL.f2, 128), M.ivory2);
  add(ringWall(HALL.ri - 0.01, -180, 180, HALL.f2 - 0.3, HALL.f2 - 0.26, 128), M.warm);
  // 欄杆：樓梯平台那段（STAIR.a1 ~ STAIR.land）留開口
  const gap0 = STAIR.a1 + 0.5, gap1 = STAIR.land;
  add(ringWall(HALL.ri + 0.02, gap1, gap0 + 360, HALL.f2 + 0.05, HALL.f2 + 1.05, 128), M.rail);
  tube(arcPts(HALL.ri + 0.02, gap1, gap0 + 360, HALL.f2 + 1.07, 128), 0.025, M.steel, 256);
  tube(arcPts(HALL.ri + 0.02, gap1, gap0 + 360, HALL.f2 + 0.05, 128), 0.018, M.steel, 256);
  for (let a = gap1; a <= gap0 + 360; a += 9) { const [x, y] = pol(HALL.ri + 0.02, a); tube([[x, y, HALL.f2], [x, y, HALL.f2 + 1.07]], 0.012, M.steel, 2); }
  for (const a of [-140, -100, -20, 20, 60, 100, 140]) {
    const [x, y] = pol(HALL.ri + 0.12, a);
    const c = add(new T.CylinderGeometry(0.09, 0.09, HALL.f2 - 0.26, 16), M.steel); c.rotation.x = Math.PI / 2; c.position.set(x, y, (HALL.f2 - 0.26) / 2);
    OBST.push({ x, y, r: 0.12, floor: 1 });
  }
}
// --- 弧形樓梯（24 階）：踏面、踢面、兩側側板、底面，外加兩側玻璃扶手
{
  const { r0, r1, a0, a1, steps } = STAIR, da = (a1 - a0) / steps, rise = HALL.f2 / steps;
  const tops = [], risers = [], under = [];
  for (let k = 0; k < steps; k++) {
    const A0 = a0 + da * k, A1 = A0 + da, z = rise * (k + 1);
    tops.push(ringFlat(r0, r1, A0, A1, z, 3));
    const [p0, p1] = [pol(r0, A0), pol(r1, A0)];
    risers.push([[p0[0], p0[1], z - rise], [p1[0], p1[1], z - rise], [p1[0], p1[1], z], [p0[0], p0[1], z]]);
  }
  for (const g of tops) add(g, M.stepTop);
  add(customGeo(risers), M.ivory2);
  // 側板和底面（跟著斜率走）
  const seg = 48;
  for (let i = 0; i < seg; i++) {
    const A0 = a0 + (a1 - a0) * i / seg, A1 = a0 + (a1 - a0) * (i + 1) / seg;
    const h0 = stairH(A0), h1 = stairH(A1);
    const lo0 = Math.max(0, h0 - 0.32), lo1 = Math.max(0, h1 - 0.32);
    for (const r of [r0, r1]) { const [x0, y0] = pol(r, A0), [x1, y1] = pol(r, A1); under.push([[x0, y0, lo0], [x1, y1, lo1], [x1, y1, h1 + 0.06], [x0, y0, h0 + 0.06]]); }
    const [a, b, c, d] = [pol(r0, A0), pol(r1, A0), pol(r1, A1), pol(r0, A1)];
    under.push([[a[0], a[1], lo0], [d[0], d[1], lo1], [c[0], c[1], lo1], [b[0], b[1], lo0]]);
  }
  add(customGeo(under), M.ivory2);
  // 平台
  add(ringFlat(r0, HALL.ri, a1, STAIR.land, HALL.f2, 8), M.floor);
  add(ringFlat(r0, HALL.ri, a1, STAIR.land, HALL.f2 - 0.26, 8, true), M.ivory);
  add(ringWall(r0, a1, STAIR.land, HALL.f2 - 0.26, HALL.f2, 8), M.ivory2);
  // 扶手（內側沿著樓梯＋平台，外側只在樓梯那段，因為外側接陽台）
  const railZ = (a) => (a <= a1 ? stairH(a) : HALL.f2);
  const glassRail = (r, A0, A1) => {
    const q = []; const n = 40;
    for (let i = 0; i < n; i++) { const a = A0 + (A1 - A0) * i / n, b = A0 + (A1 - A0) * (i + 1) / n; const [x0, y0] = pol(r, a), [x1, y1] = pol(r, b); q.push([[x0, y0, railZ(a) + 0.08], [x1, y1, railZ(b) + 0.08], [x1, y1, railZ(b) + 0.98], [x0, y0, railZ(a) + 0.98]]); }
    add(customGeo(q), M.rail);
    tube(arcPts(r, A0, A1, (a) => railZ(a) + 1.0, 60), 0.024, M.steel, 120);
  };
  glassRail(r0 + 0.03, a0, STAIR.land);
  glassRail(r1 - 0.03, a0, a1 - 0.3);
}
// --- 中間的大樹（圓形花台＋一圈座位，樹冠穿過陽台中間的挖空）
const leafTex = canvasTex(256, 256, (g, w) => {
  g.clearRect(0, 0, w, w);
  for (let i = 0; i < 9; i++) {
    const x = 40 + Math.random() * 176, y = 40 + Math.random() * 176, a = Math.random() * 6.28, L = 44 + Math.random() * 30;
    g.save(); g.translate(x, y); g.rotate(a);
    const gr = g.createLinearGradient(0, -L / 2, 0, L / 2); gr.addColorStop(0, '#6f8f52'); gr.addColorStop(1, '#3f5e35');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -L / 2); g.quadraticCurveTo(L * 0.42, 0, 0, L / 2); g.quadraticCurveTo(-L * 0.42, 0, 0, -L / 2); g.fill();
    g.strokeStyle = 'rgba(210,225,180,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -L / 2); g.lineTo(0, L / 2); g.stroke();
    g.restore();
  }
});
const leafMat = new T.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: T.DoubleSide, roughness: 0.8, color: 0xd6e0c8 });
const LEAVES = [];   // [x, y, z, size]
{
  const planterR = 1.55;
  add(ringWall(planterR, -180, 180, 0, 0.5, 64), M.ivory2);
  add(ringFlat(planterR - 0.1, planterR + 0.02, -180, 180, 0.5, 64), M.walnut);
  add(ringFlat(0, planterR - 0.1, -180, 180, 0.42, 48), M.soil);
  const seat = add(ringFlat(planterR + 0.02, planterR + 0.55, -180, 180, 0.45, 64), M.ochre);
  add(ringWall(planterR + 0.55, -180, 180, 0, 0.45, 64), M.ivory2);
  seat.userData.seat = 1;
  OBST.push({ x: CX, y: CY, r: planterR + 0.55, floor: 1 });
  // 樹幹和枝條
  const trunk = add(new T.CylinderGeometry(0.16, 0.34, 6.4, 20, 8), M.bark); trunk.rotation.x = Math.PI / 2; trunk.position.set(CX, CY, 3.6);
  for (let k = 0; k < 7; k++) {
    const a = k * 51 + 10, z0 = 3.2 + k * 0.5, len = 1.6 + Math.random() * 1.2;
    const [x1, y1] = pol(len * 0.6, a), [x2, y2] = pol(len, a + 12);
    tube([[CX, CY, z0], [x1, y1, z0 + 0.7], [x2, y2, z0 + 1.1]], 0.07 - k * 0.006, M.bark, 12);
    for (let j = 0; j < 46; j++) { const rr = Math.random() * 1.3, aa = Math.random() * 6.28; LEAVES.push([x2 + rr * Math.cos(aa), y2 + rr * Math.sin(aa), z0 + 1.1 + (Math.random() - 0.3) * 1.3, 0.55 + Math.random() * 0.35]); }
  }
  for (let j = 0; j < 160; j++) { const rr = Math.random() * 1.6, aa = Math.random() * 6.28; LEAVES.push([CX + rr * Math.cos(aa), CY + rr * Math.sin(aa), 6.6 + Math.random() * 1.6, 0.6 + Math.random() * 0.4]); }
}
// --- 藤蔓：從陽台內緣、圓頂下緣垂下來
{
  const vine = (x, y, z, len) => { const n = Math.floor(len / 0.2); let xx = x, yy = y; for (let k = 0; k < n; k++) { xx += (Math.random() - 0.5) * 0.05; yy += (Math.random() - 0.5) * 0.05; LEAVES.push([xx, yy, z - k * 0.2, 0.26 + Math.random() * 0.12]); } };
  for (let a = -180; a < 180; a += 7 + Math.random() * 6) { if (a > STAIR.a0 - 5 && a < STAIR.land + 5) continue; const [x, y] = pol(HALL.ri - 0.03, a); vine(x, y, HALL.f2 - 0.3, 0.6 + Math.random() * 1.6); }
  for (let a = -ARC + 4; a < ARC - 4; a += 6 + Math.random() * 7) { const [x, y] = pol(HALL.r - 0.25, a); vine(x, y, HALL.wallH - 0.05, 0.8 + Math.random() * 1.6); }
  for (let a = -180; a < 180; a += 9 + Math.random() * 8) { const r = HALL.r * Math.cos(28 * D2R) - 0.2, [x, y] = pol(r, a); vine(x, y, HALL.wallH + HALL.domeH * Math.sin(28 * D2R) - 0.15, 1 + Math.random() * 2); }
  // 盆栽（靠玻璃）
  for (const [a, fl] of [[-95, 1], [40, 1], [90, 1], [140, 1], [-60, 2], [-165, 2], [50, 2], [100, 2], [141, 2]]) {
    const [x, y] = pol(HALL.r - 0.6, a), z = fl === 2 ? HALL.f2 : 0;
    const pot = add(new T.CylinderGeometry(0.3, 0.24, 0.55, 20), M.ivory); pot.rotation.x = Math.PI / 2; pot.position.set(x, y, z + 0.275);
    for (let j = 0; j < 40; j++) { const rr = Math.random() * 0.45, aa = Math.random() * 6.28; LEAVES.push([x + rr * Math.cos(aa), y + rr * Math.sin(aa), z + 0.6 + Math.random() * 0.9, 0.4 + Math.random() * 0.25]); }
    OBST.push({ x, y, r: 0.35, floor: fl });
  }
}
{
  const im = new T.InstancedMesh(new T.PlaneGeometry(1, 1), leafMat, LEAVES.length), o = new T.Object3D();
  LEAVES.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  ours.add(im);
}
// --- 玻璃牆上的貓跳台（白色圓盤，底下一圈暖光）
{
  const disc = new T.CylinderGeometry(0.34, 0.34, 0.05, 28), glow = new T.TorusGeometry(0.3, 0.012, 6, 32);
  for (const [a, z] of [[-140, 1.7], [-128, 2.4], [-116, 3.1], [-10, 1.5], [0, 2.2], [10, 2.9], [120, 1.9], [130, 2.7], [-100, 5.2], [-88, 5.8], [70, 5.0], [80, 5.6], [92, 6.0]]) {
    const [x, y] = pol(HALL.r - 0.42, a);
    const d = add(disc, M.steel); d.rotation.x = Math.PI / 2; d.position.set(x, y, z);
    add(glow, M.warm).position.set(x, y, z - 0.035);
    const [bx, by] = pol(HALL.r - 0.05, a); tube([[bx, by, z], [x, y, z]], 0.015, M.steel, 2);
  }
}
noMirror(ours);

/* =====================================================================
   4. 走路：碰撞、二樓／樓梯的高度
   ===================================================================== */
let zf = 0;   // 玩家腳下的高度
function surfaces(x, y) {
  if (x < HALL.xw) return [0];
  const [r, a] = polar(x, y), out = [];
  const inBand = r >= STAIR.r0 && r <= STAIR.r1 && a >= STAIR.a0 && a <= STAIR.a1;
  const h = inBand ? stairH(a) : 0;
  if (!inBand || h >= 2.35) out.push(0);                          // 一樓（樓梯夠高的地方可以從底下走過）
  if (inBand) out.push(h);
  if (r >= STAIR.r0 && r < HALL.ri && a > STAIR.a1 && a <= STAIR.land) out.push(HALL.f2);   // 平台
  if (r >= HALL.ri && r <= HALL.r) out.push(HALL.f2);             // 陽台
  return out;
}
const pick = (list, z) => { let best = null; for (const s of list) if (Math.abs(s - z) <= 0.45 && (best === null || Math.abs(s - z) < Math.abs(best - z))) best = s; return best; };
function region(x, y) {
  const [r, a] = polar(x, y);
  if (r >= HALL.ri) return 'balc';
  if (r >= STAIR.r0 && a >= STAIR.a0 && a <= STAIR.a1 && r <= STAIR.r1) return 'band';
  if (r >= STAIR.r0 && a > STAIR.a1 && a <= STAIR.land) return 'land';
  return 'floor';
}
function hallHit(x, y, e) {
  const [r, a] = polar(x, y);
  if (r > HALL.r - e - 0.12) return true;                                   // 玻璃牆
  if (x < HALL.xw + e && (y < HALL.ya + e || y > HALL.yb - e || zf > 2)) return true;   // 開口兩邊的牆、二樓靠原本那邊的牆
  const s = pick(surfaces(x, y), zf); if (s === null) return true;
  if (zf > 0.5) {
    const rq = region(At.x, At.y), rp = region(x, y);
    if ((rq === 'band' && rp === 'balc') || (rq === 'balc' && rp === 'band')) return true;   // 樓梯外側欄杆
    if (rp === 'band' && (r < STAIR.r0 + e * 0.6 || r > STAIR.r1 - e * 0.6)) return true;   // 樓梯兩側欄杆
    if (rp === 'land' && (r < STAIR.r0 + e * 0.6 || a > STAIR.land - e * 8)) return true;
    if (rp === 'balc' && r < HALL.ri + e * 0.6 && !(a > STAIR.a1 && a < STAIR.land)) return true;   // 陽台欄杆
  }
  const fl = s > 2 ? 2 : 1;
  for (const o of OBST) if (o.floor === fl && Math.hypot(x - o.x, y - o.y) < o.r + e * 0.7) return true;
  return false;
}
let hitFn = null, origHit = null;
P.wrapHit((orig) => (origHit = orig, hitFn = (x, y, e = 0.26) => {
  if (x < HALL.xw - e) return orig(x, y, e);
  if (x < HALL.xw) return !(y > HALL.ya + e && y < HALL.yb - e && zf < 0.5) || (x < HALL.xw - 0.02 && orig(Math.min(x, 7.0), y, e));
  return hallHit(x, y, e);
}));
window.__cafeB = [-7.2, CX + HALL.r, CY - HALL.r, CY + HALL.r];
const frameHooks = [];   // 第 5 段（逗貓棒、貓）每格也要跑
const CAM = { crouch: 0, crouchEye: 0.95 };   // crouch 0 = 站著、1 = 蹲下（跟貓玩的時候，第 5 段控制）
window.__cafeF = (dt) => {
  if (P.free && !P.busy) {
    const s = pick(surfaces(At.x, At.y), zf);
    if (s !== null) zf = s;
    const eye = EYE - (EYE - CAM.crouchEye) * CAM.crouch;
    At.z += (zf + eye - At.z) * (1 - Math.exp(-dt * 14));
  }
  for (const f of frameHooks) f(dt);
};

/* =====================================================================
   5. 逗貓棒（組員要求 2027-01-02）：直接點地上的逗貓棒就撿起來（不用按鈕），之後一直拿在手上，
      還沒離開咖啡廳都可以拿來逗貓；其他貓會被吸引過來追、撲。
      劇本的台詞都保留，只有 d1「你想要這個嗎？」從撿起來之後移到後門：在後門問麻糬，麻糬叼走逗貓棒，接著原本的 w1～w3。
      另外：回憶影片換成我們的老 DV 即時 3D（cafe-memory.js）；麻糬跟著走時會跟進新大廳、上下樓梯。
   ===================================================================== */
const V = P.v, EN = () => P.lang === 'en';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hintEl = document.getElementById('hint');
let hintTimer = 0;
function hint(zh, en, ms = 8000) {
  hintEl.dataset.k = ''; hintEl.textContent = EN() ? en : zh; hintEl.classList.add('on');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => hintEl.classList.remove('on'), ms);
}
const S = { toyReady: false, holding: false, gave: false, deferD1: false, exiting: false, revisit: false };

// --- 放在 game.html 裡（scenes/s1-pet-cafe.html 用 iframe 載入）：跟遊戲用 postMessage 溝通
//     送出 {cafe:'ready'|'objective'|'relic'|'stamp'|'exit'}；接收 {cafe:'lang', lang}、{cafe:'revisit'}
const EMBED = parent !== window;
const tellGame = (m) => { if (EMBED) parent.postMessage(m, '*'); };
if (EMBED) {
  // 語言、印章由遊戲負責：藏起原檔右上角的中文／EN、左上角的小印章、原檔自己的印章卡
  const st = document.createElement('style');
  st.textContent = '#lang,#mini{display:none!important}#stampcard{visibility:hidden!important}';
  document.head.append(st);
  addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.cafe === 'lang') { const b = document.querySelector(`#lang [data-l="${d.lang === 'en' ? 'en' : 'zh'}"]`); if (b) b.click(); }
    if (d.cafe === 'revisit') S.revisit = true;
  });
  // 劇情階段 → 遊戲的 HUD 目標、印章、遺物
  let lastStage = -1;
  const OBJ = {
    1: ['走到靠窗的座位坐下', 'Take a seat by the window'],
    2: ['摸摸麻糬，看看桌子旁邊的地上', 'Pet Mochi, then look at the floor by the table'],
    5: ['逗逗店裡的貓，準備好就帶麻糬走到後門', 'Play with the cats, then take Mochi to the back door'],
  };
  frameHooks.push(() => {
    const s = P.stage;
    if (s === lastStage) return;
    if (s === 4 && lastStage < 4 && !S.revisit) { tellGame({ cafe: 'relic' }); tellGame({ cafe: 'stamp', n: 1 }); }
    lastStage = s;
    if (S.revisit) return;
    if (OBJ[s]) tellGame({ cafe: 'objective', zh: OBJ[s][0], en: OBJ[s][1] });
  });
  tellGame({ cafe: 'ready' });
}
// 再訪（從街區再進來）：不重播劇情，推開門後直接自由走動；麻糬已經跟你走了，不在店裡；走到後門就回街區
frameHooks.push(() => {
  if (!S.revisit || S.revisitSet || P.stage < 1 || !P.free) return;
  S.revisitSet = true;
  V._e = 5;
  const m = P.mochi; if (m) { m.g.visible = false; m.sh.visible = false; }
  tellGame({ cafe: 'objective', zh: '逛完了就從後門離開，回到街區', en: 'Leave by the back door when you are done' });
});

// --- 劇情流程：把「按鈕」換成直接點逗貓棒、自動接下去
const origYe = V.Ye;
V.Ye = (k) => (k === 'd1' && S.deferD1 ? Promise.resolve() : origYe(k));
const origXn = V.Xn;
V.Xn = (k, f) => {
  if (k === 'b2') {   // 摸完麻糬：原本出現「低頭看看桌子底下」按鈕 → 改成逗貓棒發光，直接點它
    origXn(null); S.toyReady = true;
    setTimeout(() => S.toyReady && hint('桌子旁邊的地上好像有什麼東西……點一下撿起來', 'Something is on the floor by the table... click it to pick it up'), 3800);
    return;
  }
  if (k === 'b3') { origXn(null); setTimeout(() => { S.holding = true; f(); }, 250); return; }   // 看完桌子底下 → 直接撿起
  if (k === 'stand') { origXn(null); setTimeout(f, 800); return; }                              // 印章之後自動站起來
  if (k === 'b4') {   // 走到後門：先在門口把逗貓棒給麻糬（d1），再走原本的離開劇情
    origXn(null);
    if (S.revisit) { if (!S.exiting) { S.exiting = true; tellGame({ cafe: 'exit', revisit: true }); } return; }   // 再訪：直接回街區
    if (!S.exiting) { S.exiting = true; tellGame({ cafe: 'objective', zh: '', en: '' }); giveToy().then(f); }
    return;
  }
  if (k === 'b5' && EMBED) return origXn(k, () => tellGame({ cafe: 'exit' }));   // 在遊戲裡：「進入場景 2」交給遊戲切場景
  return origXn(k, f);
};
function pickToy() {
  if (!S.toyReady || P.busy) return;
  S.toyReady = false; S.deferD1 = true; hintEl.classList.remove('on');
  V.Kx();   // 原檔：低頭看（c1、c2）→ Xn('b3') → 上面自動接撿起（回憶影片、印章、d2、d3）→ Xn('stand') → 自動站起來
}
async function giveToy() {
  V.Me = true;
  const c = P.mochi;
  S.deferD1 = false;
  await lookTo(Math.atan2(-(c.pos[0] - At.x), c.pos[1] - At.y) / D2R, -40, 700);
  c.yaw = Math.atan2(-(At.x - c.pos[0]), At.y - c.pos[1]) / D2R; c.sitT = 1; c.sp = 0;
  await origYe('d1');
  S.gave = true; c.toy.visible = true; V.Oh && V.Oh();
  await wait(700);
}
function lookTo(yaw, pitch, ms) {
  const y0 = P.yaw, p0 = P.pitch, dy = ((yaw - y0 + 540) % 360) - 180;
  return new Promise((res) => {
    const t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; P.look(y0 + dy * e, p0 + (pitch - p0) * e); if (k < 1) requestAnimationFrame(step); else res(); };
    step();
  });
}

// --- 地上的逗貓棒：一個可以點的圓點標籤（樣式跟原檔的熱點一樣），點逗貓棒本身也可以
const toySpot = document.createElement('button');
toySpot.className = 'spot key hide'; toySpot.innerHTML = '<i></i><span></span>';
document.getElementById('spots').append(toySpot);
toySpot.onclick = (e) => { e.stopPropagation(); pickToy(); };
const toyScreen = () => { const r = V.Rn; return r ? V.yf([r.position.x + 0.12, r.position.y + 0.02, 0.05]) : null; };
{
  const cv = document.getElementById('c'); let down = null;
  cv.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', (e) => {
    if (!down || !S.toyReady) return;
    const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
    const p = toyScreen();
    if (moved < 10 && p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < Math.min(innerWidth, innerHeight) * 0.12) pickToy();
  });
}
frameHooks.push(() => {
  const p = S.toyReady && !P.busy ? toyScreen() : null;
  const ok = p && p[0] > 24 && p[0] < innerWidth - 90 && p[1] > 64 && p[1] < innerHeight - 110;
  toySpot.classList.toggle('hide', !ok);
  if (ok) { toySpot.lastChild.textContent = EN() ? 'Old cat toy' : '舊逗貓棒'; toySpot.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; }
  if (S.toyReady && V.ea) { V.ea.material.uniforms.k.value = 0.55 + 0.35 * Math.sin(performance.now() / 380); }
  if (S.holding && !S.gave && P.mochi && P.mochi.toy) P.mochi.toy.visible = false;   // 原檔 d1 之後會把逗貓棒交給麻糬；現在先留在自己手上
});

// --- 回憶影片：組員比較喜歡原檔自己的影片（2027-01-02）→ 預設用原檔的。
//     USE_DV_MEMORY = true 會改成在 #film 上畫我們的老 DV 3D（cafe-memory.js，要在 patch-cafe.js 把它也載入）
const USE_DV_MEMORY = false;
if (USE_DV_MEMORY) {
  let mem = null;
  const film = document.getElementById('film');
  frameHooks.push(() => {
    const on = document.body.classList.contains('filming');
    if (on && !mem && window.CafeMemory) { const v = film.querySelector('video'); if (v) v.style.opacity = '0'; mem = window.CafeMemory.start(T, film); }
    if (!on && mem) { mem.stop(); mem = null; }
  });
}

// --- 手上的逗貓棒：一根木棍＋一條線＋褪色的毛線球（少了一顆鈴鐺），線有物理，會跟著轉頭和滑鼠晃
const W = { on: false, p: new T.Vector3(0, 0, -99), v: new T.Vector3(), mx: 0, my: 0, tx: 0, ty: 0, bob: 0 };
{
  const wand = new T.Group(); ours.add(wand);
  const L = 0.62, N = 9, SEG = 0.6 / (N - 1);
  const stickG = new T.CylinderGeometry(0.0052, 0.007, L, 8); stickG.rotateX(Math.PI / 2); stickG.translate(0, 0, L / 2);
  const stick = new T.Mesh(stickG, new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7 })); wand.add(stick);
  const gripG = new T.CylinderGeometry(0.009, 0.009, 0.11, 10); gripG.rotateX(Math.PI / 2); gripG.translate(0, 0, 0.06);
  stick.add(new T.Mesh(gripG, new T.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.9 })));
  const strPos = new Float32Array(N * 3), strG = new T.BufferGeometry(); strG.setAttribute('position', new T.BufferAttribute(strPos, 3));
  const str = new T.Line(strG, new T.LineBasicMaterial({ color: 0x9a8466 })); str.frustumCulled = false; wand.add(str);
  const ballG = new T.IcosahedronGeometry(0.032, 3), bp = ballG.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 1 + 0.12 * Math.sin(x * 310) * Math.sin(y * 290 + z * 250) + 0.05 * Math.sin(z * 900); bp.setXYZ(i, x * k, y * k, z * k); }
  ballG.computeVertexNormals();
  const ball = new T.Mesh(ballG, new T.MeshStandardMaterial({ color: 0x8e4234, roughness: 1 })); wand.add(ball);
  const bell = new T.Mesh(new T.SphereGeometry(0.011, 12, 8), new T.MeshStandardMaterial({ color: 0xc9a352, metalness: 0.85, roughness: 0.35, envMap: ENV })); ball.add(bell); bell.position.set(0.02, 0, 0.03);
  noMirror(wand);
  const nodes = Array.from({ length: N }, () => ({ p: new T.Vector3(), q: new T.Vector3() }));
  let init = false;
  const e = new T.Euler(), Q = new T.Quaternion(), tmp = new T.Vector3(), hand = new T.Vector3(), tip = new T.Vector3(), dir = new T.Vector3();
  const floorAt = (x, y, zr) => { if (x < HALL.xw) return 0; let best = -99; for (const s of surfaces(x, y)) if (s <= zr + 0.05 && s > best) best = s; return best; };
  addEventListener('pointermove', (ev) => { if (ev.pointerType === 'mouse' && !ev.buttons) { W.tx = ev.clientX / innerWidth * 2 - 1; W.ty = -(ev.clientY / innerHeight * 2 - 1); } });
  let lastAt = new T.Vector3().copy(At);
  frameHooks.push((dt) => {
    W.on = S.holding && !S.gave && P.stage >= 4 && !V.Dh && !document.body.classList.contains('filming');
    wand.visible = W.on;
    if (!W.on) { init = false; W.p.set(0, 0, -99); return; }
    dt = Math.min(dt, 0.033) || 0.016;
    W.mx += (W.tx - W.mx) * Math.min(1, dt * 6); W.my += (W.ty - W.my) * Math.min(1, dt * 6);
    const moved = Math.hypot(At.x - lastAt.x, At.y - lastAt.y); lastAt.copy(At); W.bob += moved * 9;
    // 相機的方向（原檔：rotation ((90+俯仰)°, 0, 朝向°, 'ZXY')，往 -Z 看）
    e.set((90 + P.pitch) * D2R, 0, P.yaw * D2R, 'ZXY'); Q.setFromEuler(e);
    const cam = (x, y, z, out) => out.set(x, y, z).applyQuaternion(Q).add(At);
    const ck = CAM.crouch;   // 蹲下來時手往前伸、棍子放平一點，毛線球離自己遠一點，貓才不會擠在鏡頭前
    cam(0.17 + W.mx * 0.09, -0.21 + W.my * 0.06 + Math.sin(W.bob) * 0.006, -0.3 - ck * 0.04, hand);
    dir.set(-0.12 + W.mx * 0.3, 0.3 - ck * 0.18 + W.my * 0.3, -1).normalize().applyQuaternion(Q);
    tip.copy(hand).addScaledVector(dir, L);
    stick.position.copy(hand); stick.lookAt(tip);
    if (!init) { nodes.forEach((n, i) => { n.p.copy(tip).z -= i * SEG; n.q.copy(n.p); }); init = true; }
    const prevBall = tmp.copy(nodes[N - 1].p);
    for (let sub = 0; sub < 2; sub++) {
      const h = dt / 2;
      for (let i = 1; i < N; i++) { const n = nodes[i], vx = (n.p.x - n.q.x) * 0.985, vy = (n.p.y - n.q.y) * 0.985, vz = (n.p.z - n.q.z) * 0.985; n.q.copy(n.p); n.p.x += vx; n.p.y += vy; n.p.z += vz - 9.8 * h * h; }
      for (let it = 0; it < 6; it++) {
        nodes[0].p.copy(tip);
        for (let i = 0; i < N - 1; i++) {
          const a = nodes[i].p, b = nodes[i + 1].p, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6, k = (d - SEG) / d;
          if (i === 0) { b.x -= dx * k; b.y -= dy * k; b.z -= dz * k; } else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; a.z += dz * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; b.z -= dz * k * 0.5; }
        }
        for (let i = 1; i < N; i++) { const n = nodes[i], f = floorAt(n.p.x, n.p.y, n.p.z) + (i === N - 1 ? 0.034 : 0.004); if (n.p.z < f) { n.p.z = f; n.q.x += (n.p.x - n.q.x) * 0.3; n.q.y += (n.p.y - n.q.y) * 0.3; } }
      }
    }
    nodes.forEach((n, i) => { strPos[i * 3] = n.p.x; strPos[i * 3 + 1] = n.p.y; strPos[i * 3 + 2] = n.p.z; });
    strG.attributes.position.needsUpdate = true;
    const B = nodes[N - 1].p; ball.position.copy(B);
    W.v.copy(B).sub(prevBall).divideScalar(dt); W.p.copy(B);
  });
}

// --- 貓：新大廳一樓兩隻、二樓一隻、原本的店裡一隻（用原檔做貓的函式，動畫也交給原檔），會被逗貓棒吸引
const CAT_DEFS = [
  { zone: 'h1', at: pol(3.3, 168), yaw: 90, o: { tint: [0.6, 0.62, 0.66], line: [0.45, 0.8, 1], kind: 0, eye: [0.35, 0.65, 0.95] } },   // 灰藍
  { zone: 'h1', at: pol(6.7, 40), yaw: -40, o: { tint: [0.86, 0.74, 0.56], line: [1, 0.7, 0.3], kind: 2, eye: [0.3, 0.55, 0.15] } },  // 奶油色虎斑
  { zone: 'h2', at: pol(6.7, -10), yaw: 0, o: { tint: [0.88, 0.84, 0.8], line: [1, 0.55, 0.72], kind: 0, eye: [0.85, 0.45, 0.6] } },  // 粉白
  { zone: 'old', at: [-3.6, -3.2], yaw: 160, o: { tint: [0.4, 0.31, 0.24], line: [0.95, 0.62, 0.22], kind: 0, eye: [0.8, 0.55, 0.15] } },   // 咖啡色
];
const inStairZone = (r, a) => r > STAIR.r0 - 0.3 && r < HALL.ri + 0.2 && a > STAIR.a0 - 5 && a < STAIR.land + 5;
function catFree(zone, x, y, e = 0.16) {
  if (zone === 'old') return x > -7.0 && x < 7.0 && y > -13.6 && y < -0.7 && !origHit(x, y, e);
  if (x < HALL.xw + 0.2) return false;
  const [r, a] = polar(x, y);
  if (zone === 'h2') { if (r < HALL.ri + 0.25 || r > HALL.r - 0.45) return false; }
  else if (r > HALL.r - 0.45 || r < 2.15 + e || inStairZone(r, a)) return false;
  const fl = zone === 'h2' ? 2 : 1;
  for (const o of OBST) if (o.floor === fl && Math.hypot(x - o.x, y - o.y) < o.r + e) return false;
  return true;
}
const zoneOf = (x, y, z) => (x < HALL.xw ? 'old' : z > 2.5 ? 'h2' : 'h1');
function randomSpot(zone, near) {
  for (let i = 0; i < 30; i++) {
    let x, y;
    if (zone === 'old') { x = near[0] + (Math.random() - 0.5) * 7; y = near[1] + (Math.random() - 0.5) * 7; }
    else { const a = (Math.random() * 2 - 1) * (ARC - 8), r = zone === 'h2' ? 6.4 + Math.random() * 1.5 : 2.6 + Math.random() * 5; [x, y] = pol(r, a); if (Math.hypot(x - near[0], y - near[1]) > 6) continue; }
    if (catFree(zone, x, y, 0.25)) return [x, y];
  }
  return near.slice();
}
const turnTo = (c, dx, dy, dt, k = 8) => { const y = Math.atan2(-dx, dy) / D2R, d = ((y - c.yaw + 540) % 360) - 180; c.yaw += d * Math.min(1, dt * k); };
function steer(c, tx, ty, speed, dt, zone, ignore) {
  const dx = tx - c.pos[0], dy = ty - c.pos[1], d = Math.hypot(dx, dy);
  if (d < 0.02) { c.sp = 0; return d; }
  const step = Math.min(speed * dt, d), base = Math.atan2(dy, dx);
  for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
    const a = base + off, nx = c.pos[0] + Math.cos(a) * step, ny = c.pos[1] + Math.sin(a) * step;
    if (ignore || catFree(zone, nx, ny)) { c.pos = [nx, ny]; turnTo(c, Math.cos(a), Math.sin(a), dt); c.sp += (speed - c.sp) * Math.min(1, dt * 6); return d; }
  }
  c.sp = 0; return d;
}
function lookAtPoint(c, x, y, z, dt) {
  const rel = ((Math.atan2(-(x - c.pos[0]), y - c.pos[1]) / D2R - c.yaw + 540) % 360) - 180;
  const lk = Math.max(-0.7, Math.min(0.7, rel * D2R)), hx = Math.max(-0.3, Math.min(0.15, -(z - c.z - 0.3) * 0.5));
  c.look += (lk - c.look) * Math.min(1, dt * 6); c.hx += (hx - c.hx) * Math.min(1, dt * 6);
}
function pounce(c, tx, ty, h) {
  c.j = { t: 0, dur: 0.42 + h * 0.3, from: c.pos.slice(), to: [tx, ty], h, z0: c.base };
  c.sitT = 0; c.sp = 0; if (Math.random() < 0.3 && V.Oh) V.Oh();
}
const myCats = [];
for (const d of CAT_DEFS) {
  const c = V.Sh(Object.assign({ lo: 1 }, d.o));
  Object.assign(c, { pos: d.at.slice(), yaw: d.yaw, z: d.zone === 'h2' ? HALL.f2 : 0, sitT: 1, sit: 1 });
  Object.assign(c, { zone: d.zone, base: c.z, mode: 'sit', t: 2 + Math.random() * 5, target: d.at.slice(), cd: 0, bored: 0, j: null });
  P.cats.push(c); myCats.push(c);
}
// 一隻貓這一格要做什麼：被逗貓棒吸引就追、撲；不然就在自己的區域晃、坐著
function catBrain(c, dt, zone, ignoreWalls) {
  if (c.j) {   // 撲過去（跳起來）
    const J = c.j; J.t += dt; const k = Math.min(1, J.t / J.dur);
    c.pos = [J.from[0] + (J.to[0] - J.from[0]) * k, J.from[1] + (J.to[1] - J.from[1]) * k];
    c.z = J.z0 + Math.sin(Math.PI * k) * J.h; c.jump = Math.sin(Math.PI * k) * 0.9;
    if (k >= 1) { c.j = null; c.jump = 0; c.z = c.base; c.cd = 0.6 + Math.random() * 1.2; }
    return true;
  }
  const pp = W.p, dz = pp.z - c.base, d = Math.hypot(pp.x - c.pos[0], pp.y - c.pos[1]);
  const att = W.on && zoneOf(pp.x, pp.y, pp.z) === zone && dz > -0.1 && dz < 0.8 && d < 6.5;   // 毛線球要垂得夠低（往下看）貓才會來
  const speed = W.v.length();
  c.bored = speed > 0.35 ? 0 : c.bored + dt;
  c.playing = att && c.bored < 6;
  if (att && c.bored < 6) {
    c.cd -= dt; lookAtPoint(c, pp.x, pp.y, pp.z, dt); c.sitT = 0;
    if (d > 0.5) steer(c, pp.x, pp.y, d > 1.6 ? 2.1 : 0.9, dt, zone, ignoreWalls);
    else {
      c.sp *= 0.8; turnTo(c, pp.x - c.pos[0], pp.y - c.pos[1], dt, 6);
      if (c.cd <= 0 && (speed > 0.25 || Math.random() < dt * 0.7)) {
        const h = dz < 0.4 ? 0.16 : Math.min(0.7, dz * 0.85), land = catFree(zone, pp.x, pp.y) ? [pp.x, pp.y] : c.pos;
        pounce(c, land[0], land[1], h);
      }
    }
    c.mode = 'sit'; c.t = 1.5;
    return true;
  }
  if (att) { c.sp = 0; c.sitT = 1; lookAtPoint(c, pp.x, pp.y, pp.z, dt); return true; }   // 玩膩了：坐著看
  return false;
}
function idleBrain(c, dt) {
  c.t -= dt; c.playing = false;
  if (c.mode === 'sit') {
    c.sitT = 1; c.sp *= 0.8;
    const pd = Math.hypot(At.x - c.pos[0], At.y - c.pos[1]);
    if (pd < 2.6 && Math.abs(zf - c.base) < 1) lookAtPoint(c, At.x, At.y, At.z, dt); else { c.look *= 1 - dt; c.hx *= 1 - dt; }
    if (c.t <= 0) { c.mode = 'walk'; c.target = randomSpot(c.zone, c.pos); c.t = 12; }
  } else {
    c.sitT = 0; c.look *= 1 - dt * 2;
    const d = steer(c, c.target[0], c.target[1], 0.45, dt, c.zone);
    if (d < 0.2 || c.t <= 0 || c.sp === 0) { c.mode = 'sit'; c.t = 3 + Math.random() * 7; }
  }
}
// 貓跟貓之間保持一點距離（不然一起撲逗貓棒會疊在一起）；fixed 裡的（橘貓，原檔在控制）不推，只推別人
function separate(list, fixed) {
  const all = list.concat(fixed);
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < all.length; k++) {
    const a = all[i], b = all[k], bFixed = k >= list.length;
    if (a.j || b.j || !b.g.visible || Math.abs(a.z - b.z) > 0.8) continue;
    const dx = b.pos[0] - a.pos[0], dy = b.pos[1] - a.pos[1], d = Math.hypot(dx, dy), min = 0.42;
    if (d > 1e-4 && d < min) {
      const m = (min - d) / d * (bFixed ? 1 : 0.5);
      a.pos = [a.pos[0] - dx * m, a.pos[1] - dy * m];
      if (!bFixed) b.pos = [b.pos[0] + dx * m, b.pos[1] + dy * m];
    }
  }
}
frameHooks.push((dt) => {
  dt = Math.min(dt, 0.05);
  for (const c of myCats) if (!catBrain(c, dt, c.zone)) idleBrain(c, dt);
  const m = P.mochi, list = myCats.slice();
  if (m && S.mochiTook && P.stage === 5 && !S.gave) list.push(m);
  separate(list, V.hn ? [V.hn] : []);
  // 不要擠到鏡頭前面：跟玩家保持 0.55 m，蹲下來的時候 0.8 m
  const keep = 0.55 + 0.25 * CAM.crouch;
  for (const c of list) {
    if (c.j || Math.abs(c.z - zf) > 0.8) continue;
    const dx = c.pos[0] - At.x, dy = c.pos[1] - At.y, d = Math.hypot(dx, dy);
    if (d > 1e-4 && d < keep) { const k = keep / d; c.pos = [At.x + dx * k, At.y + dy * k]; }
  }
});

// --- 橘貓：原檔是沿著貓跳台固定順序一直跳；被逗貓棒吸引時，把它接下來要跳的點改成往逗貓棒跳，玩完再一跳一跳回去
{
  const arrs = [...new Set(V.af)], orig = arrs.map((a) => a.slice()), home = V.af[V.af.length - 1].slice();
  let mode = 'tower';
  const setAll = (x, y, z) => arrs.forEach((a) => { a[0] = x; a[1] = y; a[2] = z; });
  frameHooks.push(() => {
    const hn = V.hn; if (!hn) return;
    const pp = W.p, d = Math.hypot(pp.x - hn.pos[0], pp.y - hn.pos[1]);
    hn.playing = false;
    if (W.on && pp.x < HALL.xw - 0.3 && pp.z < 0.8 && d < 6.5) {
      mode = 'chase'; hn.playing = true;
      const k = d < 1.3 ? 1 : 1.3 / d;
      setAll(hn.pos[0] + (pp.x - hn.pos[0]) * k, hn.pos[1] + (pp.y - hn.pos[1]) * k, 0);
    } else if (mode !== 'tower') {
      const dh = Math.hypot(home[0] - hn.pos[0], home[1] - hn.pos[1]);
      if (dh < 1.5) { arrs.forEach((a, i) => { a[0] = orig[i][0]; a[1] = orig[i][1]; a[2] = orig[i][2]; }); mode = 'tower'; }
      else { mode = 'return'; const k = 1.3 / dh; setAll(hn.pos[0] + (home[0] - hn.pos[0]) * k, hn.pos[1] + (home[1] - hn.pos[1]) * k, 0); }
    }
  });
}

// --- 麻糬：站起來之後（第 5 階段）改由這裡控制跟隨：沿著玩家走過的路跟（所以會跟進大廳、上下樓梯），看到逗貓棒也會追
{
  const trail = [];
  let idx = 0, far = 0;
  const mochiZ = (c, x, y) => { if (x < HALL.xw) return 0; let best = null; for (const s of surfaces(x, y)) if (Math.abs(s - c.z) < 0.6 && (best === null || Math.abs(s - c.z) < Math.abs(best - c.z))) best = s; return best === null ? c.z : best; };
  const nearestIdx = (c) => { let bi = trail.length - 1, bd = 1e9; trail.forEach((p, i) => { const d = Math.hypot(p[0] - c.pos[0], p[1] - c.pos[1]) + Math.abs(p[2] - c.z) * 3; if (d < bd) { bd = d; bi = i; } }); return bi; };
  let wasChasing = false;
  frameHooks.push((dt) => {
    const c = P.mochi;
    if (!c || P.stage !== 5 || S.gave) return;
    if (!S.mochiTook) { if (!V.Wh) return; S.mochiTook = true; }   // 等原檔站起來的動畫跑完（它最後會打開跟隨）
    if (V.Wh) V.Wh = false;   // 原檔的跟隨只會直線走、不會上樓梯 → 接手
    if (!c.g.visible || P.busy || !P.free) { c.sp = 0; return; }
    dt = Math.min(dt, 0.05);
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(At.x - last[0], At.y - last[1]) > 0.3 || Math.abs(zf - last[2]) > 0.3) { trail.push([At.x, At.y, zf]); if (trail.length > 400) { trail.shift(); idx = Math.max(0, idx - 1); } }
    c.base = c.z;
    const zone = inStairZone(...polar(c.pos[0], c.pos[1])) && c.pos[0] > HALL.xw ? 'stair' : zoneOf(c.pos[0], c.pos[1], c.z);
    c.playing = false;
    const chasing = zone !== 'stair' && catBrain(c, dt, zone, false) && W.on;
    if (chasing) { wasChasing = true; c.z = c.j ? c.z : mochiZ(c, c.pos[0], c.pos[1]); return; }
    if (wasChasing) { wasChasing = false; idx = nearestIdx(c); }
    const dp = Math.hypot(At.x - c.pos[0], At.y - c.pos[1]), same = Math.abs(zf - c.z) < 0.4;
    if (same && dp < 1.5) { c.sp *= 0.85; far += dt; if (far > 1.2) c.sitT = 1; turnTo(c, At.x - c.pos[0], At.y - c.pos[1], dt, 3); return; }
    far = 0; c.sitT = 0;
    // 路徑上離玩家還有多遠
    let rest = 0; for (let i = idx; i < trail.length - 1; i++) rest += Math.hypot(trail[i + 1][0] - trail[i][0], trail[i + 1][1] - trail[i][1]);
    if (rest > 16) { idx = Math.max(0, trail.length - 8); const p = trail[idx]; c.pos = [p[0], p[1]]; c.z = p[2]; return; }   // 落後太多：追上來
    while (idx < trail.length - 1 && Math.hypot(trail[idx][0] - c.pos[0], trail[idx][1] - c.pos[1]) < 0.25) idx++;
    if (rest < 1.2 && same) { c.sp *= 0.85; return; }
    const p = trail[idx], speed = Math.min(2.2, 0.7 + Math.max(0, dp - 1.2) * 1.1);
    steer(c, p[0], p[1], speed, dt, zone, true);
    c.z += (mochiZ(c, c.pos[0], c.pos[1]) - c.z) * Math.min(1, dt * 12);
  });
}

// --- 蹲下來跟貓玩（組員要求 2027-01-02：跟貓玩的時候視角低一點）
//     拿著逗貓棒、附近 3.5 m 內有貓在追、自己站著沒走 0.6 秒 → 慢慢蹲到眼睛 0.95 m；
//     走動、貓都不玩了 2.5 秒、或按 C → 站起來。電腦也可以按 C 自己蹲。樓梯上不蹲。
{
  const coarse = matchMedia('(pointer:coarse)').matches;
  let want = 0, still = 0, idle = 0, walked = 0, block = 0, manual = false, told = false;
  const last = [At.x, At.y];
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyC' || e.repeat || !P.free || P.busy) return;
    if (want) { want = 0; manual = false; block = 8; } else { want = 1; manual = true; }   // 自己按 C 站起來：8 秒內不會自動再蹲
  });
  frameHooks.push((dt) => {
    dt = Math.min(dt, 0.05) || 0.016;
    const moved = Math.hypot(At.x - last[0], At.y - last[1]); last[0] = At.x; last[1] = At.y;
    const onStair = zf > 0.05 && Math.abs(zf - HALL.f2) > 0.05;
    if (!P.free || P.busy || onStair) { want = 0; manual = false; }
    else {
      still = moved > 0.004 ? 0 : still + dt;
      const near = W.on && P.cats.some((c) => c.playing && c.g.visible && Math.abs(c.z - zf) < 1 && Math.hypot(c.pos[0] - At.x, c.pos[1] - At.y) < 3.5);
      idle = near ? 0 : idle + dt;
      block -= dt;
      if (!want && near && still > 0.6 && block <= 0) {
        want = 1; manual = false;
        if (!told) { told = true; hint('蹲下來陪貓玩' + (coarse ? '・走動就會站起來' : '・走動或按 C 站起來'), coarse ? 'Crouching to play with the cats · walk to stand up' : 'Crouching to play with the cats · walk or press C to stand up', 6000); }
      }
      walked = want ? walked + moved : 0;
      if (want && walked > 0.35) { want = 0; manual = false; block = 3; }   // 蹲著走超過 35 cm 就站起來（3 秒內不自動再蹲）
      if (want && !manual && idle > 2.5) want = 0;
    }
    CAM.crouch += (want - CAM.crouch) * (1 - Math.exp(-dt * 3.2));   // 大約 1 秒蹲下／站起
  });
}

/* =====================================================================
   測試用（無頭瀏覽器按鍵沒反應）：__cafeDbg.go(x,y,floor高度,朝向,俯仰)、sim(dx,dy,步數) 模擬走路
   ===================================================================== */
window.__cafeDbg = {
  HALL, STAIR, pol, surfaces, get zf() { return zf; },
  go(x, y, z = 0, yaw = 0, pitch = -4) { At.set(x, y, z + EYE); zf = z; P.look(yaw, pitch); },
  sim(dx, dy, n = 40, dt = 0.05) {   // 跟原檔走路一樣：分 x、y 兩次試，撞到就不動
    const hit = (x, y) => hitFn(x, y);
    for (let i = 0; i < n; i++) {
      const L = Math.hypot(dx, dy) || 1, c = dx / L * 1.75 * dt, h = dy / L * 1.75 * dt, p = hit(At.x, At.y);
      if (p || !hit(At.x + c, At.y)) At.x += c;
      if (p || !hit(At.x, At.y + h)) At.y += h;
      const s = pick(surfaces(At.x, At.y), zf); if (s !== null) zf = s; At.z = zf + EYE;
    }
    return [+At.x.toFixed(2), +At.y.toFixed(2), +zf.toFixed(2)];
  },
  walkTo(x, y, n = 400) { for (let i = 0; i < n; i++) { const dx = x - At.x, dy = y - At.y; if (Math.hypot(dx, dy) < 0.1) break; this.sim(dx, dy, 1); } return [+At.x.toFixed(2), +At.y.toFixed(2), +zf.toFixed(2)]; },
  info() { const i = P.renderer.info.render; return { calls: i.calls, tris: i.triangles }; },
  S, W, myCats, pickToy, toyScreen, CAM,
  walkReal(points, speed = 1.6) {   // 真的一格一格走（麻糬跟隨要看得到走過的路）
    return new Promise((res) => {
      let i = 0, last = performance.now(), since = last;
      const step = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (i >= points.length) return res([+At.x.toFixed(2), +At.y.toFixed(2), +zf.toFixed(2)]);
        const [tx, ty] = points[i], dx = tx - At.x, dy = ty - At.y, d = Math.hypot(dx, dy);
        if (d < 0.12 || now - since > 4000) { i++; since = now; return requestAnimationFrame(step); }   // 走不到的點 4 秒後跳過
        const c = dx / d * speed * dt, h = dy / d * speed * dt, p = hitFn(At.x, At.y);
        if (p || !hitFn(At.x + c, At.y)) At.x += c;
        if (p || !hitFn(At.x, At.y + h)) At.y += h;
        P.look(Math.atan2(-dx, dy) / D2R, P.pitch);
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  },
  cats() { return P.cats.map((c) => [c.pos.map((v) => +v.toFixed(2)), +c.z.toFixed(2), +(c.sp || 0).toFixed(2), c.sitT]); },
};
console.log('[cafe] 新大廳完成');
})().catch((e) => console.error('[cafe]', e));
