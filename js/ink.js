/* =========================================================
   Ink — handwriting canvas + movable items (photos, stickers,
   emoji, sticky notes) with per-page undo / redo.
   Coordinates are stored normalised to the page content width,
   so drawings scale with the page on every screen size.
   ========================================================= */
'use strict';

const Ink = (() => {
  const insts = new Set();
  const hist = new Map();
  let tool = 'type', color = '#2f3a56', size = 3;
  let penSeen = false;
  let selected = null; // {inst, item, el}
  const listeners = { change: () => {} };

  const ro = new ResizeObserver(entries => {
    for (const e of entries) { const inst = e.target._ink; if (inst) resize(inst); }
  });

  /* ---------- attach to a rendered page ---------- */
  function attach(content, pid, opts = {}) {
    const layer = document.createElement('div'); layer.className = 'items';
    // printed pages without handwriting get no canvas (saves memory on full-diary export)
    const needCanvas = !opts.static || (Store.peek(pid)?.ink?.length > 0);
    const cv = needCanvas ? document.createElement('canvas') : null;
    if (cv) cv.className = 'ink';
    content.append(layer); if (cv) content.append(cv);
    const inst = { pid, content, layer, cv, ctx: cv && cv.getContext('2d'), base: cv && document.createElement('canvas'), W: 0, H: 0, dpr: 1, cur: null, static: !!opts.static };
    content._ink = inst;
    insts.add(inst);
    if (!inst.static) {
      cv.addEventListener('pointerdown', e => down(inst, e));
      cv.addEventListener('pointermove', e => move(inst, e));
      cv.addEventListener('pointerup', e => up(inst, e));
      cv.addEventListener('pointercancel', e => up(inst, e));
      ro.observe(content);
    }
    resize(inst);
    return inst;
  }
  function prune() { for (const i of insts) if (!i.content.isConnected && !i.static) { ro.unobserve(i.content); insts.delete(i); } }
  function dropStatic() { for (const i of insts) if (i.static) insts.delete(i); }
  const forPid = pid => [...insts].filter(i => i.pid === pid && i.content.isConnected);

  function resize(inst) {
    const W = inst.content.clientWidth, H = Math.max(inst.content.scrollHeight, inst.content.clientHeight);
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W === inst.W && H === inst.H && dpr === inst.dpr) return;
    inst.W = W; inst.H = H; inst.dpr = dpr;
    inst.layer.style.height = H + 'px';
    if (!inst.cv) { renderItems(inst); return; }
    for (const c of [inst.cv, inst.base]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    inst.cv.style.height = H + 'px';
    rebuild(inst);
    renderItems(inst);
  }

  /* ---------- stroke rendering ---------- */
  const patCache = new Map();
  function pencilPattern(ctx, c) {
    if (patCache.has(c)) return patCache.get(c);
    const t = document.createElement('canvas'); t.width = t.height = 48;
    const x = t.getContext('2d'); x.fillStyle = c;
    for (let i = 0; i < 900; i++) { x.globalAlpha = Math.random() * 0.9; x.fillRect(Math.random() * 48, Math.random() * 48, 1.2, 1.2); }
    const p = ctx.createPattern(t, 'repeat'); patCache.set(c, p); return p;
  }
  function drawStroke(ctx, s, W, dpr) {
    const k = W * dpr, pts = s.p;
    if (!pts.length) return;
    let lw = s.s * (W / 420) * dpr;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = ctx.fillStyle = s.c;
    if (s.t === 'pencil') { lw *= 0.75; ctx.globalAlpha = 0.85; ctx.strokeStyle = pencilPattern(ctx, s.c); }
    else if (s.t === 'hl') { lw *= 3.6; ctx.globalAlpha = 0.33; ctx.lineCap = 'butt'; }
    else if (s.t === 'eraser') { lw *= 3; ctx.globalCompositeOperation = 'destination-out'; ctx.strokeStyle = ctx.fillStyle = '#000'; }
    const X = i => pts[i][0] * k, Yy = i => pts[i][1] * k;
    if (pts.length === 1) {
      ctx.beginPath(); ctx.arc(X(0), Yy(0), lw / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore(); return;
    }
    if (s.t === 'pen' && s.pr) {
      // pressure-sensitive: draw smoothed segments with varying widths
      for (let i = 1; i < pts.length; i++) {
        const p0 = i > 1 ? [(X(i - 2) + X(i - 1)) / 2, (Yy(i - 2) + Yy(i - 1)) / 2] : [X(0), Yy(0)];
        const p1 = [(X(i - 1) + X(i)) / 2, (Yy(i - 1) + Yy(i)) / 2];
        ctx.beginPath();
        ctx.lineWidth = lw * (0.35 + (pts[i][2] ?? 0.5) * 1.3);
        ctx.moveTo(p0[0], p0[1]);
        ctx.quadraticCurveTo(X(i - 1), Yy(i - 1), p1[0], p1[1]);
        if (i === pts.length - 1) ctx.lineTo(X(i), Yy(i));
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(X(0), Yy(0));
      for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(X(i), Yy(i), (X(i) + X(i + 1)) / 2, (Yy(i) + Yy(i + 1)) / 2);
      ctx.lineTo(X(pts.length - 1), Yy(pts.length - 1));
      ctx.stroke();
    }
    ctx.restore();
  }
  function rebuild(inst) {
    if (!inst.cv) return;
    const b = inst.base.getContext('2d');
    b.clearRect(0, 0, inst.base.width, inst.base.height);
    for (const s of Store.rec(inst.pid).ink) drawStroke(b, s, inst.W, inst.dpr);
    paint(inst);
  }
  function paint(inst) {
    const c = inst.ctx;
    c.clearRect(0, 0, inst.cv.width, inst.cv.height);
    c.drawImage(inst.base, 0, 0);
    if (inst.cur) {
      if (inst.cur.t === 'eraser') {
        // preview erasing on a temp copy so the eraser looks "live"
        c.save(); drawStroke(c, inst.cur, inst.W, inst.dpr); c.restore();
      } else drawStroke(c, inst.cur, inst.W, inst.dpr);
    }
  }

  /* ---------- pointer drawing ---------- */
  function pt(inst, e) {
    const r = inst.cv.getBoundingClientRect();
    const sx = inst.W / r.width; // compensates for CSS transforms (flip leaves)
    return [+((e.clientX - r.left) * sx / inst.W).toFixed(5), +((e.clientY - r.top) * sx / inst.W).toFixed(5), +(e.pressure || 0.5).toFixed(2)];
  }
  function down(inst, e) {
    if (tool === 'type') return;
    if (e.pointerType === 'pen') penSeen = true;
    if (penSeen && e.pointerType === 'touch') return; // palm rejection once a stylus is used
    if (e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    inst.cv.setPointerCapture(e.pointerId);
    inst.cur = { t: tool, c: color, s: size, p: [pt(inst, e)], pr: e.pointerType === 'pen' ? 1 : 0 };
    inst.pointer = e.pointerId;
    paint(inst);
  }
  function move(inst, e) {
    if (!inst.cur || e.pointerId !== inst.pointer) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of (evs.length ? evs : [e])) inst.cur.p.push(pt(inst, ev));
    if (!inst.raf) inst.raf = requestAnimationFrame(() => { inst.raf = 0; paint(inst); });
  }
  function up(inst, e) {
    if (!inst.cur || e.pointerId !== inst.pointer) return;
    const s = inst.cur; inst.cur = null;
    snap(inst.pid);
    Store.rec(inst.pid).ink.push(s);
    Store.touch(inst.pid);
    drawStroke(inst.base.getContext('2d'), s, inst.W, inst.dpr);
    paint(inst);
    forPid(inst.pid).forEach(o => o !== inst && rebuild(o));
    listeners.change(inst.pid);
  }

  /* ---------- history ---------- */
  function H(pid) { if (!hist.has(pid)) hist.set(pid, { u: [], r: [] }); return hist.get(pid); }
  const state = pid => { const r = Store.rec(pid); return JSON.stringify({ ink: r.ink, items: r.items }); };
  function snap(pid) { const h = H(pid); h.u.push(state(pid)); if (h.u.length > 80) h.u.shift(); h.r = []; }
  function restore(pid, json) {
    const s = JSON.parse(json); const r = Store.rec(pid);
    r.ink = s.ink; r.items = s.items; Store.touch(pid); refresh(pid); listeners.change(pid);
  }
  function undo(pid) { const h = H(pid); if (!h.u.length) return false; h.r.push(state(pid)); restore(pid, h.u.pop()); return true; }
  function redo(pid) { const h = H(pid); if (!h.r.length) return false; h.u.push(state(pid)); restore(pid, h.r.pop()); return true; }
  const canUndo = pid => H(pid).u.length > 0;
  const canRedo = pid => H(pid).r.length > 0;
  function refresh(pid) { deselect(); forPid(pid).forEach(i => { rebuild(i); renderItems(i); }); }

  /* ---------- items ---------- */
  const uid = () => Math.random().toString(36).slice(2, 9);
  function renderItems(inst) {
    const { layer, W } = inst;
    layer.textContent = '';
    if (!W) return;
    for (const it of Store.rec(inst.pid).items) layer.appendChild(itemEl(inst, it));
  }
  function place(el, it, W) {
    el.style.left = it.x * W + 'px';
    el.style.top = it.y * W + 'px';
    el.style.width = it.w * W + 'px';
    el.style.transform = `rotate(${it.r || 0}deg)`;
    if (it.t === 'emoji') el.style.fontSize = it.w * W * 0.82 + 'px';
    if (it.t === 'label') el.style.fontSize = it.w * W * 0.16 + 'px';
    if (it.t === 'note') el.style.fontSize = Math.max(10, it.w * W * 0.085) + 'px';
  }
  function itemEl(inst, it) {
    const el = document.createElement('div');
    el.className = `item item-${it.t}`;
    el.dataset.id = it.id;
    if (it.t === 'img') { const im = new Image(); im.src = it.src; im.alt = ''; im.draggable = false; el.appendChild(im); if (it.frame) el.classList.add('framed'); }
    else if (it.t === 'emoji') el.textContent = it.txt;
    else if (it.t === 'washi') { el.style.setProperty('--wc', it.c); el.classList.add('washi-' + (it.v || 0)); }
    else if (it.t === 'label') { el.textContent = it.txt; el.style.setProperty('--wc', it.c); }
    else if (it.t === 'note') {
      el.style.setProperty('--nc', it.c);
      const body = document.createElement('div');
      body.className = 'note-body'; body.contentEditable = inst.static ? 'false' : 'true'; body.spellcheck = true;
      body.textContent = it.txt || '';
      body.dataset.ph = 'Write a note…';
      body.addEventListener('focus', () => { body._snap = state(inst.pid); });
      body.addEventListener('input', () => {
        if (body._snap) { const h = H(inst.pid); h.u.push(body._snap); h.r = []; body._snap = null; }
        it.txt = body.innerText; Store.touch(inst.pid); listeners.change(inst.pid);
      });
      el.appendChild(body);
    }
    if (!inst.static) {
      const del = document.createElement('button'); del.className = 'it-del'; del.type = 'button'; del.textContent = '×'; del.setAttribute('aria-label', 'Delete');
      const rs = document.createElement('span'); rs.className = 'it-rs';
      const rt = document.createElement('span'); rt.className = 'it-rt';
      el.append(del, rs, rt);
      del.addEventListener('pointerdown', e => e.stopPropagation());
      del.addEventListener('click', e => { e.stopPropagation(); removeItem(inst.pid, it.id); });
      el.addEventListener('pointerdown', e => itemDown(inst, it, el, e));
    }
    place(el, it, inst.W);
    return el;
  }

  function itemDown(inst, it, el, e) {
    if (tool !== 'type' || e.button > 0) return;
    e.stopPropagation();
    const mode = e.target.classList.contains('it-rs') ? 'resize' : e.target.classList.contains('it-rt') ? 'rotate' : 'move';
    const editing = e.target.classList.contains('note-body') && document.activeElement === e.target;
    if (editing) return;
    select(inst, it, el);
    const W = inst.W, sx = e.clientX, sy = e.clientY;
    const r = el.getBoundingClientRect();
    const scale = W / inst.content.getBoundingClientRect().width;
    const o = { x: it.x, y: it.y, w: it.w, r: it.r || 0, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    const before = state(inst.pid);
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const mv = ev => {
      const dx = (ev.clientX - sx) * scale / W, dy = (ev.clientY - sy) * scale / W;
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      moved = true; ev.preventDefault();
      if (mode === 'move') { it.x = o.x + dx; it.y = Math.max(0, o.y + dy); }
      else if (mode === 'resize') it.w = Math.max(0.06, Math.min(1.2, o.w + dx));
      else if (mode === 'rotate') {
        const a0 = Math.atan2(sy - o.cy, sx - o.cx), a1 = Math.atan2(ev.clientY - o.cy, ev.clientX - o.cx);
        it.r = Math.round(o.r + (a1 - a0) * 180 / Math.PI);
      }
      place(el, it, W);
    };
    const end = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
      if (moved) {
        const h = H(inst.pid); h.u.push(before); h.r = [];
        Store.touch(inst.pid); listeners.change(inst.pid);
        forPid(inst.pid).forEach(o2 => o2 !== inst && renderItems(o2));
      } else if (it.t === 'note') {
        const b = el.querySelector('.note-body'); b.focus();
      }
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  function select(inst, it, el) {
    if (selected && selected.el !== el) selected.el.classList.remove('selected');
    selected = { inst, item: it, el }; el.classList.add('selected');
  }
  function deselect() { if (selected) { selected.el.classList.remove('selected'); selected = null; } }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.item')) deselect(); });

  function addItem(pid, item, at) {
    const inst = forPid(pid)[0];
    item.id = uid();
    if (at) { item.x = at.x - item.w / 2; item.y = at.y - (item.h || item.w) / 2; }
    else if (inst) {
      const sc = inst.content.parentElement; // .pg-scroll
      const W = inst.W || 1;
      item.x = 0.5 - item.w / 2 + (Math.random() - 0.5) * 0.12;
      item.y = (sc.scrollTop + sc.clientHeight * 0.42) / W - (item.h || item.w) / 2;
    } else { item.x = 0.3; item.y = 0.3; }
    snap(pid);
    Store.rec(pid).items.push(item);
    Store.touch(pid);
    forPid(pid).forEach(renderItems);
    const i2 = forPid(pid)[0];
    if (i2) {
      const el = i2.layer.querySelector(`[data-id="${item.id}"]`);
      if (el) { select(i2, item, el); if (item.t === 'note') setTimeout(() => el.querySelector('.note-body').focus(), 50); }
    }
    listeners.change(pid);
  }
  function removeItem(pid, id) {
    snap(pid);
    const r = Store.rec(pid);
    r.items = r.items.filter(i => i.id !== id);
    Store.touch(pid); deselect();
    forPid(pid).forEach(renderItems);
    listeners.change(pid);
  }
  function deleteSelected() {
    if (!selected) return false;
    if (selected.el.contains(document.activeElement)) return false;
    removeItem(selected.inst.pid, selected.item.id); return true;
  }

  function setTool(t) {
    tool = t;
    document.documentElement.dataset.tool = t;
    deselect();
  }

  return {
    attach, prune, dropStatic, resize, refresh, undo, redo, canUndo, canRedo, addItem, deleteSelected, setTool,
    resizeAll: () => insts.forEach(resize),
    get tool() { return tool; },
    set color(c) { color = c; }, get color() { return color; },
    set size(s) { size = s; }, get size() { return size; },
    set onChange(fn) { listeners.change = fn; },
  };
})();
