/* =====================================================================
   回憶影片（老 DV，即時 3D）：小時候的客廳、真正會掉毛的白貓「小白」
   從 scenes/s1-pet-cafe.html 搬過來（組員說這個版本的回憶動畫要保留）。
   咖啡廳原檔撿起逗貓棒時會播 #film 影片；cafe-public.js 會在影片播放的時候把這個 3D 畫在 #film 上面，
   台詞、配音、配樂、「略過」都還是原檔的。
   用法：const h = CafeMemory.start(T, host, lang)；h.stop()
   三個鏡頭：午後撲逗貓棒撞翻紙箱（6.2 秒）→ 夜晚抱著年老的小白（5.6 秒）→ 傍晚一起打盹的剪影（之後一直停在這裡）
   ===================================================================== */
(function () {
  let seed = 7;
  const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rr = (a, b) => a + R() * (b - a);
  function tex(T, w, h, draw, o) {
    o = o || {};
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  function noise(x, w, h, amt) {
    const d = x.getImageData(0, 0, w, h), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const n = (R() - 0.5) * amt; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
    x.putImageData(d, 0, 0);
  }

  /* ---------- 後製：bloom、色差、輕微鏡頭變形；老 DV 的掃描線、低解析、偏黃、暗角、雜訊 ---------- */
  function post(T, renderer) {
    const opt = { type: T.HalfFloatType };
    const rt = new T.WebGLRenderTarget(4, 4, Object.assign({ samples: 4 }, opt));
    const rtA = new T.WebGLRenderTarget(4, 4, opt), rtB = new T.WebGLRenderTarget(4, 4, opt);
    const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const bright = new T.ShaderMaterial({
      uniforms: { tex: { value: null }, px: { value: new T.Vector2() } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D tex;uniform vec2 px;varying vec2 vUv;
      void main(){vec3 c=vec3(0.);
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec3 s=texture2D(tex,vUv+vec2(i,j)*px*1.5).rgb;c+=max(s-vec3(1.),0.);}
        gl_FragColor=vec4(c/9.,1.);}`,
    });
    const blur = new T.ShaderMaterial({
      uniforms: { tex: { value: null }, dir: { value: new T.Vector2() } }, vertexShader: vs,
      fragmentShader: `uniform sampler2D tex;uniform vec2 dir;varying vec2 vUv;
      void main(){vec3 c=texture2D(tex,vUv).rgb*.227;
        c+=(texture2D(tex,vUv+dir*1.38).rgb+texture2D(tex,vUv-dir*1.38).rgb)*.316;
        c+=(texture2D(tex,vUv+dir*3.23).rgb+texture2D(tex,vUv-dir*3.23).rgb)*.07;
        gl_FragColor=vec4(c,1.);}`,
    });
    const final = new T.ShaderMaterial({
      uniforms: { tex: { value: null }, bloom: { value: null }, time: { value: 0 }, asp: { value: 16 / 9 }, fade: { value: 1 }, expo: { value: 1 }, glitch: { value: 0 } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D tex,bloom;uniform float time,asp,fade,expo,glitch;varying vec2 vUv;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        vec2 uv=vUv;vec2 c=uv-.5;vec2 ca=c*vec2(asp,1.);float r2=dot(ca,ca);
        float row=floor(uv.y*240.);
        uv.x+=sin(uv.y*70.+time*9.)*.0012+(h(vec2(row,floor(time*24.)))-.5)*.0025;
        if(h(vec2(floor(uv.y*28.),floor(time*30.)))>1.-glitch*.6)uv.x+=(h(vec2(row,time))-.5)*.08*glitch;
        uv=(floor(uv*vec2(320.*asp/1.7778,240.))+.5)/vec2(320.*asp/1.7778,240.);
        uv=.5+(uv-.5)*(1.+.05*r2)*.98;
        float k=.006*(1.+r2*3.);
        vec3 col;col.r=texture2D(tex,uv+c*k).r;col.g=texture2D(tex,uv).g;col.b=texture2D(tex,uv-c*k).b;
        col+=texture2D(bloom,uv).rgb*1.1;
        col*=expo;col=aces(col);col=pow(max(col,0.),vec3(1./2.2));
        float l=dot(col,vec3(.299,.587,.114));
        col=mix(vec3(l),col,.7)*vec3(1.08,.97,.8)+vec3(.05,.035,.02);
        col.r=mix(col.r,texture2D(tex,uv+vec2(.004,0.)).r,.25);
        col*=.9+.1*sin(vUv.y*720.);
        col=mix(col,vec3(l*1.05),.12);
        col*=mix(.25,1.,smoothstep(1.02,.24,length(ca*vec2(.85,1.12))));
        col+=(h(vUv*vec2(1731.,977.)+fract(time*7.3))-.5)*.1;
        gl_FragColor=vec4(max(col*fade,0.),1.);}`,
    });
    const qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), final); quad.frustumCulled = false; qs.add(quad);
    const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); };
    return {
      final,
      setSize(w, h, pr) {
        rt.setSize(w * pr, h * pr);
        const sw = Math.max(1, Math.round(w * pr / 4)), sh = Math.max(1, Math.round(h * pr / 4));
        rtA.setSize(sw, sh); rtB.setSize(sw, sh);
        bright.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr));
        this.sw = sw; this.sh = sh; final.uniforms.asp.value = w / h;
      },
      render(scene, camera) {
        renderer.setRenderTarget(rt); renderer.render(scene, camera);
        bright.uniforms.tex.value = rt.texture; pass(bright, rtA);
        blur.uniforms.tex.value = rtA.texture; blur.uniforms.dir.value.set(1 / this.sw, 0); pass(blur, rtB);
        blur.uniforms.tex.value = rtB.texture; blur.uniforms.dir.value.set(0, 1 / this.sh); pass(blur, rtA);
        blur.uniforms.tex.value = rtA.texture; blur.uniforms.dir.value.set(2 / this.sw, 0); pass(blur, rtB);
        blur.uniforms.tex.value = rtB.texture; blur.uniforms.dir.value.set(0, 2 / this.sh); pass(blur, rtA);
        final.uniforms.tex.value = rt.texture; final.uniforms.bloom.value = rtA.texture; pass(final, null);
      },
      dispose() { [rt, rtA, rtB].forEach((r) => r.dispose()); },
    };
  }

  /* ---------- 貓的材質（小白是真的貓：沒有發光線條） ---------- */
  const CAT_VS = `uniform float uOff;varying vec3 vP;varying vec3 vN;varying vec3 vV;
  void main(){vec3 p=position+normal*uOff;vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(p,1.);vV=mv.xyz;gl_Position=projectionMatrix*mv;}`;
  const CAT_FS = `uniform vec3 uBase,uRim,uGlow,uTip;uniform float uGlowAmt,t,uShell,uDens,uLit,uBands;varying vec3 vP;varying vec3 vN;varying vec3 vV;
  float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  void main(){
    vec3 N=normalize(vN),V=normalize(-vV);
    float fr=pow(1.-max(dot(N,V),0.),2.2);
    float lam=.72+.5*max(dot(N,normalize(vec3(.3,.85,.45))),0.);
    vec3 col=(uBase*lam+uRim*fr*1.3)*uLit;
    float a=1.;
    if(uShell>0.){
      float s=h3(floor(vP*uDens));
      if(s<uShell)discard;
      a=(1.-uShell)*.6;col=mix(col,uTip*uLit*lam,uShell*.8);
    }
    float n=n3(vP*3.2+vec3(0.,t*.25,t*.1));
    float band=abs(fract(n*uBands-t*.12)-.5);
    float ln=smoothstep(.05,.0,band)*(.55+.45*sin(t*1.7+vP.y*5.));
    col+=uGlow*ln*uGlowAmt*(uShell>0.?.35:1.);
    gl_FragColor=vec4(col,a);}`;
  function catMats(T, o) {
    const C = (hex) => new T.Color(hex);
    const mk = (shell) => new T.ShaderMaterial({
      uniforms: { uBase: { value: C(o.base) }, uRim: { value: C(o.rim) }, uGlow: { value: C(o.glow || 0x000000) }, uTip: { value: C(o.tip || o.base) },
        uGlowAmt: { value: o.glowAmt || 0 }, t: { value: 0 }, uShell: { value: shell }, uDens: { value: o.dens || 130 }, uLit: { value: 1 }, uOff: { value: 0 }, uBands: { value: o.bands || 4 } },
      vertexShader: CAT_VS, fragmentShader: CAT_FS, transparent: shell > 0, depthWrite: shell === 0,
    });
    const base = mk(0), all = [base];
    const shellsFor = (s) => [0.3, 0.55, 0.78].map((k, i) => { const m = mk(k); m.uniforms.uOff.value = (i + 1) / 3 * (o.fur || 0.012) / s; all.push(m); return m; });
    return { base, shellsFor, all };
  }

  /* ---------- 一隻貓（基本形狀組成；姿勢 stand / loaf / sit / curl） ---------- */
  function makeCat(T, o) {
    const mats = catMats(T, o);
    const root = new T.Group(), rig = new T.Group(); root.add(rig);
    const sph = new T.SphereGeometry(1, 36, 24);
    const furry = (mesh, s) => { mats.shellsFor(s).forEach((m) => { const sh = new T.Mesh(mesh.geometry, m); sh.renderOrder = 2; mesh.add(sh); }); return mesh; };
    const part = (geo, parent, fur) => { const m = new T.Mesh(geo, mats.base); m.castShadow = true; parent.add(m); if (fur) furry(m, fur); return m; };
    const body = part(sph, rig, 0.17);
    const head = new T.Group(); rig.add(head);
    const skull = part(sph, head, 0.1); skull.scale.set(0.105, 0.095, 0.098);
    [-1, 1].forEach((s) => { const ch = part(sph, head, 0.055); ch.scale.set(0.06, 0.05, 0.055); ch.position.set(s * 0.048, -0.03, 0.045); });
    const muzzle = part(sph, head); muzzle.scale.set(0.036, 0.026, 0.03); muzzle.position.set(0, -0.035, 0.092);
    const nose = new T.Mesh(new T.SphereGeometry(0.009, 10, 8), new T.MeshStandardMaterial({ color: o.nose || 0xd99a9a, roughness: 0.5 })); nose.position.set(0, -0.016, 0.122); head.add(nose);
    const earGeo = new T.ConeGeometry(0.042, 0.085, 14);
    [-1, 1].forEach((s) => { const e = part(earGeo, head); e.position.set(s * 0.064, 0.085, -0.005); e.rotation.set(-0.15, 0, -s * 0.38); });
    const eyeMat = new T.MeshBasicMaterial({ color: new T.Color(o.eye || 0xffd58a).multiplyScalar(o.eyeGlow || 3), toneMapped: false });
    const eyesH = new T.Group(), eyesR = new T.Group(); head.add(eyesH, eyesR);
    [-1, 1].forEach((s) => {
      const arc = new T.Mesh(new T.TorusGeometry(0.02, 0.0045, 6, 18, Math.PI), eyeMat); arc.position.set(s * 0.042, 0.012, 0.103); arc.rotation.set(-0.25, s * 0.32, 0); eyesH.add(arc);
      const ball = new T.Mesh(new T.SphereGeometry(0.019, 16, 12), new T.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.12, metalness: 0.1 }));
      ball.position.set(s * 0.042, 0.012, 0.097); ball.scale.z = 0.6; eyesR.add(ball);
      const iris = new T.Mesh(new T.CircleGeometry(0.014, 20), eyeMat); iris.position.set(s * 0.043, 0.012, 0.1085); iris.rotation.y = s * 0.3; eyesR.add(iris);
      const pupil = new T.Mesh(new T.PlaneGeometry(0.005, 0.02), new T.MeshBasicMaterial({ color: 0x050506 })); pupil.position.set(s * 0.043, 0.012, 0.109); pupil.rotation.y = s * 0.3; eyesR.add(pupil);
      const hi = new T.Mesh(new T.CircleGeometry(0.004, 8), new T.MeshBasicMaterial({ color: 0xffffff })); hi.position.set(s * 0.04, 0.019, 0.1105); eyesR.add(hi);
    });
    const wp = []; [-1, 1].forEach((s) => [[-0.012, 0.3], [0.0, 0.1], [0.012, -0.1]].forEach(([dy, tilt]) => { wp.push(s * 0.03, -0.03 + dy, 0.112, s * 0.16, -0.03 + dy + tilt * 0.06, 0.12); }));
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3));
    head.add(new T.LineSegments(wg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })));
    const legGeo = new T.CapsuleGeometry(0.028, 0.12, 4, 10), pawGeo = new T.SphereGeometry(0.034, 14, 10);
    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
      const g = new T.Group(); rig.add(g);
      const l = part(legGeo, g); l.position.y = -0.07;
      const p = part(pawGeo, g); p.position.set(0, -0.14, 0.01); p.scale.set(1, 0.6, 1.2);
      g.userData = { sx, sz }; return g;
    });
    const haunch = [-1, 1].map((s) => { const h = part(sph, rig, 0.085); h.scale.set(0.075, 0.085, 0.1); h.userData.s = s; return h; });
    const tailRoot = new T.Group(); rig.add(tailRoot);
    const segs = []; let parent = tailRoot; const segLen = 0.045;
    const segGeo = new T.CapsuleGeometry(0.024, segLen, 4, 10);
    for (let i = 0; i < 8; i++) {
      const g = new T.Group(); g.position.y = i ? segLen : 0; parent.add(g);
      const m = part(segGeo, g); m.position.y = segLen / 2; m.scale.setScalar(1 - i * 0.05);
      segs.push(g); parent = g;
    }
    const cat = { root, rig, body, head, legs, haunch, tailRoot, segs, eyesH, eyesR, mats, pose: '', walk: 0, sway: 1, phase: R() * 6, breath: 1.6 };
    cat.setPose = (p) => {
      cat.pose = p;
      const show = (arr, v) => arr.forEach((m) => (m.visible = v));
      body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); tailRoot.rotation.set(0, 0, 0);
      if (p === 'stand') {
        body.position.set(0, 0.22, 0); body.scale.set(0.125, 0.12, 0.23);
        head.position.set(0, 0.34, 0.25); show(legs, true); show(haunch, false);
        legs.forEach((l) => { l.position.set(l.userData.sx * 0.062, 0.17, l.userData.sz * 0.14); l.scale.setScalar(1); l.children[0].visible = true; });
        tailRoot.position.set(0, 0.26, -0.21); tailRoot.rotation.x = -1.0; cat.curl = [0.12, 0];
      } else if (p === 'loaf' || p === 'curl') {
        body.position.set(0, 0.12, 0); body.scale.set(0.155, 0.12, 0.235);
        head.position.set(0, 0.2, 0.22); show(legs, false); show(haunch, false);
        legs.slice(0, 2).forEach((l) => { l.visible = true; l.position.set(l.userData.sx * 0.05, 0.15, 0.2); l.scale.setScalar(1); l.children[0].visible = false; });
        tailRoot.position.set(0.05, 0.06, -0.2); tailRoot.rotation.set(-1.62, 0, 0); cat.curl = [0, 0.32];
        if (p === 'curl') { head.position.set(0.07, 0.14, 0.2); head.rotation.set(0.35, 0.5, 0.2); }
      }
      cat.headBase = head.position.clone(); cat.headRot = head.rotation.clone();
    };
    cat.setEyes = (e) => { eyesH.visible = e === 'happy'; eyesR.visible = e !== 'happy'; };
    cat.update = (t, dt) => {
      mats.all.forEach((m) => (m.uniforms.t.value = t + cat.phase));
      const br = Math.sin(t * cat.breath + cat.phase);
      rig.scale.set(1, 1 + br * 0.012, 1);
      segs.forEach((g, i) => {
        const w = Math.sin(t * 1.6 * cat.sway + cat.phase - i * 0.5) * 0.12 * cat.sway;
        g.rotation.x = i ? cat.curl[0] : 0; g.rotation.z = (i ? cat.curl[1] : 0) + w;
      });
      if (cat.pose === 'stand' && cat.walk > 0) {
        cat.wphase = (cat.wphase || 0) + dt * 9 * cat.walk;
        legs.forEach((l, i) => (l.rotation.x = Math.sin(cat.wphase + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55));
        rig.position.y = Math.abs(Math.sin(cat.wphase)) * 0.012;
      } else { legs.forEach((l) => (l.rotation.x = 0)); rig.position.y = 0; }
    };
    cat.setPose(o.pose || 'stand');
    cat.setEyes(o.eyes || 'round');
    root.traverse((m) => { if (m.isMesh && m.material && m.material.transparent) m.castShadow = false; });
    return cat;
  }

  /* ---------- 回憶的場景 ---------- */
  function build(T) {
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(50, 16 / 9, 0.02, 60); camera.rotation.order = 'YXZ';
    const std = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0 }, o));
    const add = (geo, mat, x, y, z, p) => { const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.castShadow = m.receiveShadow = true; (p || scene).add(m); return m; };
    const woodTex = tex(T, 512, 512, (x, w, h) => {
      for (let i = 0; i < 8; i++) { x.fillStyle = `rgb(${150 + rr(-15, 15) | 0},${110 + rr(-12, 12) | 0},${74 + rr(-10, 10) | 0})`; x.fillRect(0, i * h / 8, w, h / 8); x.fillStyle = 'rgba(40,25,15,.6)'; x.fillRect(0, i * h / 8, w, 2); }
      noise(x, w, h, 18);
    }, { repeat: [3, 3] });
    const floor = add(new T.PlaneGeometry(8, 8), std({ map: woodTex, roughness: 0.6 })); floor.rotation.x = -Math.PI / 2;
    const wallM = std({ color: 0xd9ccb4, roughness: 0.95 });
    const bw = add(new T.PlaneGeometry(8, 3.2), wallM, 0, 1.6, -2.2); bw.castShadow = false;
    const lw = add(new T.PlaneGeometry(8, 3.2), wallM, -2.6, 1.6, 0); lw.rotation.y = Math.PI / 2; lw.castShadow = false;
    const sunPatch = new T.Mesh(new T.PlaneGeometry(1.5, 1.1), new T.MeshBasicMaterial({ color: new T.Color(0xffd9a0).multiplyScalar(0.9), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false }));
    sunPatch.rotation.set(-Math.PI / 2, 0, 0.25); sunPatch.position.set(-1.2, 0.006, 0.1); scene.add(sunPatch);
    const winM = new T.MeshBasicMaterial({ color: new T.Color(0xfff0d0).multiplyScalar(3) });
    const win = add(new T.PlaneGeometry(1.6, 1.3), winM, -2.58, 1.4, -0.4); win.rotation.y = Math.PI / 2; win.castShadow = false;
    const frameM = std({ color: 0xf2efe8 });
    [0.66, -0.66].forEach((y) => add(new T.BoxGeometry(0.06, 0.05, 1.7), frameM, -2.56, 1.4 + y, -0.4));
    add(new T.BoxGeometry(0.06, 1.3, 0.05), frameM, -2.56, 1.4, -0.4);
    const sofaM = std({ color: 0x8a6e5a, roughness: 1 });
    add(new T.BoxGeometry(2.2, 0.42, 0.8), sofaM, 0.3, 0.21, -1.7); add(new T.BoxGeometry(2.2, 0.5, 0.22), sofaM, 0.3, 0.6, -2.0);
    const rug = add(new T.CircleGeometry(1.3, 40), std({ color: 0x9b5f4a, roughness: 1 }), 0.1, 0.005, 0.1); rug.rotation.x = -Math.PI / 2;
    const boxM = std({ color: 0xb08a5c, roughness: 0.95 });
    const box = new T.Group(); box.position.set(0.75, 0, -0.35); scene.add(box);
    add(new T.BoxGeometry(0.45, 0.34, 0.38), boxM, 0, 0.17, 0, box);
    add(new T.BoxGeometry(0.46, 0.02, 0.06), std({ color: 0xd9c9a0 }), 0, 0.345, 0, box);
    add(new T.BoxGeometry(0.5, 0.4, 0.4), boxM, -1.5, 0.2, -0.9).rotation.y = 0.4;
    add(new T.CylinderGeometry(0.05, 0.05, 0.2, 12), std({ color: 0x5f8faa }), -0.7, 0.1, 0.5).rotation.z = Math.PI / 2;
    add(new T.BoxGeometry(0.3, 0.02, 0.22), std({ color: 0xe8e2d6 }), 0.2, 0.01, 0.7).rotation.y = 0.6;
    // 小白
    const cat = makeCat(T, { base: 0xece6dc, rim: 0xfff8ee, tip: 0xf6f1ea, glowAmt: 0, eyes: 'round', eye: 0xb9c98a, eyeGlow: 1.1, fur: 0.016, dens: 110, nose: 0xe0a0a0 });
    scene.add(cat.root);
    const patch = add(new T.SphereGeometry(1, 16, 12), std({ color: 0xb4ada3, roughness: 1 }), 0.045, 0.085, -0.03, cat.head); patch.scale.set(0.034, 0.018, 0.034);
    // 逗貓棒（新的時候：鮮紅色的毛線球、兩顆鈴鐺）
    const wand = new T.Group(); scene.add(wand);
    add(new T.SphereGeometry(0.045, 16, 12), std({ color: 0xc23a2e, roughness: 1 }), 0, 0, 0, wand);
    [-1, 1].forEach((s) => add(new T.SphereGeometry(0.014, 10, 8), std({ color: 0xe0b850, metalness: 0.9, roughness: 0.3 }), s * 0.03, 0.04, 0, wand));
    const strG = new T.BufferGeometry(); strG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 2, 0], 3));
    wand.add(new T.Line(strG, new T.LineBasicMaterial({ color: 0xe8e0d0 })));
    // 小時候的手臂（條紋毛衣）與腿
    const stripe = tex(T, 64, 64, (x, w, h) => { x.fillStyle = '#c9b48a'; x.fillRect(0, 0, w, h); x.fillStyle = '#6f8aa0'; for (let y = 0; y < h; y += 16) x.fillRect(0, y, w, 7); noise(x, w, h, 14); }, { repeat: [2, 3] });
    const kid = new T.Group(); scene.add(kid);
    const sleeveM = std({ map: stripe, roughness: 1 }), skinM = std({ color: 0xe0b098, roughness: 0.6 });
    const arms = [-1, 1].map(() => {
      const a = new T.Group(); kid.add(a);
      const sl = add(new T.CapsuleGeometry(0.045, 0.34, 6, 14), sleeveM, 0, 0, 0, a); sl.rotation.x = Math.PI / 2;
      const hd = add(new T.SphereGeometry(1, 16, 12), skinM, 0, 0, 0.23, a); hd.scale.set(0.035, 0.022, 0.05);
      return a;
    });
    add(new T.BoxGeometry(0.7, 0.16, 0.5), std({ color: 0x4f5a66, roughness: 1 }), 0, 0.08, 0, kid);
    const sil = new T.Group(); scene.add(sil);
    const dark = std({ color: 0x2a2420, roughness: 1 });
    add(new T.CapsuleGeometry(0.14, 0.7, 6, 14), dark, 0, 0.14, 0, sil).rotation.z = Math.PI / 2;
    add(new T.SphereGeometry(0.13, 16, 12), dark, -0.58, 0.16, 0, sil);
    const tongue = add(new T.SphereGeometry(1, 10, 8), std({ color: 0xe08a8a, roughness: 0.4 }), 0, -0.05, 0.1, cat.head); tongue.scale.set(0.014, 0.004, 0.02); tongue.visible = false;
    const hemi = new T.HemisphereLight(0xfff0dc, 0x6a5040, 1.6); scene.add(hemi);
    const sun = new T.DirectionalLight(0xffd7a0, 3.2); sun.position.set(-6, 3.2, -1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 20 }); scene.add(sun, sun.target);
    const lamp = new T.PointLight(0xffb070, 0, 4, 2); lamp.position.set(0.9, 1.1, 0.6); scene.add(lamp);

    const V = (x, y, z) => new T.Vector3(x, y, z);
    const look = (pos, tgt) => { camera.position.copy(pos); const d = tgt.clone().sub(pos); camera.rotation.set(Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(-d.x, -d.z), 0); };
    const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
    const ss = T.MathUtils.smoothstep;
    let shot = -1;
    function setShot(n) {
      shot = n;
      kid.visible = n === 1; sil.visible = n === 2; wand.visible = n === 0; box.rotation.set(0, 0, 0); box.position.set(0.75, 0, -0.35);
      tongue.visible = false; cat.setEyes('round');
      const lit = (v) => cat.mats.all.forEach((m) => (m.uniforms.uLit.value = v));
      if (n === 0) { sunPatch.visible = true; hemi.intensity = 1.6; hemi.color.set(0xfff0dc); sun.intensity = 3.2; sun.color.set(0xffd7a0); sun.position.set(-6, 3.2, -1); lamp.intensity = 0; winM.color.set(0xfff0d0).multiplyScalar(3); cat.setPose('stand'); cat.breath = 1.6; lit(1); }
      if (n === 1) { sunPatch.visible = false; hemi.intensity = 0.6; hemi.color.set(0x8aa0c0); sun.intensity = 0; lamp.intensity = 4; lamp.distance = 6; winM.color.set(0x1a2438); cat.setPose('loaf'); cat.breath = 0.7; lit(0.42); cat.setEyes('happy'); }
      if (n === 2) { sunPatch.visible = true; hemi.intensity = 0.25; hemi.color.set(0xffc890); sun.intensity = 6; sun.color.set(0xffc078); sun.position.set(-6, 1.2, -0.4); lamp.intensity = 0; winM.color.set(0xfff8ee).multiplyScalar(3.2); cat.setPose('curl'); cat.breath = 1.0; lit(0.06); }
    }
    function update(n, t, dt) {
      if (n !== shot) setShot(n);
      const shake = V(Math.sin(t * 2.3) * 0.012 + Math.sin(t * 7.1) * 0.004, Math.sin(t * 1.7) * 0.01, 0);
      if (n === 0) {   // 午後：小白撲向逗貓棒，滑倒撞翻紙箱
        const sw = Math.sin(t * 3.2);
        wand.position.set(0.35 + sw * 0.18, 0.22 + Math.abs(Math.cos(t * 3.2)) * 0.1, 0.15);
        const pounce = ss(t, 2.0, 2.7), slip = ss(t, 2.7, 3.4);
        cat.root.position.set(-0.55 + pounce * 0.95 + slip * 0.25, Math.sin(pounce * Math.PI) * 0.32, 0.15);
        cat.root.rotation.set(0, Math.PI / 2 - slip * 0.5, -slip * (1 - ss(t, 3.6, 4.6)) * 0.9);
        cat.walk = t < 2 ? 0.25 : 0;
        cat.rig.scale.y = t < 2 ? 0.9 + Math.sin(t * 14) * 0.02 : 1;
        const fall = ss(t, 3.1, 3.7);
        box.rotation.z = -fall * Math.PI / 2; box.position.x = 0.75 + fall * 0.2;
        look(V(-0.1, 0.42, 1.9).add(shake), V(0.15, 0.22, 0));
      } else if (n === 1) {   // 夜晚：抱著年老的小白，被咬了一口，又被舔了舔
        kid.position.set(0, 0, 0.15);
        arms[0].position.set(-0.22, 0.26, 0.22); arms[0].rotation.set(0, 0.5, 0);
        const bite = ss(t, 1.6, 1.8) * (1 - ss(t, 2.1, 2.5));
        arms[1].position.set(0.16, 0.3, 0.3 - bite * 0.04); arms[1].rotation.set(0, -0.9, 0);
        cat.root.position.set(-0.05, 0.16, 0.05); cat.root.rotation.set(0, 0.5, 0);
        cat.head.rotation.set(cat.headRot.x + 0.1, cat.headRot.y + bite * 0.5 + (t > 2.6 ? 0.35 : 0), 0);
        if (t > 1.5 && t < 2.3) cat.setEyes('round'); else if (t >= 2.3) cat.setEyes('happy');
        tongue.visible = t > 2.8 && Math.sin(t * 9) > 0;
        look(V(0.05, 0.95, 0.95).add(shake.multiplyScalar(0.6)), V(0, 0.25, 0.05));
      } else {   // 陽光下一人一貓打盹的剪影
        sil.position.set(0.15, 0, -0.1);
        cat.root.position.set(-0.05, 0, 0.25); cat.root.rotation.set(0, -1.2, 0);
        const push = ease(Math.min(1, t / 9));
        look(V(0.9 - push * 0.25, 0.3, 1.7 - push * 0.3).add(shake.multiplyScalar(0.4)), V(-0.2, 0.25, 0));
      }
      cat.update(t, dt);
    }
    return { scene, camera, update };
  }

  /* ---------- 播放：在 host（原檔的 #film）裡放一個 canvas＋DV 字樣，直到 stop() ---------- */
  function start(T, host) {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;z-index:0';
    host.insertBefore(canvas, host.firstChild);
    const ui = document.createElement('div');
    ui.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;font-family:"Courier New",ui-monospace,monospace;color:#f4f1e6;text-shadow:1px 1px 0 rgba(0,0,0,.6),0 0 6px rgba(255,255,255,.25);font-size:max(13px,1.6vw);letter-spacing:.08em';
    ui.innerHTML = '<div style="position:absolute;left:5%;top:6%">PLAY ▶</div><div style="position:absolute;right:5%;top:6%">SP</div><div data-k="bl" style="position:absolute;left:5%;bottom:7%"></div><div data-k="br" style="position:absolute;right:5%;bottom:7%"></div>';
    host.insertBefore(ui, canvas.nextSibling);
    const bl = ui.querySelector('[data-k=bl]'), br = ui.querySelector('[data-k=br]');
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
    const mem = build(T), fx = post(T, renderer);
    const resize = () => { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h, false); mem.camera.aspect = w / h; mem.camera.updateProjectionMatrix(); fx.setSize(w, h, renderer.getPixelRatio()); };
    resize(); addEventListener('resize', resize);
    const shots = [6.2, 5.6], stamps = ['PM 3:42', 'AM 1:16', 'PM 5:58'];
    let t = 0, last = performance.now(), raf = 0, on = true, fadeIn = 0;
    const frame = (now) => {
      if (!on) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      let n = 2, lt = t - shots[0] - shots[1];
      if (t < shots[0]) { n = 0; lt = t; } else if (t < shots[0] + shots[1]) { n = 1; lt = t - shots[0]; }
      mem.update(n, lt, dt);
      const edge = n < 2 ? Math.min(lt, shots[n] - lt) : lt;
      fadeIn = Math.min(1, fadeIn + dt * 1.5);
      const u = fx.final.uniforms;
      u.time.value = t; u.fade.value = Math.min(1, Math.max(0, edge / 0.45)) * fadeIn;
      u.glitch.value = Math.max(0, 1 - t * 1.6) + (edge < 0.25 ? 0.6 : 0);
      u.expo.value = n === 2 ? 1.25 : 1.05;
      fx.render(mem.scene, mem.camera);
      bl.textContent = stamps[n]; br.textContent = `0:00:${String(Math.floor(t)).padStart(2, '0')}`;
    };
    raf = requestAnimationFrame(frame);
    return {
      get t() { return t; }, set t(v) { t = v; },
      stop() {
        on = false; cancelAnimationFrame(raf); removeEventListener('resize', resize);
        mem.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
        fx.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* 不支援 */ }
        canvas.remove(); ui.remove();
      },
    };
  }
  window.CafeMemory = { start };
})();
