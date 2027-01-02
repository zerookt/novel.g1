/* =====================================================================
 * engine.js — 共用遊戲引擎
 * ---------------------------------------------------------------------
 * 一般組員「不需要」修改這個檔案。
 * 它負責：HUD、對話框、選項、遺物／回憶畫面、集章卡、場景切換、記憶重置。
 * 場景作者可以用的 API 寫在 README.md 的「場景 API」一節。
 * ===================================================================== */
(function () {
  'use strict';

  /* ---------- 六枚印章（名稱照企劃書） ---------- */
  const STAMPS = [
    { n: 1, name: '數位貓掌印',   icon: 'paw' },
    { n: 2, name: '水滴／葉子章', icon: 'drop' },
    { n: 3, name: '老相機膠捲微光章', icon: 'photo' },
    { n: 4, name: '車票／翅膀章', icon: 'ticket' },
    { n: 5, name: '鑰匙／月亮章', icon: 'moon' },
    { n: 6, name: '齒輪／警告章', icon: 'gear' },
  ];

  const ICONS = {
    paw:    '<g fill="currentColor" stroke="none"><circle cx="6.5" cy="9" r="2.1"/><circle cx="10" cy="5.5" r="2.1"/><circle cx="14" cy="5.5" r="2.1"/><circle cx="17.5" cy="9" r="2.1"/><path d="M12 11c-3.2 0-6 3.4-6 5.8 0 1.7 1.3 2.7 2.9 2.7 1.3 0 2-.7 3.1-.7s1.8.7 3.1.7c1.6 0 2.9-1 2.9-2.7 0-2.4-2.8-5.8-6-5.8z"/></g>',
    drop:   '<path d="M12 3s6 6.8 6 11a6 6 0 0 1-12 0c0-4.2 6-11 6-11z"/><path d="M12 20c0-4 2-6 4.5-7"/>',
    moon:   '<path d="M16 3.5A8.5 8.5 0 1 0 20.5 16 7 7 0 0 1 16 3.5z"/><circle cx="10" cy="13" r="2.2"/><path d="M11.6 14.6 15 18M13.5 16.5l-1.2 1.2"/>',
    ticket: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M14.5 7.5v9" stroke-dasharray="1.6 1.8"/>',
    photo:  '<rect x="4.5" y="3" width="15" height="18" rx="1"/><rect x="7" y="5.5" width="10" height="9.5"/><path d="M7 13l3-3 2.5 2.5L14 11l3 3"/>',
    gear:   '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/><circle cx="12" cy="12" r="6.4"/>',
  };

  const scenes = {};
  const state = { stamps: new Set(), relics: [], loop: 1, flags: {}, current: null };
  const ui = {};
  let lockDepth = 0;
  let advance = null;      // 目前「點一下繼續」要執行的函式
  let preview = null;      // 預覽模式時 = 場景 id
  let stage = null;

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (name, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

  function setLock(d) {
    lockDepth = Math.max(0, lockDepth + d);
    if (stage) stage.classList.toggle('busy', lockDepth > 0);
  }
  async function run(fn) {
    setLock(1);
    try { await fn(); } catch (err) { console.error(err); } finally { setLock(-1); }
  }

  /* ================= UI 建立 ================= */
  function buildUI() {
    stage.insertAdjacentHTML('beforeend', `
      <div id="fx" aria-hidden="true"></div>
      <div id="hud"><div class="hud-chip"></div><div class="hud-title"></div><div class="hud-obj"></div></div>
      <button id="cardBtn" type="button" hidden><span class="lbl">集章卡</span><span class="dots"></span></button>
      <div id="loopTag"></div>
      <div id="choices"></div>
      <div id="dialog" hidden><div class="who"></div><div class="text"></div><div class="next">▼</div></div>
      <div id="timer" hidden><i></i></div>
      <div id="modal" hidden></div>
      <div id="memory" hidden>
        <div class="mem-kick">MEMORY · 過去的回憶</div>
        <div class="polaroid"><div class="photo"></div><div class="cap"></div></div>
        <div class="lines"></div>
        <div class="hint">點擊繼續</div>
      </div>
      <div id="banner" hidden></div>
      <div id="glitch" hidden></div>
      <div id="eyes" hidden><div class="lid top"></div><div class="lid bot"></div></div>
      <div id="editPanel" hidden></div>
      <div id="loader"><div class="stripes"></div><div class="num"></div><div class="title"></div><div class="sub"></div><div class="tip"></div><div class="bar"><i></i></div></div>
      <div id="toast"></div>
      <div id="zoomBar" hidden><button type="button" data-z="in" aria-label="拉近 Zoom in">+</button><button type="button" data-z="out" aria-label="拉遠 Zoom out">−</button></div>
    `);
    ['fx', 'hud', 'cardBtn', 'loopTag', 'choices', 'dialog', 'timer', 'modal', 'memory', 'banner', 'glitch', 'loader', 'toast', 'eyes', 'editPanel', 'zoomBar']
      .forEach((id) => { ui[id] = document.getElementById(id); });
    ui.zoomBar.addEventListener('click', (e) => {
      e.stopPropagation();
      const b = e.target.closest('[data-z]');
      if (b) zoomStep(b.dataset.z === 'in' ? 1 : -1);
    });
    ui.who = ui.dialog.querySelector('.who');
    ui.text = ui.dialog.querySelector('.text');
    ui.next = ui.dialog.querySelector('.next');

    ui.cardBtn.addEventListener('click', (e) => { e.stopPropagation(); if (lockDepth === 0) openCard(); });

    // 熱點標籤
    stage.querySelectorAll('.hotspot').forEach((h) => {
      if (h.dataset.label && !h.querySelector('.hs-label')) {
        h.insertAdjacentHTML('beforeend', `<span class="hs-label">${esc(h.dataset.label)}</span>`);
        h.setAttribute('aria-label', h.dataset.label);
      }
      if (!h.type) h.type = 'button';
    });

    renderCard();
    renderLoop();
  }

  /* ================= 輸入 ================= */
  function bindInput() {
    stage.addEventListener('click', (e) => {
      if (editing) { editClick(e); return; }
      if (advance) { advance(); return; }
      const h = e.target.closest('.hotspot');
      if (!h || lockDepth > 0) return;
      const def = scenes[state.current];
      h.classList.add('seen');
      if (h.dataset.act) {
        const fn = def && def.actions && def.actions[h.dataset.act];
        if (fn) run(() => fn(Game, h));
        else console.warn(`場景 ${state.current} 沒有定義 actions.${h.dataset.act}`);
      } else if (h.dataset.say) {
        const who = h.dataset.who || '';
        run(() => say(h.dataset.say.split('|').map((t) => ({ who, text: t.trim() }))));
      } else if (h.dataset.go) {
        goto(h.dataset.go);
      }
    });
    document.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && advance) { e.preventDefault(); advance(); }
      if (e.key === 'Escape' && !ui.modal.hidden && ui.modal.dataset.closable) closeModal();
      if (preview && (e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey) toggleEdit();
      // 鏡頭拉近拉遠：+ / -，0 回到原本（Ctrl + 加減號留給瀏覽器自己的縮放）
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) {
        if (e.key === '+' || e.key === '=') zoomStep(1);
        else if (e.key === '-' || e.key === '_') zoomStep(-1);
        else if (e.key === '0') setZoom(1);
      }
    });
    // 滑鼠滾輪：拉近拉遠（視窗、回憶、編輯面板裡的捲動不算）
    stage.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.target.closest('#modal, #memory, #editPanel, #choices')) return;
      e.preventDefault();
      setZoom(getZoom() * Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016));
    }, { passive: false });
    // 雙指捏合（手機）
    const touches = new Map();
    let pinch = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: getZoom() };
        drag = null; dragMoved = true;   // 捏合不算轉頭，也不算點擊
      }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!touches.has(e.pointerId)) return;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && touches.size === 2) {
        const [a, b] = [...touches.values()];
        setZoom(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
      }
    });
    const endTouch = (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; };
    stage.addEventListener('pointerup', endTouch);
    stage.addEventListener('pointercancel', endTouch);
    // 3D 場景（iframe）回報自己的倍率，或剛啟動時來要目前的倍率
    window.addEventListener('message', (e) => {
      const d = e.data;
      if (!d || typeof d !== 'object') return;
      const sc = state.current && scenes[state.current] && scenes[state.current].el;
      const fromHere = sc && [...sc.querySelectorAll('iframe')].some((f) => f.contentWindow === e.source);
      if (!fromHere) return;
      if (d.zoomHello) { try { e.source.postMessage({ zoom: getZoom() }, '*'); } catch (err) { /* 忽略 */ } }
      if (typeof d.zoomed === 'number') setZoom(d.zoomed, { fromFrame: true });
    });
    // 觸控：手指拖曳＝轉頭看（直向手機一次只看得到場景中間一段）。拖過的那一下不算點擊
    let drag = null, dragMoved = false;
    stage.addEventListener('pointerdown', (e) => {
      dragMoved = false;
      if (e.pointerType !== 'mouse' && !editing && touches.size < 2) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dist: 0 };
    });
    const endDrag = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('click', (e) => {
      if (dragMoved) { dragMoved = false; e.stopPropagation(); e.preventDefault(); }
    }, true);
    // 視差：有 data-depth 的圖層會隨滑鼠微微移動；寫實圖片則由鏡頭系統處理
    stage.addEventListener('pointermove', (e) => {
      if (dragHs) editDrag(e);
      if (e.pointerType !== 'mouse') {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.x = e.clientX; drag.y = e.clientY; drag.dist += Math.abs(dx) + Math.abs(dy);
        if (drag.dist > 10) dragMoved = true;
        lookBy(dx, dy);
        return;
      }
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      cam.mx = x; cam.my = y;
      const sc = state.current && scenes[state.current] && scenes[state.current].el;
      if (!sc || sc.classList.contains('photo-on')) return;
      if (!editing) setPan(-x * 2 * maxPan());   // 視窗比 16:9 窄時，滑鼠移到邊邊就能看到被裁掉的部分
      sc.querySelectorAll('[data-depth]').forEach((l) => {
        const d = parseFloat(l.dataset.depth) || 0;
        l.style.transform = `translate(${(-x * d * 2.2).toFixed(2)}%, ${(-y * d * 1.6).toFixed(2)}%)`;
      });
    });
  }

  /* ================= 打字效果與對話 ================= */
  function typeInto(node, text, speed) {
    return new Promise((resolve) => {
      const chars = Array.from(String(text));
      let i = 0;
      node.textContent = '';
      const finish = () => { clearInterval(timer); node.textContent = chars.join(''); advance = null; resolve(); };
      const timer = setInterval(() => {
        i++;
        node.textContent = chars.slice(0, i).join('');
        if (i >= chars.length) finish();
      }, speed || 26);
      advance = finish;
    });
  }
  function waitClick() {
    return new Promise((resolve) => { advance = () => { advance = null; resolve(); }; });
  }
  function parseLine(line) {
    if (typeof line !== 'string') return { who: line.who || '', text: line.text || '' };
    const m = line.match(/^([^:]{1,16})::(.*)$/s);
    return m ? { who: m[1].trim(), text: m[2].trim() } : { who: '', text: line };
  }

  /** 顯示一句或多句對話。字串可寫成「名字::內容」。 */
  async function say(lines, opt) {
    opt = opt || {};
    if (!Array.isArray(lines)) lines = [lines];
    ui.dialog.hidden = false;
    for (const raw of lines) {
      const { who, text } = parseLine(raw);
      ui.who.textContent = who;
      ui.who.hidden = !who;
      ui.next.style.visibility = 'hidden';
      await typeInto(ui.text, text);
      ui.next.style.visibility = 'visible';
      await waitClick();
    }
    if (!opt.keep) ui.dialog.hidden = true;
  }
  function hideDialog() { ui.dialog.hidden = true; }

  /**
   * 顯示選項。options：['A','B'] 或 [{label, value, danger}]
   * opt.prompt：同時在對話框顯示的問題；opt.who：說話者
   * opt.timeout：毫秒，時間到會回傳 null
   */
  function choose(options, opt) {
    opt = opt || {};
    return new Promise((resolve) => {
      if (opt.prompt) {
        const { who, text } = parseLine(opt.prompt);
        ui.dialog.hidden = false;
        ui.who.textContent = opt.who || who; ui.who.hidden = !(opt.who || who);
        ui.text.textContent = text;
        ui.next.style.visibility = 'hidden';
      }
      ui.choices.innerHTML = '';
      let tId = null;
      const done = (v) => {
        clearTimeout(tId);
        ui.choices.classList.remove('show');
        ui.choices.innerHTML = '';
        ui.timer.hidden = true;
        if (opt.prompt) hideDialog();
        resolve(v);
      };
      options.forEach((o) => {
        const c = typeof o === 'string' ? { label: o, value: o } : o;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice' + (c.danger ? ' danger' : '');
        b.innerHTML = `<span>${esc(c.label)}</span>`;
        b.addEventListener('click', (e) => { e.stopPropagation(); done(c.value !== undefined ? c.value : c.label); });
        ui.choices.appendChild(b);
      });
      stage.style.setProperty('--n-choices', options.length);   // 直向手機：選項直排，字幕要往上讓出位置
      ui.choices.classList.add('show');
      if (opt.timeout) {
        ui.timer.hidden = false;
        const bar = ui.timer.querySelector('i');
        bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)';
        void bar.offsetWidth;
        bar.style.transition = `transform ${opt.timeout}ms linear`; bar.style.transform = 'scaleX(0)';
        tId = setTimeout(() => done(null), opt.timeout);
      }
    });
  }

  /* ================= 視窗（Modal） ================= */
  function modal(html, closable) {
    return new Promise((resolve) => {
      ui.modal.innerHTML = `<div class="panel">${html}</div>`;
      ui.modal.hidden = false;
      ui.modal.dataset.closable = closable ? '1' : '';
      const close = () => { closeModal(); resolve(); };
      ui.modal._close = close;
      ui.modal.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); close(); }));
      ui.modal.onclick = (e) => { e.stopPropagation(); if (closable && e.target === ui.modal) close(); };
    });
  }
  function closeModal() { ui.modal.hidden = true; ui.modal.innerHTML = ''; }

  /* ================= 遺物與回憶 ================= */
  /**
   * 撿起遺物 → 看見過去。
   * r = { name, desc, emoji, memory: ['第一句', '第二句'] }
   */
  // 遺物圖：有 img 就用寫實照片，圖片不存在時退回 emoji
  function relicArt(r) {
    const fb = esc(r.emoji || '✦');
    return r.img ? `<img class="relic-img" src="${esc(r.img)}" alt="" data-fallback="${fb}">` : (r.art || fb);
  }
  function fixArt(root) {
    root.querySelectorAll('img[data-fallback]').forEach((i) => {
      const swap = () => i.replaceWith(document.createTextNode(i.dataset.fallback));
      if (i.complete && !i.naturalWidth) swap(); else i.onerror = swap;
    });
  }
  async function relic(r) {
    // silent：只記進集章卡的遺物清單，不跳視窗（3D 場景自己有撿起來的畫面和回憶，例如 s1 咖啡廳）
    if (r.silent) { if (!state.relics.includes(r.name)) state.relics.push(r.name); renderCard(); return; }
    const shown = modal(`
      <div class="relic">
        <div class="kicker">發現遺物 · RELIC FOUND</div>
        <div class="relic-art">${relicArt(r)}</div>
        <h3>${esc(r.name)}</h3>
        ${r.desc ? `<p>${esc(r.desc)}</p>` : ''}
        <button class="btn" type="button" data-close>觸碰它，看見過去</button>
      </div>`);
    fixArt(ui.modal);
    await shown;
    await memory(r);
    if (!state.relics.includes(r.name)) state.relics.push(r.name);
    renderCard();
  }
  async function memory(r) {
    const m = ui.memory;
    m.querySelector('.photo').innerHTML = relicArt(r);
    fixArt(m);
    m.querySelector('.cap').textContent = r.name || '';
    const box = m.querySelector('.lines');
    box.innerHTML = '';
    m.hidden = false;
    m.classList.remove('out');
    await wait(700);
    for (const line of r.memory || []) {
      const p = document.createElement('p');
      box.appendChild(p);
      await typeInto(p, line, 34);
      await waitClick();
    }
    m.classList.add('out');
    await wait(600);
    m.hidden = true;
  }

  /* ================= 印章 ================= */
  async function stamp(n, opts) {
    const s = STAMPS[n - 1];
    if (!s || state.stamps.has(n)) return;
    state.stamps.add(n);
    state.flags.hasCard = true;
    renderCard();
    if (opts && opts.silent) return;   // 3D 場景自己有印章動畫（例如 s3 記憶輸出終端）：只記進集章卡
    ui.banner.innerHTML = `
      <div class="band">
        <div class="stamp-ico">${icon(s.icon)}</div>
        <div class="txt">
          <div class="big">印章獲得</div>
          <div class="en">STAMP ACQUIRED &nbsp;·&nbsp; ${state.stamps.size} / 6</div>
          <div class="name">第 ${n} 枚 · ${esc(s.name)}</div>
        </div>
      </div>`;
    ui.banner.hidden = false;
    ui.banner.classList.remove('play'); void ui.banner.offsetWidth; ui.banner.classList.add('play');
    await wait(2800);
    ui.banner.hidden = true;
  }
  function renderCard() {
    if (!ui.cardBtn) return;
    ui.cardBtn.hidden = !state.flags.hasCard;
    ui.cardBtn.querySelector('.dots').innerHTML = STAMPS.map((s) => `<i class="${state.stamps.has(s.n) ? 'on' : ''}"></i>`).join('');
  }
  function openCard() {
    const slots = STAMPS.map((s) => `
      <div class="slot ${state.stamps.has(s.n) ? 'on' : ''}">
        ${icon(s.icon)}<span class="nm">${s.n}. ${esc(s.name)}</span>
      </div>`).join('');
    const relics = state.relics.length
      ? state.relics.map((r) => `<li>${esc(r)}</li>`).join('')
      : '<li class="empty">還沒有撿到任何遺物</li>';
    modal(`
      <div class="card">
        <div class="kicker">STAMP CARD · LOOP ${pad(state.loop)}</div>
        <h3>集章卡</h3>
        <div class="card-grid">${slots}</div>
        <div class="kicker" style="margin-top:2.4em">RELICS · 撿到的過去</div>
        <ul class="relic-list">${relics}</ul>
        <button class="btn ghost" type="button" data-close>關閉</button>
      </div>`, true);
  }
  function giveCard() { state.flags.hasCard = true; renderCard(); }
  function renderLoop() { if (ui.loopTag) ui.loopTag.textContent = `LOOP ${pad(state.loop)}`; }

  /* ================= HUD ================= */
  function setHud(def) {
    ui.hud.querySelector('.hud-chip').textContent = def.num || '';
    ui.hud.querySelector('.hud-title').textContent = def.title || '';
    objective(def.objective || '');
    ui.hud.hidden = !!def.noHud;
    ui.loopTag.hidden = !!def.noHud;
    ui.cardBtn.hidden = !!def.noHud || !state.flags.hasCard;
  }
  function objective(text) {
    const o = ui.hud.querySelector('.hud-obj');
    o.textContent = text ? `目標：${text}` : '';
    o.classList.remove('pulse'); void o.offsetWidth; if (text) o.classList.add('pulse');
  }

  /* ================= 場景 ================= */
  function scene(id, def) {
    def.id = id;
    if (!def.num) {
      const m = id.match(/^s(\d+)$/);
      def.num = m ? `SCENE ${pad(m[1])}` : '';
    }
    scenes[id] = def;
  }

  async function goto(id, opts) {
    opts = opts || {};
    const def = scenes[id];
    if (!def) return missing(id);
    def.el = def.el || document.getElementById(id);
    // 地圖（街區）：從某個場景出來 = 那個場景已經完成；之後從街區再進去就是「再訪」
    if (id === 'map' && opts.from && opts.from !== 'map') state.flags['done_' + opts.from] = true;
    const revisit = opts.from === 'map' && !!state.flags['done_' + id] && !def.ownRevisit;
    setLock(1);
    try {
      hideDialog();
      if (!opts.fast) { showLoader(def, opts); await wait(420); }
      const prev = state.current && scenes[state.current];
      if (prev && prev.el) { prev.el.classList.remove('active'); if (prev.leave) prev.leave(Game); }
      state.current = id;
      def.el.classList.add('active');
      if (!revisit) {
        def.el.querySelectorAll('[data-lock]').forEach((n) => n.classList.remove('unlocked'));
        def.el.querySelectorAll('.hotspot.seen').forEach((n) => n.classList.remove('seen'));
        def.el.querySelectorAll('.view').forEach((v, i) => v.classList.toggle('active', i === 0));
      }
      refreshPhoto(def.el);
      setPan(0);
      clampHotspots();
      cam.x = cam.y = cam.tx = cam.ty = cam.mx = cam.my = 0; cam.lockUntil = 0;
      blur(0, 10);
      setHud(def);
      const closed = typeof def.eyesClosed === 'function' ? def.eyesClosed(opts) : def.eyesClosed;
      if (closed) { eyes(0, 0); blur(20, 0); }
      if (!opts.fast) { await wait(opts.loaderTime || 1300); ui.loader.classList.remove('show'); await wait(350); }
    } finally { setLock(-1); }
    panHint(id);
    if (revisit) run(() => (def.revisit ? def.revisit(Game, opts) : defaultRevisit(def)));
    else if (def.enter) run(() => def.enter(Game, opts));
  }
  /* 再次進入已完成的場景：不重播開場，畫面、撿過的遺物、解開的出口都維持離開時的樣子 */
  async function defaultRevisit(def) {
    const en = window.GAME_SETTINGS && window.GAME_SETTINGS.lang === 'en';
    if (def.el.querySelector('[data-lock="exit"]')) {   // 有出口熱點：打開它，看完自己走出去
      objective(en ? 'Leave whenever you like and head back to the block' : '看完了就可以離開，回到街區');
      unlock('exit');
      return;
    }
    objective('');                                       // 沒有出口（例如飛天車、工廠）：給一個回街區的按鈕
    await wait(800);
    await choose([{ label: en ? 'Back to the block' : '回到街區', value: 'back' }]);
    await goto('map', { from: def.id });
  }

  function showLoader(def, opts) {
    const L = ui.loader;
    L.style.setProperty('--accent', def.color || '#ff3d7f');
    L.querySelector('.num').textContent = opts.loaderNum || def.num || '';
    L.querySelector('.title').textContent = opts.loaderTitle || def.title || '';
    L.querySelector('.sub').textContent = opts.loaderSub || def.en || '';
    L.querySelector('.tip').textContent = def.tip ? `提示　${def.tip}` : '';
    const bar = L.querySelector('.bar i');
    bar.style.transition = 'none'; bar.style.transform = 'scaleX(0)';
    L.classList.add('show');
    void bar.offsetWidth;
    bar.style.transition = `transform ${(opts.loaderTime || 1300) + 300}ms cubic-bezier(.3,.6,.3,1)`;
    bar.style.transform = 'scaleX(1)';
  }

  function missing(id) {
    if (preview) {
      toast(`預覽模式：下一站是「${id}」。<a href="../game.html">打開完整的 game.html</a>`, 6000);
    } else {
      toast(`找不到場景「${id}」`, 4000);
      console.error('找不到場景', id);
    }
  }

  function unlock(name) {
    const sc = scenes[state.current] && scenes[state.current].el;
    if (sc) sc.querySelectorAll(`[data-lock="${name}"]`).forEach((n) => n.classList.add('unlocked'));
    clampHotspots();
  }
  /* ---------- 左右轉頭（沒有照片的插圖場景）----------
   * 視窗比 16:9 窄（直向手機、4:3 平板）時，16:9 的畫面左右會超出螢幕，
   * 用 --pan-x 把插圖和熱點一起左右移動，看到被裁掉的部分。 */
  let pan = 0;
  const panHinted = new Set();
  function maxPan() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    return Math.max(0, (Math.max(sw, sh * 16 / 9) - sw) / 2);
  }
  function setPan(x) {
    const m = maxPan();
    const next = Math.max(-m, Math.min(m, x));
    if (Math.abs(next - pan) < 0.05 && stage.style.getPropertyValue('--pan-x')) return;
    pan = next;
    stage.style.setProperty('--pan-x', pan.toFixed(1) + 'px');
    queueClamp();
  }
  function lookBy(dx, dy) {
    const v = activeView();
    if (v && v._w) {   // 寫實照片：交給鏡頭系統
      const z = getZoom();
      const rx = Math.max(1, (v._w * z - stage.clientWidth) / 2), ry = Math.max(1, (v._h * z - stage.clientHeight) / 2);
      cam.mx = Math.max(-0.5, Math.min(0.5, cam.mx - dx / (2 * rx * 0.92)));
      cam.my = Math.max(-0.5, Math.min(0.5, cam.my - dy / (2 * ry * 0.8)));
      return;
    }
    setPan(pan + dx);
  }
  function panHint(id) {
    if (panHinted.has(id) || !matchMedia('(pointer: coarse)').matches) return;
    if (maxPan() < stage.clientWidth * 0.15) return;
    panHinted.add(id);
    const en = window.GAME_SETTINGS && window.GAME_SETTINGS.lang === 'en';
    toast(en ? '←  Swipe to look around  →' : '←  左右滑動，看看四周  →', 3200);
  }

  /** 視窗比例跟 16:9 差很多時，插圖邊緣會被裁掉；把跑到畫面外的熱點推回畫面內。
   *  可以左右轉頭時（視窗比 16:9 窄）只推上下，左右交給轉頭。有照片的場景可以轉頭看，不用推 */
  function clampHotspots() {
    const sr = stage.getBoundingClientRect();
    const panMode = maxPan() > 1;
    const mx = Math.max(24, sr.width * 0.03), my = Math.max(24, sr.height * 0.05);
    stage.querySelectorAll('.scene.active .view.active .hotspot').forEach((h) => {
      const photo = h.closest('.view').classList.contains('has-photo');
      if (!photo) h.style.translate = '';
      if (editing) { h.classList.remove('flip'); return; }
      const r = h.getBoundingClientRect();
      if (!r.width) return;
      // 熱點的高度 = 圓點直徑 × 2，左邊留 6px：由此算出圓點中心
      const x = r.left + 6 + r.height / 4, y = r.top + r.height / 2;
      let dx = 0, dy = 0;
      if (!photo) {
        dx = panMode ? 0 : Math.min(Math.max(x, sr.left + mx), sr.right - mx) - x;
        dy = Math.min(Math.max(y, sr.top + my), sr.bottom - my) - y;
        // 不要壓在左上角的標題／右上角的集章卡上：往下推到它們下面
        for (const box of [ui.hud, ui.cardBtn]) {
          const b = box && box.getBoundingClientRect();
          if (b && b.width && x + dx > b.left - 12 && x + dx < b.right + 12 && y + dy < b.bottom + r.height / 2) dy = b.bottom + r.height / 2 - y;
        }
        if (dx || dy) h.style.translate = `${Math.round(dx)}px ${Math.round(dy)}px`;
      }
      // 轉頭模式下，圓點已經滑出畫面的熱點先藏起來（不然只露出半截標籤），滑回來再出現
      h.classList.toggle('off', panMode && !photo && (x < sr.left + 4 || x > sr.right - 4));
      // 標籤會超出右邊 → 改放在圓點左邊
      const label = h.querySelector('.hs-label');
      if (label) h.classList.toggle('flip', x + dx + r.height / 4 + 8 + label.offsetWidth > sr.right - 8);
    });
  }
  let clampQueued = false;
  function queueClamp() {
    if (clampQueued) return;
    clampQueued = true;
    requestAnimationFrame(() => { clampQueued = false; clampHotspots(); });
  }
  function relock(name) {
    const sc = scenes[state.current] && scenes[state.current].el;
    if (sc) sc.querySelectorAll(`[data-lock="${name}"]`).forEach((n) => n.classList.remove('unlocked'));
  }

  /* ================= 鏡頭拉近拉遠 =================
   * 滑鼠滾輪、鍵盤 + / -（0 回到原本）、手機雙指捏合、畫面右邊的 ＋ / − 按鈕。
   * - 寫實照片：直接放大縮小（最小到整張照片剛好蓋滿畫面）
   * - 插圖：只能放大
   * - 3D 場景（iframe）：把 {zoom: z} 傳給 iframe，由它改鏡頭視角（FOV），所以可以拉得比較遠。
   *   iframe 自己處理滾輪後回傳 {zoomed: z}；iframe 一啟動就傳 {zoomHello: 1}，引擎回覆目前的倍率。
   * 場景設定：zoom: [最小, 最大]（3D 場景用，例如 [0.55, 1.8]）、zoom: false（不能縮放）、
   *          onZoom(z, g)（場景自己畫 3D 時自己改鏡頭，例如場景 1）。每個場景各自記住倍率。 */
  const zoomOf = {};
  function zoomRange() {
    const def = scenes[state.current];
    if (!def || def.noHud || def.zoom === false) return [1, 1];
    if (Array.isArray(def.zoom)) return def.zoom;
    const v = activeView();
    // 照片最小縮到「剛好蓋滿畫面」再多 3%（留給呼吸晃動，不會露出邊）
    if (v && v._w) return [Math.min(1, 1.03 * Math.max(stage.clientWidth / v._w, stage.clientHeight / v._h)), 2];
    return [1, 2];
  }
  function getZoom() { return zoomOf[state.current] || 1; }
  function setZoom(z, opt) {
    const id = state.current, def = scenes[id];
    if (!def || !def.el) return;
    const [lo, hi] = zoomRange();
    z = Math.max(lo, Math.min(hi, +z || 1));
    zoomOf[id] = z;
    // 照片由 tick() 縮放；插圖用 CSS 變數 --zoom（3D 場景不縮放 DOM，交給 iframe / onZoom）
    def.el.style.setProperty('--zoom', Array.isArray(def.zoom) ? '1' : z.toFixed(4));
    if (!(opt && opt.fromFrame)) def.el.querySelectorAll('iframe').forEach((f) => { try { f.contentWindow.postMessage({ zoom: z }, '*'); } catch (e) { /* 還沒載入 */ } });
    if (def.onZoom) { try { def.onZoom(z, Game); } catch (e) { console.error(e); } }
    renderZoom();
    queueClamp();
  }
  function renderZoom() {
    if (!ui.zoomBar) return;
    const [lo, hi] = zoomRange(), z = getZoom();
    ui.zoomBar.hidden = hi - lo < 0.01;
    ui.zoomBar.querySelector('[data-z="in"]').disabled = z >= hi - 0.001;
    ui.zoomBar.querySelector('[data-z="out"]').disabled = z <= lo + 0.001;
  }
  function zoomStep(dir) { setZoom(getZoom() * Math.pow(1.18, dir)); }

  /* ================= 記憶重置（Loop） ================= */
  async function resetLoop(opts) {
    opts = opts || {};
    if (opts.quiet) {   // 不顯示「記憶已上傳」畫面，也不顯示載入畫面：直接在下一個場景睜開眼睛（例如 s3 上傳後強制休眠）
      state.stamps.clear(); state.relics = []; state.flags = {}; state.loop += 1;
      renderCard(); renderLoop();
      await goto(opts.to || 's0', { mode: 'wake', fast: true });
      return;
    }
    setLock(1);
    try {
      hideDialog();
      const big = opts.title || '記憶已上傳';
      const sub = opts.sub || 'MEMORY UPLOADED · SYSTEM RESET';
      ui.glitch.innerHTML = `<div class="g-big" data-t="${esc(big)}">${esc(big)}</div><div class="g-sub">${esc(sub)}</div>`;
      ui.glitch.hidden = false;
      await wait(opts.duration || 3000);
      state.stamps.clear();
      state.relics = [];
      state.flags = {};
      state.loop += 1;
      renderCard(); renderLoop();
      ui.glitch.hidden = true;
    } finally { setLock(-1); }
    await goto(opts.to || 's0', { mode: 'wake', loaderNum: `LOOP ${pad(state.loop)}` });
  }

  /* ================= 寫實鏡頭（第一人稱） =================
   * 場景裡的 <div class="view"><img class="photo" src="../assets/xxx.jpg"> … 熱點 … </div>
   * 圖片載入成功 → 隱藏插圖，改用寫實照片，並啟動：
   *   滑鼠轉頭環顧、呼吸晃動、看向指定位置、眨眼、模糊。
   * 圖片不存在 → 自動退回原本的 SVG 插圖，遊戲照樣能玩。
   */
  const cam = { mx: 0, my: 0, x: 0, y: 0, lockUntil: 0, tx: 0, ty: 0 };

  function setupViews() {
    stage.querySelectorAll('.scene').forEach((sc) => {
      const views = sc.querySelectorAll('.view');
      views.forEach((v, i) => {
        if (!v.dataset.name) v.dataset.name = 'main';
        v.classList.toggle('active', i === 0);
        const img = v.querySelector('img.photo');
        if (!img) return;
        const ok = () => { v._ratio = img.naturalWidth / img.naturalHeight; v.classList.add('has-photo'); layoutView(v); refreshPhoto(sc); };
        if (img.complete && img.naturalWidth) ok();
        else { img.addEventListener('load', ok); img.addEventListener('error', () => v.classList.add('no-photo')); }
      });
    });
    if (window.ResizeObserver) new ResizeObserver(() => { stage.querySelectorAll('.view.has-photo').forEach(layoutView); setPan(pan); if (state.current) setZoom(getZoom(), { fromFrame: true }); clampHotspots(); }).observe(stage);
    requestAnimationFrame(tick);
  }
  function refreshPhoto(sc) {
    const v = sc.querySelector('.view.active');
    sc.classList.toggle('photo-on', !!(v && v.classList.contains('has-photo')));
    // 照片載入或換畫面後，可縮放的範圍會變：重新套用一次倍率
    if (state.current && scenes[state.current] && scenes[state.current].el === sc) setZoom(getZoom());
  }
  function layoutView(v) {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const over = parseFloat(v.dataset.overscan || '1.14');
    let w = sw * over, h = w / v._ratio;
    if (h < sh * over) { h = sh * over; w = h * v._ratio; }
    v._w = w; v._h = h;
    v.style.width = w + 'px'; v.style.height = h + 'px';
  }
  function activeView() {
    const sc = state.current && scenes[state.current] && scenes[state.current].el;
    return sc ? sc.querySelector('.view.active.has-photo') : null;
  }
  function tick(t) {
    requestAnimationFrame(tick);
    const v = activeView();
    if (!v || !v._w) return;
    const z = getZoom();   // 鏡頭拉近拉遠
    const rx = Math.max(0, (v._w * z - stage.clientWidth) / 2);
    const ry = Math.max(0, (v._h * z - stage.clientHeight) / 2);
    if (performance.now() > cam.lockUntil && !editing) {
      cam.tx = -cam.mx * 2 * rx * 0.92;
      cam.ty = -cam.my * 2 * ry * 0.8;
    }
    const ease = performance.now() < cam.lockUntil ? 0.035 : 0.05;
    cam.x += (cam.tx - cam.x) * ease;
    cam.y += (cam.ty - cam.y) * ease;
    const motion = v.dataset.motion || 'breath';
    let bx = 0, by = 0, rot = 0, sc = 1;
    if (motion !== 'none' && !editing) {
      bx = Math.sin(t / 1900) * 3;
      by = Math.sin(t / 1350) * 4;
      rot = Math.sin(t / 2600) * 0.22;
      sc = 1 + Math.sin(t / 4200) * 0.006;
      if (motion === 'car') { bx += Math.sin(t / 90) * 0.8; by += Math.sin(t / 70) * 1.2 + Math.sin(t / 900) * 5; rot += Math.sin(t / 1100) * 0.5; }
      if (motion === 'lying') { rot += -3 + Math.sin(t / 3000) * 0.6; sc += 0.02; }
    }
    const x = Math.max(-rx, Math.min(rx, cam.x)) + bx;
    const y = Math.max(-ry, Math.min(ry, cam.y)) + by;
    v.style.transform = `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${y.toFixed(1)}px)) rotate(${rot.toFixed(3)}deg) scale(${(sc * z).toFixed(4)})`;
  }
  /** 讓鏡頭看向圖片上的某一點（百分比），ms 毫秒內不受滑鼠影響 */
  function look(px, py, ms) {
    const v = activeView();
    if (!v) return wait(ms || 0);
    cam.tx = (0.5 - px / 100) * v._w * getZoom();
    cam.ty = (0.5 - py / 100) * v._h * getZoom();
    cam.lockUntil = performance.now() + (ms || 1800);
    return wait(ms || 1800);
  }
  /** 切換同一場景裡的另一個畫面（例如：躺著 → 坐起來） */
  async function view(name, opts) {
    opts = opts || {};
    const sc = scenes[state.current] && scenes[state.current].el;
    if (!sc) return;
    const next = sc.querySelector(`.view[data-name="${name}"]`);
    if (!next) return;
    const ms = opts.ms || 900;
    blur(opts.blur == null ? 14 : opts.blur, ms / 2);
    await wait(ms / 2);
    sc.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v === next));
    refreshPhoto(sc);
    clampHotspots();
    if (opts.from === 'up' && next._h) { cam.y = next._h * 0.18; }
    cam.tx = 0; cam.ty = 0; cam.lockUntil = performance.now() + ms * 1.6;
    blur(0, ms);
    await wait(ms);
  }
  function hasPhoto(name) {
    const sc = scenes[state.current] && scenes[state.current].el;
    const v = sc && sc.querySelector(`.view[data-name="${name || 'main'}"]`);
    return !!(v && v.classList.contains('has-photo'));
  }
  /** 畫面模糊（像剛睡醒、暈眩） */
  function blur(px, ms) {
    stage.style.setProperty('--blur-ms', (ms || 600) + 'ms');
    stage.style.setProperty('--blur', (px || 0) + 'px');
    return wait(ms || 600);
  }
  /** 眼皮：0 = 閉上、1 = 完全睜開 */
  function eyes(open, ms) {
    ms = ms == null ? 1200 : ms;
    const e = ui.eyes;
    e.hidden = false;
    e.style.setProperty('--lid-ms', ms + 'ms');
    void e.offsetWidth;
    e.style.setProperty('--open', String(Math.max(0, Math.min(1, open))));
    return wait(ms).then(() => { if (open >= 1) e.hidden = true; });
  }
  async function blink(times) {
    for (let i = 0; i < (times || 1); i++) { await eyes(0, 140); await eyes(1, 220); }
  }

  /* ================= 熱點位置編輯器（預覽模式按 E） ================= */
  let editing = false;
  let dragHs = null;
  function toggleEdit() {
    editing = !editing;
    stage.classList.toggle('editing', editing);
    ui.editPanel.hidden = !editing;
    clampHotspots();
    if (editing) { renderEditPanel(); toast('編輯模式：拖曳圓圈調整位置，下面的文字可以複製貼回場景檔。再按 E 結束。', 5000); }
  }
  function hsParent(h) { return h.closest('.view') || h.closest('.scene'); }
  function editPercent(e, parent) {
    const r = parent.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width * 100).toFixed(1), y: ((e.clientY - r.top) / r.height * 100).toFixed(1) };
  }
  function editClick(e) {
    const sc = scenes[state.current] && scenes[state.current].el;
    if (!sc) return;
    const parent = sc.querySelector('.view.active') || sc;
    const p = editPercent(e, parent);
    toast(`這個位置：left:${p.x}%;top:${p.y}%`, 4000);
  }
  function editDrag(e) {
    const p = editPercent(e, hsParent(dragHs));
    dragHs.style.left = p.x + '%';
    dragHs.style.top = p.y + '%';
  }
  function renderEditPanel() {
    const sc = scenes[state.current] && scenes[state.current].el;
    if (!sc) return;
    const v = sc.querySelector('.view.active');
    const list = [...(v || sc).querySelectorAll('.hotspot')];
    ui.editPanel.innerHTML = `<b>熱點位置（${v ? '畫面：' + v.dataset.name : ''}）</b>` +
      list.map((h) => `<div>${esc(h.dataset.label || h.dataset.act || '?')}　<code>style="left:${h.style.left};top:${h.style.top}"</code></div>`).join('');
  }
  document.addEventListener('pointerdown', (e) => {
    if (!editing) return;
    const h = e.target.closest('.hotspot');
    if (h) { dragHs = h; h.classList.add('unlocked'); e.preventDefault(); }
  });
  document.addEventListener('pointerup', () => { if (dragHs) { dragHs = null; renderEditPanel(); } });

  /* ================= 小工具 ================= */
  let toastTimer = null;
  function toast(html, ms) {
    ui.toast.innerHTML = html;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), ms || 2600);
  }
  function shake() { stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); }
  function flash(color) {
    ui.fx.style.setProperty('--flash', color || '#fff');
    ui.fx.classList.remove('flash'); void ui.fx.offsetWidth; ui.fx.classList.add('flash');
  }

  /* ================= 啟動 ================= */
  function start() {
    stage = document.getElementById('stage');
    if (!stage) { console.error('找不到 #stage'); return; }
    preview = document.body.dataset.preview || null;
    // 語言、角色一律跟著大廳（lobby）：單獨預覽某個場景時，讀大廳存在瀏覽器的設定（預設英文），場景裡不再另外選
    if (!window.GAME_SETTINGS) {
      let s = {};
      try { s = JSON.parse(localStorage.getItem('fw-settings') || '{}') || {}; } catch (e) { s = {}; }
      const q = new URLSearchParams(location.search);
      const gender = q.get('who') || ({ girl: 'female', boy: 'male' })[s.gender] || s.gender;
      window.GAME_SETTINGS = { lang: (q.get('lang') || s.lang) === 'zh' ? 'zh' : 'en', gender: ['female', 'male', 'cat'].includes(gender) ? gender : 'male' };
    }
    buildUI();
    bindInput();
    setupViews();
    if (preview) {
      state.flags.hasCard = true;
      renderCard();
      stage.insertAdjacentHTML('beforeend', `<div id="previewTag">預覽模式 · 只有這個場景　<a href="../game.html">打開完整遊戲 →</a></div>`);
    }
    // 預覽時可在網址後加 #模式 來測試，例如 s0-home.html#final
    const mode = (preview && location.hash.slice(1)) || 'wake';
    // 完整遊戲從大廳（語言、角色）開始；沒有大廳時直接從家裡開始
    goto(preview || (scenes.lobby ? 'lobby' : 's0'), { mode });
  }

  const Game = {
    scene, goto, say, choose, relic, stamp, objective, unlock, relock,
    toast, wait, shake, flash, resetLoop, modal, closeModal, hideDialog, giveCard, openCard,
    look, view, hasPhoto, blur, eyes, blink,
    zoom: setZoom, get zoomLevel() { return getZoom(); },
    hasStamp: (n) => state.stamps.has(n),
    get stampCount() { return state.stamps.size; },
    get loop() { return state.loop; },
    get flags() { return state.flags; },
    get isPreview() { return !!preview; },
    state, STAMPS,
  };
  window.Game = Game;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
