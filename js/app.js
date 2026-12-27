/* =========================================================
   App — toolbar, panels, search, bookmarks, PIN lock,
   export, backup, stickers, sound and PWA wiring
   ========================================================= */
'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const esc = Diary.esc;
  const SETTINGS_KEY = 'd27-settings';
  const defaults = { theme: 'auto', sound: true, cover: 'rose', binding: 'spiral', font: 'hand', currency: guessCurrency() };
  let S = { ...defaults, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')) };
  const saveSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(S));

  const COVERS = { rose: ['#c99a9e', 'Rosé'], sage: ['#94ab98', 'Sage'], lavender: ['#a497c2', 'Lavender'], sky: ['#8fb0cf', 'Powder blue'], navy: ['#2f3b58', 'Midnight'], tan: ['#a9805e', 'Tan leather'] };
  const INK_COLORS = ['#2f3a56', '#1f1f1f', '#8a5a44', '#c0506e', '#e58a6b', '#d9a441', '#5f9e6e', '#4f86c6', '#8f6cc4', '#ffffff'];
  const HL_COLORS = ['#ffe066', '#ffb3c7', '#b5ead7', '#a0c4ff', '#ffc898', '#d7b8ff'];
  const NOTE_COLORS = ['#fff3a8', '#ffd6e0', '#d4f3e3', '#d6e6ff', '#ffe2c2', '#e9dcff'];

  function guessCurrency() {
    const l = (navigator.language || 'en-US');
    const map = { IN: '₹', GB: '£', US: '$', CA: '$', AU: '$', NZ: '$', JP: '¥', CN: '¥', KR: '₩', AE: 'AED ', SA: 'SAR ', ZA: 'R', BR: 'R$', MY: 'RM', SG: '$', PH: '₱', NG: '₦', PK: '₨', LK: 'Rs', BD: '৳' };
    const region = l.split('-')[1];
    if (map[region]) return map[region];
    if (/^(de|fr|es|it|nl|pt|fi|el|ga|sk|sl|et|lv|lt)/.test(l)) return '€';
    return '$';
  }

  /* ============ toast & status ============ */
  let toastT;
  function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
  Store.onStatus = s => { const el = $('saveInd'); el.textContent = s === 'saving' ? 'Saving…' : s === 'error' ? 'Save failed' : 'Saved ✓'; el.dataset.s = s; };

  /* ============ theme & appearance ============ */
  const mq = matchMedia('(prefers-color-scheme: dark)');
  function applyAppearance() {
    const dark = S.theme === 'dark' || (S.theme === 'auto' && mq.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('themeIcon').textContent = dark ? '☀' : '☾';
    document.documentElement.style.setProperty('--cover', (COVERS[S.cover] || COVERS.rose)[0]);
    document.querySelector('meta[name="theme-color"]').content = dark ? '#1d1b22' : (COVERS[S.cover] || COVERS.rose)[0];
    document.body.classList.toggle('binding-spiral', S.binding === 'spiral');
    document.body.classList.toggle('binding-book', S.binding === 'book');
    document.documentElement.dataset.font = S.font;
    $('soundIcon').textContent = S.sound ? '♪' : '♪̸';
    $('soundIcon').parentElement.classList.toggle('off', !S.sound);
    Diary.currency = S.currency || '$';
    document.querySelectorAll('.cur').forEach(c => c.textContent = '(' + Diary.currency.trim() + ')');
  }
  mq.addEventListener('change', applyAppearance);

  /* ============ sound ============ */
  let actx;
  function flipSound() {
    if (!S.sound) return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const dur = 0.42, sr = actx.sampleRate;
      const buf = actx.createBuffer(1, sr * dur, sr), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) { const t = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(Math.PI * t), 1.6) * (0.6 + 0.4 * Math.sin(t * 38)); }
      const src = actx.createBufferSource(); src.buffer = buf;
      const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(2600, actx.currentTime); bp.frequency.exponentialRampToValueAtTime(700, actx.currentTime + dur);
      const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
      const gn = actx.createGain(); gn.gain.value = 0.22;
      src.connect(bp).connect(hp).connect(gn).connect(actx.destination);
      src.start();
    } catch {}
  }

  /* ============ meta: bookmarks & extra pages ============ */
  const meta = () => Store.rec('meta').f;
  const bookmarks = () => meta().bookmarks || [];
  const isBookmarked = id => bookmarks().includes(id);
  function toggleBookmark(id) {
    const b = bookmarks().slice();
    const i = b.indexOf(id);
    if (i >= 0) b.splice(i, 1); else b.push(id);
    Store.setField('meta', 'bookmarks', b.length ? b : '');
    Book.refreshRibbons(); updateIndicator(); renderBookmarks();
    toast(i >= 0 ? 'Bookmark removed' : 'Page bookmarked');
  }

  /* ============ image picking ============ */
  let pickCb = null, pickMax = 1400;
  function pickImage(cb, max = 1400) { pickCb = cb; pickMax = max; $('imageFile').value = ''; $('imageFile').click(); }
  $('imageFile').addEventListener('change', async e => {
    const file = e.target.files[0]; if (!file || !pickCb) return;
    try { const url = await downscale(file, pickMax); pickCb(url); }
    catch { toast('Could not read that image'); }
    pickCb = null;
  });
  function downscale(file, max) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const im = new Image();
        im.onload = () => {
          const k = Math.min(1, max / Math.max(im.width, im.height));
          const c = document.createElement('canvas');
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          const alpha = /png|gif|webp|svg/.test(file.type);
          res(c.toDataURL(alpha ? 'image/png' : 'image/jpeg', 0.86));
        };
        im.onerror = rej; im.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }

  /* ============ inserting items ============ */
  function targetPid() {
    const p = Diary.page(Book.active);
    if (!p || ['cover', 'backcover', 'endpaper'].includes(p.type)) { toast('Open a diary page to add this'); return null; }
    return p.id;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function insert(kind, pid, at) {
    pid ||= targetPid(); if (!pid) return;
    if (kind === 'image') pickImage(src => { Ink.setTool('type'); syncToolUI(); Ink.addItem(pid, { t: 'img', w: 0.42, h: 0.32, src, r: Math.round(rnd(-4, 4)), frame: true }, at); }, 1200);
    else if (kind === 'note') { Ink.setTool('type'); syncToolUI(); Ink.addItem(pid, { t: 'note', w: 0.36, h: 0.36, c: NOTE_COLORS[Math.floor(Math.random() * NOTE_COLORS.length)], txt: '', r: Math.round(rnd(-3, 3)) }, at); }
    else if (kind === 'sticker') openStickers(pid, at);
  }

  /* ============ stickers ============ */
  const STK = {
    'Emoji': ['❤️', '💕', '💖', '🌸', '🌷', '🌻', '🌼', '🌿', '🍀', '🍂', '🍁', '☀️', '🌙', '⭐', '✨', '🌈', '☁️', '❄️', '🔥', '🎉', '🎂', '🎁', '🎈', '🎀', '📚', '✏️', '📌', '📷', '🎵', '🎧', '☕', '🍵', '🍰', '🍓', '🍉', '🍕', '🥑', '🧁', '🏖️', '✈️', '🚲', '🏃', '🧘', '💪', '💤', '🐶', '🐱', '🦋', '🐝', '🌍', '🏡', '💼', '💡', '💰', '✅', '⚠️', '😊', '😍', '🥰', '😎', '🤩', '😴', '🥳', '😭', '🙏', '👏', '💯'],
    'Washi tape': [0, 1, 2, 3].flatMap(v => ['#f3b4c4', '#a9c8ea', '#b4dfc4', '#f6d593', '#c8b6ea', '#f5a99f'].map(c => ({ washi: 1, c, v }))),
    'Labels': [['Today', '#f3b4c4'], ['Yay!', '#f6d593'], ['Love', '#f5a99f'], ['Remember', '#a9c8ea'], ['Important', '#e9a97f'], ['Goals', '#b4dfc4'], ['Me time', '#c8b6ea'], ['Birthday', '#f3b4c4'], ['Holiday', '#9ed6d4'], ['Thank you', '#c3d79b'], ['Self-care', '#f2c58a'], ['Dream big', '#b8a8cf'], ['Done!', '#b4dfc4'], ['Date night', '#f5a99f'], ['Payday', '#f6d593'], ['Workout', '#a9c8ea']].map(([txt, c]) => ({ label: 1, txt, c })),
  };
  let stkTab = 'Emoji', stkTarget = null;
  function openStickers(pid, at) {
    stkTarget = { pid, at };
    const tabs = $('stickerTabs');
    tabs.innerHTML = Object.keys(STK).map(k => `<button type="button" class="${k === stkTab ? 'on' : ''}" data-k="${k}">${k}</button>`).join('');
    renderStickerGrid();
    openSheet();
  }
  function renderStickerGrid() {
    $('stickerGrid').innerHTML = STK[stkTab].map((s, i) => {
      if (typeof s === 'string') return `<button type="button" class="stk" data-i="${i}">${s}</button>`;
      if (s.washi) return `<button type="button" class="stk washi-prev washi-${s.v}" style="--wc:${s.c}" data-i="${i}" aria-label="Washi tape"></button>`;
      return `<button type="button" class="stk label-prev" style="--wc:${s.c}" data-i="${i}">${esc(s.txt)}</button>`;
    }).join('');
    $('stickerGrid').classList.toggle('wide', stkTab !== 'Emoji');
  }
  $('stickerTabs').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; stkTab = b.dataset.k; openStickers(stkTarget.pid, stkTarget.at); });
  $('stickerGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b || !stkTarget) return;
    const s = STK[stkTab][+b.dataset.i];
    let item;
    if (typeof s === 'string') item = { t: 'emoji', txt: s, w: 0.12, r: Math.round(rnd(-10, 10)) };
    else if (s.washi) item = { t: 'washi', c: s.c, v: s.v, w: 0.34, h: 0.07, r: Math.round(rnd(-8, 8)) };
    else item = { t: 'label', txt: s.txt, c: s.c, w: 0.26, h: 0.07, r: Math.round(rnd(-5, 5)) };
    Ink.setTool('type'); syncToolUI();
    Ink.addItem(stkTarget.pid, item, stkTarget.at);
    closeAll();
  });

  /* ============ panels & modals ============ */
  function closeAll() {
    document.querySelectorAll('.panel, .modal, .sheet').forEach(p => p.hidden = true);
    $('scrim').hidden = true;
  }
  function openPanel(id) { closeAll(); $(id).hidden = false; $('scrim').hidden = false; }
  function openSheet() { closeAll(); $('stickerSheet').hidden = false; $('scrim').hidden = false; }
  $('scrim').addEventListener('click', closeAll);
  document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeAll(); });

  function confirmBox(title, text, yes = 'Yes') {
    return new Promise(res => {
      openPanel('mConfirm');
      $('confTitle').textContent = title; $('confText').textContent = text; $('confYes').textContent = yes;
      const done = v => { $('confYes').onclick = null; obs.disconnect(); closeAll(); res(v); };
      $('confYes').onclick = () => done(true);
      const obs = new MutationObserver(() => { if ($('mConfirm').hidden) { obs.disconnect(); res(false); } });
      obs.observe($('mConfirm'), { attributes: true, attributeFilter: ['hidden'] });
    });
  }

  /* ============ contents ============ */
  function renderContents() {
    const P = Diary.pages;
    const item = p => `<li><a data-go="${p.id}">${esc(p.title)}</a>${p.extra ? `<button class="mini-x" data-del="${p.id}" title="Remove page">×</button>` : ''}</li>`;
    let h = `<h3>Beginning</h3><ul class="toc">${P.filter(p => p.section === 'Start').map(item).join('')}</ul>`;
    Diary.MONTHS.forEach((M, m) => {
      const pages = P.filter(p => p.section === M && p.type !== 'day');
      const off = (new Date(Diary.Y, m, 1).getDay() + 6) % 7;
      let cal = '<div class="toc-cal">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span class="dw">${d}</span>`).join('') + '<span></span>'.repeat(off);
      for (let d = 1; d <= Diary.dim(m); d++) cal += `<a data-go="${Diary.dayId(m, d)}">${d}</a>`;
      cal += '</div>';
      h += `<details class="toc-m" style="--mc:${Diary.COLORS[m]}"><summary><span class="dot"></span>${M}</summary>${cal}<ul class="toc">${pages.map(item).join('')}</ul></details>`;
    });
    h += `<h3>End of the year</h3><ul class="toc">${P.filter(p => p.section === 'End' && p.type !== 'endpaper').map(item).join('')}</ul>
      <div class="btns"><button class="btn" data-add="lined">+ Lined page</button><button class="btn" data-add="dotted">+ Dotted page</button></div>`;
    $('contentsBody').innerHTML = h;
  }
  $('contentsBody').addEventListener('click', async e => {
    const a = e.target.closest('[data-add]'); if (a) { addExtra(a.dataset.add); return; }
    const d = e.target.closest('[data-del]');
    if (d) {
      if (!await confirmBox('Remove this page?', 'Its notes and drawings will be deleted.', 'Remove')) return;
      const x = (meta().extra || []).filter(p => p.id !== d.dataset.del);
      Store.setField('meta', 'extra', x.length ? x : '');
      Store.remove(d.dataset.del);
      rebuild(); renderContents(); openPanel('pContents');
    }
  });
  function rebuild() {
    const id = Diary.page(Book.cur)?.id;
    Diary.build(meta().extra || []);
    Book.cur = Diary.indexOf(id) ?? Math.min(Book.cur, Diary.pages.length - 1);
    Book.render();
  }
  function addExtra(type) {
    const x = (meta().extra || []).slice();
    const id = 'x-' + Date.now().toString(36);
    x.push({ id, type });
    Store.setField('meta', 'extra', x);
    rebuild(); renderContents(); closeAll();
    setTimeout(() => Book.goTo(Diary.indexOf(id)), 60);
    toast('New notes page added');
  }

  /* ============ navigation helpers ============ */
  function go(id) { const i = Diary.indexOf(id); if (i != null) { closeAll(); Book.goTo(i); } }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go]');
    if (a && !e.defaultPrevented) { e.preventDefault(); go(a.dataset.go); }
    const ins = e.target.closest('[data-insert]');
    if (ins) {
      const pg = ins.closest('.page'); const content = pg && pg.querySelector('.pg-content');
      if (!content) return;
      const cr = content.getBoundingClientRect(), zr = ins.closest('.box').getBoundingClientRect();
      const at = { x: 0.5 + rnd(-0.15, 0.15), y: (zr.top - cr.top) / cr.width + 0.13 };
      insert(ins.dataset.insert, pg.dataset.pid, at);
    }
  });

  function goToday() {
    const now = new Date();
    let m = now.getMonth(), d = now.getDate();
    if (now.getFullYear() < Diary.Y) { m = 0; d = 1; toast('2027 hasn’t begun yet — here is 1 January ✨'); }
    else if (now.getFullYear() > Diary.Y) { m = 11; d = 31; toast('2027 has ended — here is 31 December'); }
    go(Diary.dayId(m, d));
  }

  function updateIndicator() {
    const p = Diary.page(Book.active) || Diary.page(Book.cur);
    if (!p) return;
    const vis = Book.visible();
    const nums = vis.map(i => i === 0 ? 'Cover' : i === Diary.pages.length - 1 ? 'Back' : i).join('–');
    $('pageInd').innerHTML = `<b>${esc(p.type === 'day' ? p.title.replace(` ${Diary.Y}`, '') : p.title)}</b><span>${nums} / ${Diary.pages.length - 1}</span>`;
    $('bmBtn').classList.toggle('on', isBookmarked(p.id));
    $('prevBtn').disabled = Book.cur === 0;
    $('nextBtn').disabled = Book.visible().includes(Diary.pages.length - 1);
    document.querySelectorAll('.page.active-page').forEach(x => x.classList.remove('active-page'));
    const ap = document.querySelector(`#spread > .side .page[data-i="${Book.active}"]`);
    if (ap && Book.spreadMode) ap.classList.add('active-page');
  }

  /* ============ toolbar ============ */
  function buildSwatches() {
    const list = Ink.tool === 'hl' ? HL_COLORS : INK_COLORS;
    if (!list.includes(Ink.color)) Ink.color = list[0];
    $('swatches').innerHTML = list.map(c => `<button type="button" class="sw${c === Ink.color ? ' on' : ''}" style="--c:${c}" data-c="${c}" aria-label="Colour ${c}"></button>`).join('') +
      `<label class="sw custom" title="Custom colour"><input type="color" id="customColor" value="${Ink.color}"></label>`;
    $('customColor').addEventListener('input', e => { Ink.color = e.target.value; syncToolUI(); });
  }
  $('swatches').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; Ink.color = b.dataset.c; syncToolUI(); if (Ink.tool === 'type' || Ink.tool === 'eraser') { Ink.setTool('pen'); syncToolUI(); } });
  function syncToolUI() {
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === Ink.tool));
    buildSwatches();
    const dot = $('sizeDot'); const s = +$('sizeRange').value;
    dot.style.width = dot.style.height = (4 + s * 1.6) + 'px';
    dot.style.background = Ink.tool === 'eraser' ? 'transparent' : Ink.color;
    document.body.classList.toggle('drawing', Ink.tool !== 'type');
  }
  document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => { Ink.setTool(b.dataset.tool); syncToolUI(); }));
  $('sizeRange').addEventListener('input', e => { Ink.size = +e.target.value; syncToolUI(); });

  // text vs ink undo tracking
  let lastText = null, lastKind = null;
  Book.hooks.lastText = (el, pid) => { lastText = { el, pid }; };
  let editCount = 0;
  Book.hooks.edited = (pid, f, kind) => {
    if (++editCount % 10 === 1) { localStorage.setItem('d27-edits', +(localStorage.getItem('d27-edits') || 0) + 1); if (editCount === 1) protectStorage(); }
    lastKind = 'field'; if (lastText && lastText.el.dataset.key === pid + '|' + f) lastKind = 'text'; };
  Ink.onChange = () => { lastKind = 'ink'; };
  function doUndo(redo) {
    if (lastKind === 'text' && lastText && lastText.el.isConnected) {
      lastText.el.focus();
      if (document.execCommand(redo ? 'redo' : 'undo')) return;
    }
    const pids = [Diary.page(Book.active)?.id, ...Book.visible().map(i => Diary.page(i).id)];
    for (const pid of pids) if (pid && (redo ? Ink.redo(pid) : Ink.undo(pid))) return;
    toast(redo ? 'Nothing to redo' : 'Nothing to undo', 1400);
  }

  const actions = {
    contents: () => { renderContents(); openPanel('pContents'); const cur = Diary.page(Book.cur); const det = [...document.querySelectorAll('.toc-m')][cur.m]; if (det) det.open = true; },
    search: () => { openPanel('pSearch'); setTimeout(() => $('searchInput').focus(), 50); },
    bookmarks: () => { renderBookmarks(); openPanel('pBookmarks'); },
    today: goToday,
    undo: () => doUndo(false),
    redo: () => doUndo(true),
    image: () => insert('image'),
    sticker: () => insert('sticker'),
    note: () => insert('note'),
    bookmark: () => { const p = Diary.page(Book.active); if (p) toggleBookmark(p.id); },
    theme: () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applyAppearance(); $('setTheme').value = S.theme; },
    sound: () => { S.sound = !S.sound; saveSettings(); applyAppearance(); $('setSound').checked = S.sound; toast(S.sound ? 'Page sounds on' : 'Page sounds off', 1200); if (S.sound) flipSound(); },
    export: () => openPanel('mExport'),
    settings: () => { fillSettings(); openPanel('pSettings'); },
  };
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => actions[b.dataset.act]()));
  $('prevBtn').addEventListener('click', () => Book.prev());
  $('nextBtn').addEventListener('click', () => Book.next());
  $('pageInd').addEventListener('click', () => {
    const p = Diary.page(Book.active);
    if (p && p.type === 'day') $('gotoDate').value = `${Diary.Y}-${String(p.m + 1).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
    $('gotoPage').max = Diary.pages.length - 1; $('gotoPage').value = Book.active;
    openPanel('mGoto');
  });
  $('gotoGo').addEventListener('click', () => {
    const pg = parseInt($('gotoPage').value);
    const v = $('gotoDate').value;
    const curPg = Book.active;
    if (!isNaN(pg) && pg !== curPg && pg >= 0 && pg < Diary.pages.length) { closeAll(); Book.goTo(pg); return; }
    if (v) { const [, mm, dd] = v.split('-').map(Number); go(Diary.dayId(mm - 1, dd)); }
  });
  $('gotoDate').addEventListener('change', () => { $('gotoPage').value = Book.active; });

  /* ============ keyboard ============ */
  document.addEventListener('keydown', e => {
    const typing = e.target.closest && e.target.closest('input,textarea,select,[contenteditable="true"]');
    if (e.key === 'Escape') { closeAll(); return; }
    if (!$('lock').hidden) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !typing && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); doUndo(e.shiftKey); return; }
    if (mod && !typing && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); doUndo(true); return; }
    if (mod && e.key === 'f') { e.preventDefault(); actions.search(); return; }
    if (typing || mod || e.altKey) return;
    if (!document.querySelector('.panel:not([hidden]), .modal:not([hidden])')) {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); Book.next(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); Book.prev(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (Ink.deleteSelected()) e.preventDefault(); }
      else {
        const t = { v: 'type', p: 'pen', n: 'pencil', h: 'hl', e: 'eraser' }[e.key.toLowerCase()];
        if (t) { Ink.setTool(t); syncToolUI(); }
        if (e.key.toLowerCase() === 't') goToday();
        if (e.key.toLowerCase() === 'b') actions.bookmark();
      }
    }
  });

  /* ============ search ============ */
  let sT;
  $('searchInput').addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(runSearch, 160); });
  function runSearch() {
    const q = $('searchInput').value.trim().toLowerCase();
    const box = $('searchResults');
    if (q.length < 2) { box.innerHTML = '<p class="hint">Type at least two letters.</p>'; return; }
    const res = [];
    const hl = (txt) => {
      const i = txt.toLowerCase().indexOf(q);
      const a = Math.max(0, i - 40);
      const s = (a ? '…' : '') + txt.slice(a, i + q.length + 60);
      const j = s.toLowerCase().indexOf(q);
      return esc(s.slice(0, j)) + '<mark>' + esc(s.slice(j, j + q.length)) + '</mark>' + esc(s.slice(j + q.length));
    };
    Diary.pages.forEach(p => { if (p.title.toLowerCase().includes(q)) res.push({ i: p.i, p, snip: '<i>Page</i>' }); });
    for (const [id, r] of Store.entries()) {
      const i = Diary.indexOf(id); if (i == null) continue;
      const texts = Object.values(r.f || {}).filter(v => typeof v === 'string' && !v.startsWith('data:'));
      (r.items || []).forEach(it => it.txt && texts.push(it.txt));
      for (const t of texts) if (t.toLowerCase().includes(q)) { res.push({ i, p: Diary.page(i), snip: hl(t) }); break; }
    }
    res.sort((a, b) => a.i - b.i);
    box.innerHTML = res.length ? res.slice(0, 200).map(r => `<a class="res" data-go="${r.p.id}" style="--mc:${r.p.m != null ? Diary.COLORS[r.p.m] : 'var(--gold)'}"><b>${esc(r.p.title)}</b><span>${r.snip}</span></a>`).join('')
      : '<p class="hint">No matches yet.</p>';
  }

  function renderBookmarks() {
    const b = bookmarks();
    $('bookmarkList').innerHTML = b.length ? b.map(id => { const i = Diary.indexOf(id); if (i == null) return ''; const p = Diary.page(i); return `<div class="res-row"><a class="res" data-go="${id}" style="--mc:${p.m != null ? Diary.COLORS[p.m] : 'var(--gold)'}"><b>${esc(p.title)}</b><span>Page ${i}</span></a><button class="mini-x" data-unbm="${id}" aria-label="Remove bookmark">×</button></div>`; }).join('')
      : '<p class="hint">No bookmarks yet. Tap 🔖 on any page to save it here.</p>';
  }
  $('bookmarkList').addEventListener('click', e => { const x = e.target.closest('[data-unbm]'); if (x) toggleBookmark(x.dataset.unbm); });

  /* ============ settings ============ */
  function fillSettings() {
    $('setName').value = Store.getField('global', 'name') || '';
    $('setBinding').value = S.binding; $('setFont').value = S.font; $('setTheme').value = S.theme;
    $('setCurrency').value = S.currency; $('setSound').checked = S.sound;
    $('coverOpts').innerHTML = Object.entries(COVERS).map(([k, [c, n]]) => `<button type="button" class="cv${k === S.cover ? ' on' : ''}" style="--c:${c}" data-cv="${k}" title="${n}" aria-label="${n}"></button>`).join('');
    const pin = Store.hasPin();
    $('pinStatus').textContent = pin ? '🔒 PIN protection is on. Your entries are encrypted.' : 'No PIN set — anyone using this device can open your diary.';
    $('setPinBtn').textContent = pin ? 'Change PIN' : 'Set PIN';
    $('removePinBtn').hidden = !pin; $('lockNowBtn').hidden = !pin;
    storageStatus();
    $('offlineHint').textContent = ('serviceWorker' in navigator && navigator.serviceWorker.controller) ? '✓ Ready to work offline.' : 'Offline support activates after the first load over http(s).';
  }
  $('setName').addEventListener('input', e => { Store.setField('global', 'name', e.target.value); Book.sync('global', 'name'); });
  $('coverOpts').addEventListener('click', e => { const b = e.target.closest('[data-cv]'); if (!b) return; S.cover = b.dataset.cv; saveSettings(); applyAppearance(); fillSettings(); });
  $('setBinding').addEventListener('change', e => { S.binding = e.target.value; saveSettings(); applyAppearance(); });
  $('setFont').addEventListener('change', e => { S.font = e.target.value; saveSettings(); applyAppearance(); Book.autosizeAll(); });
  $('setTheme').addEventListener('change', e => { S.theme = e.target.value; saveSettings(); applyAppearance(); });
  $('setCurrency').addEventListener('input', e => { S.currency = e.target.value || '$'; saveSettings(); applyAppearance(); Book.refreshComputed(); });
  $('setSound').addEventListener('change', e => { S.sound = e.target.checked; saveSettings(); applyAppearance(); });
  $('addLinedBtn').addEventListener('click', () => addExtra('lined'));
  $('addDottedBtn').addEventListener('click', () => addExtra('dotted'));

  // PIN management
  $('setPinBtn').addEventListener('click', () => {
    if (!Store.cryptoOK()) { toast('PIN encryption needs the app to be opened over https or localhost.'); return; }
    $('pin1').value = $('pin2').value = ''; $('pinErr').textContent = '';
    $('pinTitle').textContent = Store.hasPin() ? 'Change your PIN' : 'Set a PIN';
    openPanel('mPin'); setTimeout(() => $('pin1').focus(), 50);
  });
  $('pinSave').addEventListener('click', async () => {
    const a = $('pin1').value, b = $('pin2').value;
    if (!/^\d{4,8}$/.test(a)) { $('pinErr').textContent = 'PIN must be 4–8 digits.'; return; }
    if (a !== b) { $('pinErr').textContent = 'The PINs don’t match.'; return; }
    $('pinSave').disabled = true;
    try { await Store.setPin(a); closeAll(); toast('🔒 PIN set — your diary is now encrypted'); }
    catch (err) { $('pinErr').textContent = err.message; }
    $('pinSave').disabled = false;
  });
  $('removePinBtn').addEventListener('click', async () => {
    if (!await confirmBox('Remove PIN?', 'Your diary will no longer be locked or encrypted on this device.', 'Remove PIN')) return;
    await Store.removePin(); toast('PIN removed'); fillSettings();
  });
  $('lockNowBtn').addEventListener('click', lockNow);

  // backup & restore
  $('backupBtn').addEventListener('click', async () => {
    const data = await Store.exportAll(S);
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `my-diary-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    localStorage.setItem('d27-last-backup', Date.now()); localStorage.setItem('d27-edits', 0);
    toast('Backup downloaded. Keep it somewhere safe — it is not encrypted.');
  });
  $('restoreBtn').addEventListener('click', () => { $('restoreFile').value = ''; $('restoreFile').click(); });
  $('restoreFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!await confirmBox('Restore this backup?', 'Everything currently in this diary will be replaced by the backup.', 'Restore')) return;
      await Store.importAll(data);
      if (data.settings) { S = { ...defaults, ...data.settings }; saveSettings(); }
      toast('Backup restored'); setTimeout(() => location.reload(), 700);
    } catch (err) { toast(err.message || 'Could not restore that file'); }
  });
  $('eraseBtn').addEventListener('click', async () => {
    if (!await confirmBox('Erase the entire diary?', 'Every entry, drawing, photo and setting will be permanently deleted from this device.', 'Erase everything')) return;
    await Store.eraseAll(); localStorage.removeItem(SETTINGS_KEY); localStorage.removeItem('d27-last');
    location.reload();
  });

  /* ============ export (print to PDF) ============ */
  document.querySelectorAll('[data-export]').forEach(b => b.addEventListener('click', () => exportPdf(b.dataset.export)));
  async function exportPdf(kind) {
    closeAll();
    let idx;
    const P = Diary.pages;
    if (kind === 'page') idx = [Book.active];
    else if (kind === 'spread') idx = Book.visible();
    else if (kind === 'month') {
      const p = Diary.page(Book.active);
      idx = p.m != null ? P.filter(x => x.section === p.section).map(x => x.i) : P.filter(x => x.section === p.section).map(x => x.i);
    } else idx = P.map(p => p.i);
    const root = $('printRoot');
    root.textContent = '';
    root.classList.add('preparing');
    toast(idx.length > 20 ? `Preparing ${idx.length} pages… this may take a moment` : 'Preparing…', 6000);
    await new Promise(r => setTimeout(r, 30));
    for (let k = 0; k < idx.length; k++) {
      root.appendChild(Book.makePage(idx[k], true));
      if (k % 25 === 24) await new Promise(r => setTimeout(r, 0));
    }
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    root.querySelectorAll('textarea').forEach(t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; });
    Ink.resizeAll();
    await Promise.all([...root.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    // keep the print pages until printing is really over (some browsers return from print() early)
    const cleanup = () => {
      root.textContent = ''; root.classList.remove('preparing'); Ink.dropStatic();
      document.title = 'My Diary 2027';
      window.removeEventListener('afterprint', cleanup);
      document.removeEventListener('pointerdown', cleanup, true);
    };
    window.addEventListener('afterprint', cleanup);
    document.title = `My Diary 2027 — ${kind === 'all' ? 'Complete' : Diary.page(idx[0]).title}`;
    window.print();
    setTimeout(() => document.addEventListener('pointerdown', cleanup, true), 800);
  }

  /* ============ lock screen ============ */
  let pinBuf = '';
  function buildKeypad() {
    $('keypad').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map(k => `<button type="button" data-k="${k}" class="${k === '✓' ? 'ok' : ''}">${k}</button>`).join('');
  }
  function drawDots() { $('pinDots').innerHTML = Array.from({ length: Math.max(4, pinBuf.length) }, (_, i) => `<span class="${i < pinBuf.length ? 'on' : ''}"></span>`).join(''); }
  async function tryUnlock() {
    if (pinBuf.length < 4) { $('lockMsg').textContent = 'PIN must be at least 4 digits'; return; }
    $('lockMsg').textContent = 'Opening…';
    const ok = await Store.unlock(pinBuf);
    pinBuf = ''; drawDots();
    if (ok) { $('lock').hidden = true; $('lock').classList.remove('shake'); start(); }
    else { $('lockMsg').textContent = 'That PIN isn’t right. Try again.'; const l = $('lock').querySelector('.lock-card'); l.classList.remove('shake'); void l.offsetWidth; l.classList.add('shake'); }
  }
  function keyIn(k) {
    if (k === '⌫') pinBuf = pinBuf.slice(0, -1);
    else if (k === '✓') return tryUnlock();
    else if (pinBuf.length < 8) pinBuf += k;
    drawDots();
  }
  $('keypad').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) keyIn(b.dataset.k); });
  document.addEventListener('keydown', e => {
    if ($('lock').hidden) return;
    if (/^\d$/.test(e.key)) keyIn(e.key);
    else if (e.key === 'Backspace') keyIn('⌫');
    else if (e.key === 'Enter') keyIn('✓');
  });
  $('forgotPin').addEventListener('click', async () => {
    $('lock').hidden = true;
    const ok = await confirmBox('Forgot your PIN?', 'For your privacy the diary is encrypted and cannot be opened without the PIN. You can erase it and start fresh (then restore from a backup if you have one).', 'Erase & start fresh');
    if (ok) { await Store.eraseAll(); location.reload(); } else $('lock').hidden = false;
  });
  function showLock() {
    closeAll();
    $('lock').hidden = false; pinBuf = ''; drawDots();
    $('lockMsg').textContent = 'Enter your PIN to open your diary';
    $('sideL').textContent = ''; $('sideR').textContent = '';
  }
  async function lockNow() { await Store.lock(); started = false; showLock(); }
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); Store.flush(); }
    else if (Store.hasPin() && started && Date.now() - hiddenAt > 3 * 60 * 1000) lockNow();
  });
  window.addEventListener('pagehide', () => Store.flush());

  /* ============ PWA ============ */
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
  $('installBtn').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('installBtn').hidden = true; });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

  /* ============ start ============ */
  let started = false;
  function start() {
    started = true;
    Diary.build(meta().extra || []);
    applyAppearance();
    Book.hooks.pickImage = pickImage;
    Book.hooks.sound = flipSound;
    Book.hooks.isBookmarked = isBookmarked;
    Book.hooks.navigated = () => { updateIndicator(); applyCurrencyLabels(); };
    const last = localStorage.getItem('d27-last');
    const li = last != null ? Diary.indexOf(last) : null;
    Book.cur = li ?? 0;
    const now = new Date(), todayKey = now.toDateString();
    if (now.getFullYear() === Diary.Y && localStorage.getItem('d27-opened') !== todayKey) {
      Book.cur = Diary.indexOf(Diary.dayId(now.getMonth(), now.getDate()));   // a new day: open today's page
    }
    localStorage.setItem('d27-opened', todayKey);
    Book.hooks.ready = () => started;
    Book.layout();
    if (!document.getElementById('sideR').firstChild) Book.render();
    syncToolUI();
    document.body.classList.add('ready');
    protectStorage();
    setTimeout(backupReminder, 4000);
  }

  /* ============ keeping data safe on phones ============ */
  // Ask the browser to never auto-clear this diary's storage (Safari / Chrome may evict site data otherwise).
  async function protectStorage() {
    try {
      if (!navigator.storage || !navigator.storage.persist) return false;
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch { return false; }
  }
  async function storageStatus() {
    const el = $('storageHint'); if (!el) return;
    let txt = '';
    try {
      const persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
      const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      txt = persisted ? '🔒 Storage is protected — the browser will not clear your diary automatically.'
        : standalone ? '✓ Installed app — your diary is kept on this device.'
        : '⚠ The browser may clear website data (Safari does after 7 days without a visit). Install the app to your Home Screen and keep regular backups.';
      if (navigator.storage && navigator.storage.estimate) {
        const { usage } = await navigator.storage.estimate();
        if (usage) txt += ` Using ${(usage / 1048576).toFixed(1)} MB.`;
      }
    } catch {}
    const lb = localStorage.getItem('d27-last-backup');
    txt += lb ? ` Last backup: ${new Date(+lb).toLocaleDateString()}.` : ' No backup downloaded yet.';
    el.textContent = txt;
  }
  function backupReminder() {
    const edits = +(localStorage.getItem('d27-edits') || 0);
    const lb = +(localStorage.getItem('d27-last-backup') || 0);
    const weekOld = Date.now() - lb > 7 * 864e5;
    if (edits >= 3 && weekOld && sessionStorage.getItem('d27-reminded') !== '1') {
      sessionStorage.setItem('d27-reminded', '1');
      toast('💾 Tip: download a backup in Settings so your diary is safe even if this phone is lost.', 6000);
    }
  }
  function applyCurrencyLabels() { document.querySelectorAll('.cur').forEach(c => c.textContent = '(' + Diary.currency.trim() + ')'); }

  buildKeypad();
  applyAppearance();
  Ink.setTool('type');
  (async () => {
    try { await Store.open(); }
    catch { toast('Storage is unavailable — entries cannot be saved in this browser mode.', 6000); }
    if (Store.hasPin()) showLock();
    else { await Store.load(); start(); }
  })();
})();
