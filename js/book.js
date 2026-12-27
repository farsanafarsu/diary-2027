/* =========================================================
   Book — layout, page rendering, field binding and
   realistic 3D page turning (click, corner-drag and swipe)
   ========================================================= */
'use strict';

const Book = (() => {
  const $ = id => document.getElementById(id);
  const book = $('book'), spread = $('spread'), sideL = $('sideL'), sideR = $('sideR');
  const leaf = $('leaf'), leafF = $('leafFront'), leafB = $('leafBack');

  let cur = 0, spreadMode = false, busy = false, active = 0;
  let pw = 400;
  const hooks = { pickImage: () => {}, navigated: () => {}, edited: () => {}, sound: () => {}, isBookmarked: () => false, lastText: () => {}, ready: () => false };

  const N = () => Diary.pages.length;
  const sOf = i => Math.ceil(i / 2);
  const sPages = s => [s === 0 ? null : 2 * s - 1, 2 * s < N() ? 2 * s : null];
  const lastSpread = () => sOf(N() - 1);

  /* ---------------- layout ---------------- */
  function layout() {
    if (busy) { clearTimeout(layout._t); layout._t = setTimeout(layout, 300); return; }
    const vv = window.visualViewport;
    const vw = Math.min(window.innerWidth, document.documentElement.clientWidth || 1e9, vv ? vv.width : 1e9);
    const vh = Math.min(window.innerHeight, vv ? vv.height : 1e9);
    const tb = document.querySelector('.toolbar').offsetHeight;
    const bb = document.querySelector('.bottombar').offsetHeight;
    const strip = $('tabstrip').offsetHeight;
    const was = spreadMode;
    spreadMode = vw >= 900 && vw / vh > 1.12;
    const availH = vh - tb - bb - strip - (vw < 600 ? 10 : 28);
    const tabsW = vw >= 600 ? 34 : 0;
    let ph;
    if (spreadMode) { pw = Math.min((vw - 2 * tabsW - 60) / 2, availH / 1.414); ph = pw * 1.414; }
    else { pw = Math.min(vw - tabsW * 1.2 - (vw < 600 ? 12 : 40), 660); ph = Math.min(availH, pw * 1.7); if (vw >= 600) ph = Math.min(ph, Math.max(pw * 1.3, availH)); }
    pw = Math.floor(pw); ph = Math.floor(ph);
    const r = document.documentElement.style;
    r.setProperty('--pw', pw + 'px');
    r.setProperty('--ph', ph + 'px');
    r.setProperty('--fs', Math.max(11, pw / 34).toFixed(2) + 'px');
    document.body.classList.toggle('spread-mode', spreadMode);
    document.body.classList.toggle('single-mode', !spreadMode);
    if (!hooks.ready()) return;
    if (was !== spreadMode || !sideR.firstChild) render();
    else { Ink.resizeAll(); autosizeAll(); }
    renderTabs();
  }

  /* ---------------- field binding ---------------- */
  function keyOf(el, p) {
    const pid = el.dataset.g ? 'global' : (el.dataset.p || p.id);
    return [pid, el.dataset.g || el.dataset.f];
  }
  function setVal(el, v) {
    const kind = el.dataset.kind;
    if (kind === 'choice') {
      el.dataset.val = v || '';
      el.querySelectorAll('[data-v]').forEach(b => { const on = b.dataset.v === v; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    } else if (kind === 'counter') {
      const n = parseInt(v) || 0;
      el.querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', +b.dataset.i < n));
      el.dataset.val = n;
    } else if (kind === 'photo') {
      el.style.backgroundImage = v ? `url("${v}")` : '';
      el.classList.toggle('has', !!v);
    } else if (kind === 'cycle') {
      el.dataset.val = v || '';
      el.textContent = el.classList.contains('px') ? '' : el.classList.contains('wl-water') ? (v ? v : '') : (v || '');
    } else if (el.type === 'checkbox') el.checked = !!v;
    else { el.value = v ?? ''; if (el.tagName === 'TEXTAREA') autosize(el); }
  }
  function autosize(el) {
    if (!el.isConnected || el.classList.contains('fill-fixed')) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  }
  function autosizeAll() { spread.querySelectorAll('textarea').forEach(autosize); }

  function commit(el, pid, f, v, p, root) {
    Store.setField(pid, f, v);
    setVal(el, v);
    sync(pid, f, el);
    hooks.edited(pid, f);
  }
  function sync(pid, f, src) {
    const key = pid + '|' + f;
    document.querySelectorAll(`[data-key="${CSS.escape(key)}"]`).forEach(o => { if (o !== src) setVal(o, Store.getField(pid, f)); });
    refreshComputed();
  }
  function refreshComputed() {
    spread.querySelectorAll('.page').forEach(pg => {
      const p = Diary.page(+pg.dataset.i); const t = p && Diary.types[p.type];
      if (t && t.after) t.after(pg.querySelector('.pg-content'), p);
    });
  }

  function bind(root, p, statik) {
    root.querySelectorAll('[data-f],[data-g]').forEach(el => {
      const [pid, f] = keyOf(el, p);
      el.dataset.key = pid + '|' + f;
      setVal(el, Store.getField(pid, f));
      if (statik) { if (el.matches('input,textarea')) el.readOnly = true; return; }
      const kind = el.dataset.kind;
      if (kind === 'choice') el.addEventListener('click', e => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        const v = Store.getField(pid, f) === b.dataset.v ? '' : b.dataset.v;
        commit(el, pid, f, v, p, root);
      });
      else if (kind === 'counter') el.addEventListener('click', e => {
        const b = e.target.closest('[data-i]'); if (!b) return;
        const i = +b.dataset.i, c = parseInt(Store.getField(pid, f)) || 0;
        const n = c === i + 1 ? i : i + 1;
        commit(el, pid, f, n || '', p, root);
      });
      else if (kind === 'cycle') el.addEventListener('click', () => {
        const opts = el.dataset.opts.split('|');
        const c = Store.getField(pid, f) || '';
        const n = opts[(Math.max(0, opts.indexOf(String(c))) + 1) % opts.length];
        commit(el, pid, f, n, p, root);
      });
      else if (kind === 'photo') {
        const pick = e => {
          if (e.target.closest('.ph-del')) { commit(el, pid, f, '', p, root); return; }
          hooks.pickImage(url => commit(el, pid, f, url, p, root), 1400);
        };
        el.addEventListener('click', pick);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e); } });
      }
      else if (el.type === 'checkbox') el.addEventListener('change', () => commit(el, pid, f, el.checked, p, root));
      else {
        el.addEventListener('input', () => {
          Store.setField(pid, f, el.value);
          if (el.tagName === 'TEXTAREA') autosize(el);
          sync(pid, f, el);
          hooks.edited(pid, f);
        });
        el.addEventListener('focus', () => hooks.lastText(el, pid));
      }
    });
  }

  /* ---------------- page elements ---------------- */
  function makePage(i, statik = false) {
    const p = Diary.page(i);
    const t = Diary.types[p.type];
    const pg = document.createElement('article');
    pg.className = `page pt-${p.type} ${t.cls || ''}`;
    pg.dataset.i = i; pg.dataset.pid = p.id;
    if (p.m != null) pg.style.setProperty('--mc', Diary.COLORS[p.m]);
    const isCover = p.type === 'cover' || p.type === 'backcover';
    pg.innerHTML = `<div class="pg-scroll"><div class="pg-content">${Diary.renderPage(p)}</div></div>` +
      (isCover || p.type === 'endpaper' ? '' : `<div class="pg-num">${i}</div>`) +
      `<div class="ribbon" aria-hidden="true"></div>` +
      (statik ? '' : `<button class="corner next b" data-dir="next" aria-label="Next page"></button><button class="corner next t" data-dir="next" tabindex="-1" aria-hidden="true"></button><button class="corner prev b" data-dir="prev" aria-label="Previous page"></button><button class="corner prev t" data-dir="prev" tabindex="-1" aria-hidden="true"></button>`);
    pg.classList.toggle('bookmarked', hooks.isBookmarked(p.id));
    const content = pg.querySelector('.pg-content');
    bind(content, p, statik);
    if (!isCover && p.type !== 'endpaper') Ink.attach(content, p.id, { static: statik });
    if (t.after) t.after(content, p);
    return pg;
  }
  function blank(cls = '') { const d = document.createElement('div'); d.className = 'page blank ' + cls; return d; }

  function put(side, el) { side.textContent = ''; if (el) side.appendChild(el); }

  function render() {
    if (cur >= N()) cur = N() - 1;
    leaf.hidden = true;
    if (spreadMode) {
      const [l, r] = sPages(sOf(cur));
      put(sideL, l != null ? makePage(l) : null);
      put(sideR, r != null ? makePage(r) : null);
      active = (cur === l || cur === r) ? cur : (r ?? l);
    } else {
      put(sideL, null);
      put(sideR, makePage(cur));
      active = cur;
    }
    settle();
  }
  function settle() {
    Ink.prune();
    requestAnimationFrame(() => { autosizeAll(); Ink.resizeAll(); });
    updateClosed();
    renderTabs();
    hooks.navigated();
  }
  function updateClosed() {
    const s = sOf(cur);
    book.classList.toggle('closed-front', spreadMode && s === 0);
    book.classList.toggle('closed-back', spreadMode && s === lastSpread() && sPages(s)[1] == null);
    book.classList.toggle('on-cover', !spreadMode && (Diary.page(cur).type === 'cover' || Diary.page(cur).type === 'backcover'));
  }

  /* ---------------- flipping ---------------- */
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let flipCtx = null;

  function canGo(dir) {
    if (spreadMode) { const s = sOf(cur); return dir === 'next' ? s < lastSpread() : s > 0; }
    return dir === 'next' ? cur < N() - 1 : cur > 0;
  }

  function setup(dir, target) {
    // target: destination page index (optional)
    const s = sOf(cur);
    leaf.hidden = false;
    leafF.textContent = ''; leafB.textContent = '';
    spread.classList.add('flipping');
    let ctx;
    if (spreadMode) {
      const t = target != null ? sOf(target) : (dir === 'next' ? s + 1 : s - 1);
      const [L0, R0] = sPages(s), [L1, R1] = sPages(t);
      if (dir === 'next') {
        const oldR = sideR.firstChild;
        if (oldR) leafF.appendChild(oldR);
        put(sideR, R1 != null ? makePage(R1) : null);
        leafB.appendChild(L1 != null ? makePage(L1) : blank());
        ctx = { dir, from: 0, to: -180, newCur: target ?? (R1 ?? L1), t };
      } else {
        const oldL = sideL.firstChild;
        if (oldL) leafB.appendChild(oldL);
        put(sideL, L1 != null ? makePage(L1) : null);
        leafF.appendChild(R1 != null ? makePage(R1) : blank());
        ctx = { dir, from: -180, to: 0, newCur: target ?? (L1 ?? R1), t };
      }
      // opening / closing the cover recentres the book
      book.classList.remove('closed-front', 'closed-back');
      if (t === 0) book.classList.add('closed-front');
      if (t === lastSpread() && sPages(t)[1] == null) book.classList.add('closed-back');
    } else {
      const t = target ?? (dir === 'next' ? cur + 1 : cur - 1);
      if (dir === 'next') {
        const old = sideR.firstChild;
        if (old) leafF.appendChild(old);
        put(sideR, makePage(t));
        leafB.appendChild(blank('backside'));
        ctx = { dir, from: 0, to: -180, newCur: t };
      } else {
        leafF.appendChild(makePage(t));
        leafB.appendChild(blank('backside'));
        ctx = { dir, from: -180, to: 0, newCur: t };
      }
      book.classList.toggle('on-cover', Diary.page(t).type === 'cover' || Diary.page(t).type === 'backcover');
    }
    leaf.classList.toggle('cover-leaf', !!leaf.querySelector('.cover-page'));
    requestAnimationFrame(() => Ink.resizeAll());
    flipCtx = ctx;
    setAngle(ctx.from);
    return ctx;
  }

  function setAngle(a) {
    const p = Math.abs(a) / 180;              // 0 → 1 across the turn
    leaf.style.transform = `rotateY(${a}deg)`;
    spread.style.setProperty('--fp', p.toFixed(3));
    spread.style.setProperty('--fs1', Math.sin(p * Math.PI).toFixed(3));
    flipCtx && (flipCtx.angle = a);
  }

  function animateTo(to, dur, done) {
    const from = flipCtx.angle;
    const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      setAngle(from + (to - from) * ease(k));
      if (k < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  }

  function finish(completed) {
    const ctx = flipCtx;
    if (completed) {
      if (spreadMode) {
        if (ctx.dir === 'next') { const nl = leafB.firstChild; put(sideL, nl && !nl.classList.contains('blank') ? nl : null); }
        else { const nr = leafF.firstChild; put(sideR, nr && !nr.classList.contains('blank') ? nr : null); }
      } else if (ctx.dir === 'prev') put(sideR, leafF.firstChild);
      cur = ctx.newCur;
      active = cur;
    } else {
      // revert: move original page back
      if (spreadMode) {
        if (ctx.dir === 'next') { const o = leafF.firstChild; put(sideR, o); }
        else { const o = leafB.firstChild; put(sideL, o); }
      } else if (ctx.dir === 'next') put(sideR, leafF.firstChild);
    }
    leafF.textContent = ''; leafB.textContent = '';
    leaf.hidden = true;
    leaf.style.transform = '';
    spread.classList.remove('flipping');
    flipCtx = null; busy = false;
    settle();
    try { localStorage.setItem('d27-last', Diary.page(cur).id); } catch {}
  }

  function flip(dir, target) {
    if (busy || !canGo(dir)) return false;
    busy = true;
    document.activeElement && document.activeElement.blur && spread.contains(document.activeElement) && document.activeElement.blur();
    setup(dir, target);
    hooks.sound();
    animateTo(flipCtx.to, spreadMode ? 850 : 650, () => finish(true));
    return true;
  }

  function goTo(i, animate = true) {
    if (i == null || i < 0 || i >= N() || busy) return;
    const same = spreadMode ? sOf(i) === sOf(cur) : i === cur;
    if (same) { active = i; cur = i; hooks.navigated(); scrollActiveTop(); return; }
    if (!animate) { cur = i; active = i; render(); try { localStorage.setItem('d27-last', Diary.page(cur).id); } catch {} return; }
    flip(i > cur ? 'next' : 'prev', i);
  }
  function scrollActiveTop() { const pg = spread.querySelector(`.page[data-i="${active}"] .pg-scroll`); if (pg) pg.scrollTo({ top: 0, behavior: 'smooth' }); }

  /* ---------------- gestures ---------------- */
  let g = null;
  spread.addEventListener('pointerdown', e => {
    if (busy || e.button > 0) return;
    const t = e.target;
    const pageEl = t.closest('.page'); if (pageEl && pageEl.dataset.i) active = +pageEl.dataset.i, hooks.navigated(true);
    const corner = t.closest('.corner');
    if (!corner) {
      if (t.closest('.item')) return;
      if (t.classList.contains('ink') && Ink.tool !== 'type') return;
      const inter = t.closest('input,textarea,select,button,a,[contenteditable="true"],.photo,label');
      if (inter && e.pointerType === 'mouse') return;
    }
    g = { x: e.clientX, y: e.clientY, id: e.pointerId, corner: corner && corner.dataset.dir, started: false, t: performance.now(), type: e.pointerType };
  });
  spread.addEventListener('click', e => {
    const c = e.target.closest('.corner');
    if (c) { e.preventDefault(); if (e.detail === 0) flip(c.dataset.dir); } // keyboard activation
  });

  window.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.started) {
      const thr = g.corner ? 6 : (g.type === 'mouse' ? 14 : 22);
      if (Math.abs(dx) < thr || Math.abs(dx) < Math.abs(dy) * 1.4) { if (Math.abs(dy) > 30 && !g.corner) g = null; return; }
      const dir = dx < 0 ? 'next' : 'prev';
      if (busy || !canGo(dir)) { g = null; return; }
      busy = true; g.started = true; g.dir = dir;
      if (document.activeElement && spread.contains(document.activeElement)) document.activeElement.blur();
      setup(dir);
      try { spread.setPointerCapture(e.pointerId); } catch {}
    }
    const span = spreadMode ? pw * 1.7 : pw * 1.15;
    let p = Math.min(1, Math.max(0, (g.dir === 'next' ? -dx : dx) / span));
    g.p = p; g.lastX = e.clientX; g.lastT = performance.now();
    const a = g.dir === 'next' ? -180 * p : -180 + 180 * p;
    setAngle(a);
    e.preventDefault();
  }, { passive: false });

  function endGesture(e, cancelled) {
    if (!g || e.pointerId !== g.id) return;
    const G = g; g = null;
    if (!G.started) {
      if (G.corner && !cancelled) flip(G.corner);
      return;
    }
    const dt = performance.now() - G.t;
    const vel = Math.abs(e.clientX - G.x) / Math.max(dt, 1);
    const done = !cancelled && (G.p > 0.28 || (vel > 0.6 && G.p > 0.08));
    const target = done ? flipCtx.to : flipCtx.from;
    if (done) hooks.sound();
    animateTo(target, 480 * Math.max(0.35, done ? 1 - G.p : G.p), () => finish(done));
  }
  window.addEventListener('pointerup', e => endGesture(e, false));
  window.addEventListener('pointercancel', e => endGesture(e, true));

  /* ---------------- tabs ---------------- */
  const TABS = [{ l: '★', title: 'Start', id: 'year', sec: 'Start' }]
    .concat(Diary.MONTHS.map((M, m) => ({ l: Diary.MON3[m], title: M, id: `m${m}-cal`, sec: M, m })))
    .concat([{ l: '♡', title: 'Memories & notes', id: 'memories-1', sec: 'End' }]);

  function renderTabs() {
    const p = Diary.page(cur); if (!p) return;
    const curIdx = TABS.findIndex(t => t.sec === p.section);
    const mk = (t, k) => {
      const b = document.createElement('button');
      b.className = 'tab'; b.type = 'button';
      b.textContent = t.l; b.title = t.title;
      if (t.m != null) b.style.setProperty('--mc', Diary.COLORS[t.m]);
      if (k === curIdx) b.classList.add('current'), b.setAttribute('aria-current', 'true');
      b.style.setProperty('--k', k);
      b.addEventListener('click', () => goTo(Diary.indexOf(t.id)));
      return b;
    };
    const R = $('tabsRight'), L = $('tabsLeft'), S = $('tabstrip');
    R.textContent = L.textContent = S.textContent = '';
    const s = sOf(cur);
    const closed = spreadMode && (s === 0 || (s === lastSpread() && sPages(s)[1] == null));
    TABS.forEach((t, k) => {
      // tabs of sections already passed move to the left edge in the open-book view
      if (spreadMode && !closed && k < curIdx) L.appendChild(mk(t, k)); else R.appendChild(mk(t, k));
      S.appendChild(mk(t, k));
    });
    R.style.setProperty('--n', TABS.length); L.style.setProperty('--n', TABS.length);
    const c = S.querySelector('.current'); if (c) c.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function refreshRibbons() {
    spread.querySelectorAll('.page[data-pid]').forEach(pg => pg.classList.toggle('bookmarked', hooks.isBookmarked(pg.dataset.pid)));
  }

  window.addEventListener('resize', () => { clearTimeout(layout._t); layout._t = setTimeout(layout, 120); });

  return {
    layout, render, flip, goTo, makePage, refreshRibbons, refreshComputed, autosizeAll, sync,
    next: () => flip('next'), prev: () => flip('prev'),
    get cur() { return cur; }, set cur(v) { cur = v; },
    get active() { return active; },
    get spreadMode() { return spreadMode; },
    get busy() { return busy; },
    visible() { return spreadMode ? sPages(sOf(cur)).filter(x => x != null) : [cur]; },
    hooks,
  };
})();
