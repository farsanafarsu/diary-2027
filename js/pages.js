/* =========================================================
   Diary — calendar maths, page list and page templates
   ========================================================= */
'use strict';

const Diary = (() => {
  const Y = 2027;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MON3 = MONTHS.map(m => m.slice(0, 3));
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DOW_MON = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const COLORS = ['#a9c8ea', '#f3b4c4', '#b4dfc4', '#f6d593', '#c8b6ea', '#9ed6d4', '#f5a99f', '#f2c58a', '#c3d79b', '#e9a97f', '#b8a8cf', '#9dbfd8'];
  const MOODS = [['😄', 'Great'], ['😊', 'Good'], ['😐', 'Okay'], ['😔', 'Low'], ['😢', 'Sad'], ['😠', 'Angry'], ['😴', 'Tired']];
  const WEATHER = [['☀️', 'Sunny'], ['🌤️', 'Partly sunny'], ['☁️', 'Cloudy'], ['🌧️', 'Rainy'], ['⛈️', 'Stormy'], ['❄️', 'Snowy'], ['🌫️', 'Foggy'], ['🌬️', 'Windy']];

  const QUOTES = [
    'Every day is a fresh page. Write something beautiful on it.',
    'Small steps every day add up to big changes.',
    'Be gentle with yourself — you are doing the best you can.',
    'Bloom where you are planted.',
    'Your only limit is the story you tell yourself.',
    'Slow progress is still progress.',
    'Collect moments, not things.',
    'Breathe in courage, breathe out doubt.',
    'Today is a good day to have a good day.',
    'Kindness is always in season.',
    'Do more of what makes your soul shine.',
    'You are allowed to be both a masterpiece and a work in progress.',
    'Start where you are. Use what you have. Do what you can.',
    'Little by little, a little becomes a lot.',
    'Choose joy, even in the small things.',
    'Make today so awesome that yesterday gets jealous.',
    'Rest is productive too.',
    'Grow through what you go through.',
    'The best view comes after the hardest climb.',
    'Let your dreams be bigger than your fears.',
    'Be the energy you want to attract.',
    'Happiness is homemade.',
    'Find the magic in the ordinary.',
    'Your pace is perfect for your journey.',
    'Gratitude turns what we have into enough.',
    'Dream it. Plan it. Do it.',
    'You don\u2019t have to see the whole staircase — just take the first step.',
    'Wherever you go, go with all your heart.',
    'A calm mind brings inner strength.',
    'Courage doesn\u2019t always roar. Sometimes it whispers, “I\u2019ll try again tomorrow.”',
    'Celebrate every tiny victory.',
    'Your future self will thank you.',
    'Note to self: you are enough.',
    'Make time for what matters.',
    'There is beauty in simplicity.',
    'Focus on the step in front of you, not the whole staircase.',
    'Good things take time.',
    'Stay curious.',
    'Be a voice, not an echo.',
    'Let today be the day you begin.',
    'Plant kindness and gather love.',
    'Your vibe attracts your tribe.',
    'Life is better when you are laughing.',
    'Be proud of how far you\u2019ve come.',
    'Every sunset brings the promise of a new dawn.',
    'Inhale the future, exhale the past.',
    'Do it with passion or not at all.',
    'One day or day one — you decide.',
    'Create the life you can\u2019t wait to wake up to.',
    'Stars can\u2019t shine without darkness.',
    'Keep your face toward the sunshine.',
    'Strive for progress, not perfection.',
    'You are stronger than you think.',
    'Write your own story.',
    'Today I choose peace.',
    'Make it happen. Shock everyone.',
    'A little progress each day adds up to big results.',
    'The world needs your light.',
    'Speak kindly to yourself.',
    'Enjoy the little things — one day they may be the big things.',
    'Fall seven times, stand up eight.',
    'Your heart knows the way. Run in that direction.',
    'Happiness looks gorgeous on you.',
    'Be somebody who makes everybody feel like a somebody.',
    'Every moment is a fresh beginning.',
    'Stay close to anything that makes you glad you are alive.',
    'Hope is a good breakfast.',
    'Prove yourself to yourself, not others.',
    'Chase the vision, not the money.',
    'A beautiful day begins with a beautiful mindset.',
    'What you seek is seeking you.',
    'Go where you feel most alive.',
    'Let it go and let it flow.',
    'Be brave enough to be bad at something new.',
    'Your potential is endless.',
    'The secret of change is to focus your energy on building the new.',
    'Every flower must grow through dirt.',
    'Do something today your future self will love.',
    'You glow differently when you\u2019re happy.',
    'Simplicity is the ultimate sophistication.',
    'Light tomorrow with today.',
    'Be the reason someone smiles today.',
    'Trust the timing of your life.',
    'Be patient. Good things are coming.',
    'Love the life you live.',
    'Shine like the whole universe is yours.',
    'What we think, we become.',
    'Joy is the simplest form of gratitude.',
    'Today is a perfect day to start living your dreams.',
    'Keep going. Everything you need will come to you.',
    'Wake up with determination. Go to bed with satisfaction.',
    'Throw kindness around like confetti.',
    'It always seems impossible until it\u2019s done.',
    'Make peace with your past so it won\u2019t disturb your present.',
    'You are the artist of your own life.',
    'Do small things with great love.',
    'Believe you can, and you\u2019re halfway there.',
    'Nothing blooms all year — be patient with yourself.',
    'Sunshine is delicious; rain is refreshing.',
    'Write it down. Make it happen.',
    'May your coffee be strong and your Monday be short.',
    'Take the scenic route.',
    'Let your light shine.',
    'Embrace the glorious mess that you are.',
    'Smile big, laugh often, never take life for granted.',
    'In a world where you can be anything, be kind.',
    'Your story is still being written.',
    'Wonder is the beginning of wisdom.',
    'Water your own garden.',
    'Hello, beautiful day.',
  ];

  /* ---------- date helpers ---------- */
  const pad = n => String(n).padStart(2, '0');
  const dim = (m, y = Y) => new Date(y, m + 1, 0).getDate();
  const dayId = (m, d) => `d-${pad(m + 1)}-${pad(d)}`;
  const doy = (m, d) => Math.round((Date.UTC(Y, m, d) - Date.UTC(Y, 0, 1)) / 864e5) + 1;
  const monOffset = (y, m) => (new Date(y, m, 1).getDay() + 6) % 7;
  const fmtShort = dt => `${dt.getDate()} ${MON3[dt.getMonth()]}`;
  const longDate = (m, d) => `${DOW[new Date(Y, m, d).getDay()]}, ${d} ${MONTHS[m]} ${Y}`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- page list ---------- */
  let pages = [];
  const index = new Map();

  function build(extra = []) {
    pages = [];
    const add = (id, type, title, o = {}) => pages.push({ id, type, title, ...o });

    add('cover', 'cover', 'Front cover', { section: 'Start' });
    add('belongs', 'belongs', 'This diary belongs to…', { section: 'Start' });
    add('personal', 'personal', 'Personal information', { section: 'Start' });
    add('contents', 'contents', 'Contents', { section: 'Start' });
    add('year', 'yearcal', '2027 yearly calendar', { section: 'Start' });
    add('vision', 'vision', '2027 vision board', { section: 'Start' });
    add('goals', 'yeargoals', 'My yearly goals', { section: 'Start' });
    add('resolutions', 'resolutions', 'New Year resolutions', { section: 'Start' });
    add('dates-1', 'dates', 'Important dates & birthdays (Jan–Jun)', { section: 'Start', half: 0 });
    add('dates-2', 'dates', 'Important dates & birthdays (Jul–Dec)', { section: 'Start', half: 1 });
    add('bucket', 'bucket', 'Bucket list', { section: 'Start' });
    add('pixels', 'pixels', 'Year in pixels — mood tracker', { section: 'Start' });
    add('savings', 'savings', 'Savings tracker', { section: 'Start' });
    add('books', 'books', 'Books to read', { section: 'Start' });
    add('movies', 'movies', 'Movies & shows to watch', { section: 'Start' });

    let week = 0;
    for (let m = 0; m < 12; m++) {
      const M = MONTHS[m];
      const o = { m, section: M };
      add(`m${m}-cal`, 'monthcal', `${M} calendar`, o);
      add(`m${m}-goals`, 'monthgoals', `${M} goals & priorities`, o);
      add(`m${m}-habits`, 'habits', `${M} habit tracker`, o);
      add(`m${m}-well`, 'wellness', `${M} mood, water & sleep`, o);
      add(`m${m}-exp`, 'expenses', `${M} expense tracker`, o);
      add(`m${m}-grat`, 'gratitude', `${M} gratitude journal`, o);
      for (let d = 1; d <= dim(m); d++) {
        const dt = new Date(Y, m, d);
        if (dt.getDay() === 1 || (m === 0 && d === 1)) {
          week++;
          const mon = new Date(Y, m, d - ((dt.getDay() + 6) % 7));
          const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
          const wid = `w-${mon.getFullYear()}-${pad(mon.getMonth() + 1)}-${pad(mon.getDate())}`;
          const wt = `Week ${week} · ${fmtShort(mon)} – ${fmtShort(sun)}`;
          // a two-page weekly spread keeps every day planner on the left and its diary page on the right
          add(wid, 'weekly', wt, { m, section: M, week, mon, half: 0 });
          add(wid + '-b', 'weekly', wt + ' (continued)', { m, section: M, week, mon, half: 1 });
        }
        add(dayId(m, d), 'day', longDate(m, d), { m, d, section: M, doy: doy(m, d), week });
        add(dayId(m, d) + '-j', 'journal', `Dear Diary · ${longDate(m, d)}`, { m, d, section: M, doy: doy(m, d), week });
      }
      add(`m${m}-refl`, 'reflection', `${M} reflection`, o);
      add(`m${m}-lined`, 'lined', `${M} notes (lined)`, o);
      add(`m${m}-dotted`, 'dotted', `${M} notes (dotted)`, o);
      add(`m${m}-mem`, 'monthmem', `${M} memories`, o);
    }

    for (let i = 1; i <= 4; i++) add(`memories-${i}`, 'memories', `Memories & photo album ${['I', 'II', 'III', 'IV'][i - 1]}`, { section: 'End', n: i });
    add('notes-lined', 'lined', 'Notes (lined)', { section: 'End' });
    add('notes-dotted', 'dotted', 'Notes (dotted)', { section: 'End' });
    extra.forEach((x, i) => add(x.id, x.type, `Extra notes ${i + 1}`, { section: 'End', extra: true }));
    add('yearend', 'yearend', 'Year-end reflection', { section: 'End' });
    add('future-1', 'future', '2028 future planner', { section: 'End' });
    add('future-2', 'future2', '2028 — letter to future me', { section: 'End' });
    // back cover must sit on a left-hand page in the open-book layout (odd index)
    if (pages.length % 2 === 0) add('endpaper', 'endpaper', 'Endpaper', { section: 'End' });
    add('back', 'backcover', 'Back cover', { section: 'End' });

    index.clear();
    pages.forEach((p, i) => { p.i = i; index.set(p.id, i); });
    return pages;
  }

  /* ---------- template helpers ---------- */
  const inp = (f, ph = '', cls = '', type = 'text') => `<input type="${type}" class="ln ${cls}" data-f="${f}" placeholder="${esc(ph)}" autocomplete="off"${type === 'number' ? ' inputmode="decimal" step="any"' : ''}>`;
  const area = (f, rows = 5, ph = '', cls = '') => `<textarea class="lined ${cls}" data-f="${f}" rows="${rows}" placeholder="${esc(ph)}"></textarea>`;
  const chk = (f, extra = '') => `<input type="checkbox" class="cb" data-f="${f}" ${extra}>`;
  const todo = (pre, n, ph = '') => Array.from({ length: n }, (_, i) => `<div class="todo">${chk(pre + i + 'c')}${inp(pre + i, i === 0 ? ph : '')}</div>`).join('');
  const numbered = (pre, n, ph = '') => Array.from({ length: n }, (_, i) => `<div class="num-row"><span class="n">${i + 1}</span>${inp(pre + i, i === 0 ? ph : '')}</div>`).join('');
  const lines = (pre, n) => Array.from({ length: n }, (_, i) => inp(pre + i)).join('');
  const choice = (f, opts, cls = '') => `<div class="choice ${cls}" data-f="${f}" data-kind="choice" role="radiogroup">${opts.map(([v, t]) => `<button type="button" data-v="${v}" title="${t}" aria-label="${t}">${v}</button>`).join('')}</div>`;
  const counter = (f, n, cls = '', icon = '') => `<div class="counter ${cls}" data-f="${f}" data-kind="counter" data-max="${n}">${Array.from({ length: n }, (_, i) => `<button type="button" data-i="${i}" aria-label="${i + 1}">${icon}</button>`).join('')}</div>`;
  const stars = f => counter(f, 5, 'stars', '★');
  const photo = (f, cls = '', label = 'Add photo') => `<div class="photo ${cls}" data-f="${f}" data-kind="photo" tabindex="0" role="button" aria-label="${label}"><span class="ph-hint">＋ ${label}</span><button type="button" class="ph-del" aria-label="Remove photo">×</button></div>`;
  const box = (title, inner, cls = '') => `<section class="box ${cls}"><h4>${title}</h4>${inner}</section>`;
  const head = (title, sub = '') => `<header class="pg-head"><h1 class="hand">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</header>`;
  const cycle = (pid, f, opts, cls = '', label = '') => `<button type="button" class="cyc ${cls}" data-p="${pid}" data-f="${f}" data-kind="cycle" data-opts="${opts.join('|')}" aria-label="${label}"></button>`;

  function mini(y, m, link) {
    let h = `<div class="mini">${link ? `<h5><a data-go="m${m}-cal">${MONTHS[m]}</a></h5>` : `<h5>${MONTHS[m]}</h5>`}<div class="mini-grid">`;
    h += DOW_MON.map(d => `<span class="dw">${d}</span>`).join('');
    const off = monOffset(y, m);
    for (let i = 0; i < off; i++) h += '<span></span>';
    for (let d = 1; d <= dim(m, y); d++) {
      const we = (off + d - 1) % 7 >= 5 ? ' we' : '';
      h += link ? `<a class="md${we}" data-go="${dayId(m, d)}" data-day="${dayId(m, d)}">${d}</a>` : `<span class="md${we}">${d}</span>`;
    }
    return h + '</div></div>';
  }

  /* ---------- page types ---------- */
  const T = {};

  T.cover = {
    cls: 'cover-page',
    render: () => `
      <div class="cover-face">
        <div class="cover-frame"></div>
        <div class="corner-orn tl"></div><div class="corner-orn tr"></div><div class="corner-orn bl"></div><div class="corner-orn br"></div>
        <div class="cover-title">
          <span class="emb script">My Diary</span>
          <span class="emb year">2027</span>
          <span class="emb orn">✦ ✧ ✦</span>
        </div>
        <input class="cover-name emb" data-g="name" placeholder="Your name" maxlength="40" aria-label="Your name" autocomplete="off">
        <div class="elastic"></div>
      </div>`,
  };

  T.backcover = {
    cls: 'cover-page back',
    render: () => `
      <div class="cover-face">
        <div class="cover-frame"></div>
        <div class="back-text">
          <span class="emb orn">✦</span>
          <p class="emb back-quote">“Fill your pages with moments<br>that make your heart smile.”</p>
          <span class="emb small">My Diary · 2027</span>
        </div>
        <div class="elastic"></div>
      </div>`,
  };

  T.endpaper = { cls: 'endpaper', render: () => `<div class="endpaper-art"><span class="hand">See you in 2028</span></div>` };

  T.belongs = {
    render: () => `
      <div class="belongs">
        <svg class="flourish" viewBox="0 0 120 28" aria-hidden="true"><path d="M4 14h40M76 14h40" stroke="currentColor" stroke-width="1.2"/><path d="M60 3c-6 6-6 16 0 22c6-6 6-16 0-22zM48 14c4-5 8-5 12 0c-4 5-8 5-12 0zM72 14c-4-5-8-5-12 0c4 5 8 5 12 0z" fill="currentColor"/></svg>
        <p class="serif-i">This diary belongs to</p>
        <input class="ln big-name hand" data-g="name" placeholder="your name" maxlength="40" autocomplete="off">
        <div class="belongs-box">
          <p class="serif-i small">If found, please return to</p>
          <label class="lbl-row"><span>Address</span>${inp('addr')}</label>
          <label class="lbl-row"><span></span>${inp('addr2')}</label>
          <label class="lbl-row"><span>Phone</span>${inp('phone', '', '', 'tel')}</label>
          <label class="lbl-row"><span>Email</span>${inp('email', '', '', 'email')}</label>
          <label class="lbl-row"><span>Reward</span>${inp('reward', 'a big thank-you!')}</label>
        </div>
        <label class="lbl-row"><span>Started on</span>${inp('started', '1 January 2027')}</label>
        <p class="serif-i quote-sm">“A diary is a place where your days turn into stories.”</p>
      </div>`,
  };

  T.personal = {
    render: () => head('Personal information', 'all about me') + `
      <div class="grid2">
        ${box('Me', `
          <label class="lbl-row"><span>Full name</span>${inp('fullname')}</label>
          <label class="lbl-row"><span>Birthday</span>${inp('bday')}</label>
          <label class="lbl-row"><span>Phone</span>${inp('phone', '', '', 'tel')}</label>
          <label class="lbl-row"><span>Email</span>${inp('email', '', '', 'email')}</label>
          <label class="lbl-row"><span>Address</span>${inp('addr')}</label>
          <label class="lbl-row"><span></span>${inp('addr2')}</label>`)}
        ${box('Health', `
          <label class="lbl-row"><span>Blood group</span>${inp('blood')}</label>
          <label class="lbl-row"><span>Allergies</span>${inp('allergy')}</label>
          <label class="lbl-row"><span>Medication</span>${inp('meds')}</label>
          <label class="lbl-row"><span>Doctor</span>${inp('doctor')}</label>
          <label class="lbl-row"><span>Doctor's no.</span>${inp('docphone', '', '', 'tel')}</label>`)}
      </div>
      ${box('In case of emergency', `<div class="grid2 tight">
          <div><label class="lbl-row"><span>Name</span>${inp('ice1')}</label><label class="lbl-row"><span>Relation</span>${inp('ice1r')}</label><label class="lbl-row"><span>Phone</span>${inp('ice1p', '', '', 'tel')}</label></div>
          <div><label class="lbl-row"><span>Name</span>${inp('ice2')}</label><label class="lbl-row"><span>Relation</span>${inp('ice2r')}</label><label class="lbl-row"><span>Phone</span>${inp('ice2p', '', '', 'tel')}</label></div>
        </div>`)}
      ${box('My favourite things', `<div class="grid2 tight">
          ${['Colour', 'Food', 'Song', 'Book', 'Film', 'Place', 'Season', 'Quote'].map((k, i) => `<label class="lbl-row"><span>${k}</span>${inp('fav' + i)}</label>`).join('')}
        </div>`)}`,
  };

  T.yearcal = {
    render: () => head('2027', 'tap any date to open its page') + `<div class="year-grid">${MONTHS.map((_, m) => mini(Y, m, true)).join('')}</div>`,
    after: root => markDays(root),
  };

  T.vision = {
    render: () => head('Vision board', 'dream it · believe it · become it') + `
      <label class="lbl-row word"><span>My word for 2027</span>${inp('word', 'e.g. bloom', 'hand big')}</label>
      <div class="vision-grid">${Array.from({ length: 6 }, (_, i) => `<div class="vis">${photo('v' + i, '', 'Add image')}${inp('vc' + i, 'caption', 'cap')}</div>`).join('')}</div>
      ${box('Affirmations', area('aff', 3, 'I am…'))}`,
  };

  T.yeargoals = {
    render: () => head('My yearly goals', 'what I want 2027 to hold') + `<div class="grid2">
      ${[['🌿', 'Health & wellness'], ['💼', 'Career & study'], ['💰', 'Money'], ['💞', 'Relationships'], ['🌱', 'Personal growth'], ['🎈', 'Fun & adventure']]
        .map(([e, t], i) => box(`${e} ${t}`, todo(`g${i}_`, 4))).join('')}
    </div>`,
  };

  T.resolutions = {
    render: () => head('New Year resolutions', 'promises to myself') + `
      ${box('This year I will…', todo('r', 12, 'drink more water'), 'tall')}
      ${box('Why these matter to me', area('why', 4))}`,
  };

  T.dates = {
    render: p => head('Important dates', 'birthdays · anniversaries · celebrations') + `<div class="grid2">${[0, 1, 2, 3, 4, 5].map(k => {
      const m = p.half * 6 + k;
      return `<section class="box dates" style="--mc:${COLORS[m]}"><h4>${MONTHS[m]}</h4>${Array.from({ length: 5 }, (_, i) => `<div class="date-row">${inp(`m${m}d${i}`, 'date', 'dd')}${inp(`m${m}e${i}`, i === 0 ? 'birthday of…' : '')}</div>`).join('')}</section>`;
    }).join('')}</div>`,
  };

  T.bucket = {
    render: () => head('Bucket list', 'adventures waiting for me') + `<div class="grid2 tight">
      <div>${todo('b', 15, 'see the northern lights')}</div><div>${Array.from({ length: 15 }, (_, i) => `<div class="todo">${chk('b' + (i + 15) + 'c')}${inp('b' + (i + 15))}</div>`).join('')}</div></div>`,
  };

  T.pixels = {
    render: () => {
      const opts = ['', ...MOODS.map(x => x[0])];
      let g = `<div class="pixels"><span></span>${MON3.map(m => `<span class="ph">${m[0]}</span>`).join('')}`;
      for (let d = 1; d <= 31; d++) {
        g += `<span class="pd">${d}</span>`;
        for (let m = 0; m < 12; m++) g += d <= dim(m) ? cycle(dayId(m, d), 'mood', opts, 'px', `${d} ${MONTHS[m]} mood`) : '<span class="px none"></span>';
      }
      g += '</div>';
      return head('Year in pixels', 'colour each day by how it felt') + `<div class="pix-wrap">${g}
        <div class="legend">${MOODS.map(([e, t]) => `<div class="lg"><span class="px" data-val="${e}"></span>${e} ${t}</div>`).join('')}
        <p class="hint-sm">Tap a square to cycle through moods. Moods chosen on daily pages appear here automatically.</p></div></div>`;
    },
  };

  T.savings = {
    render: () => head('Savings tracker', 'every little bit counts') + `
      <div class="grid2 tight">
        <label class="lbl-row"><span>Saving for</span>${inp('goal', 'a dream trip')}</label>
        <label class="lbl-row"><span>Target <i class="cur"></i></span>${inp('target', '0', '', 'number')}</label>
      </div>
      <div class="progress"><div class="bar" data-out="bar"></div><span data-out="pct">0%</span></div>
      <div class="money-table">
        <div class="mt-h"><span>Month</span><span>Saved</span><span>Running total</span></div>
        ${MONTHS.map((M, m) => `<div class="mt-r"><span>${M}</span>${inp('s' + m, '', 'amt', 'number')}<span class="run" data-out="run${m}"></span></div>`).join('')}
        <div class="mt-f"><span>Total saved</span><span data-out="total"></span><span></span></div>
      </div>
      ${box('52-week savings challenge', `<div class="coins">${Array.from({ length: 52 }, (_, i) => `<label class="coin">${chk('w' + i)}<span>${i + 1}</span></label>`).join('')}</div>`)}`,
    after(root, p) {
      const n = f => parseFloat(Store.getField(p.id, f)) || 0;
      let run = 0;
      for (let m = 0; m < 12; m++) { const v = n('s' + m); run += v; out(root, 'run' + m, v ? money(run) : ''); }
      out(root, 'total', money(run));
      const t = n('target'); const pct = t > 0 ? Math.min(100, Math.round(run / t * 100)) : 0;
      out(root, 'pct', pct + '%');
      const bar = root.querySelector('[data-out="bar"]'); if (bar) bar.style.width = pct + '%';
    },
  };

  const mediaList = (kind) => ({
    render: () => head(kind === 'books' ? 'Books to read' : 'Movies & shows', kind === 'books' ? 'stories to get lost in' : 'popcorn ready') + `
      <div class="media">
        <div class="media-h"><span>✓</span><span>Title</span><span>${kind === 'books' ? 'Author' : 'Where'}</span><span>Rating</span></div>
        ${Array.from({ length: 18 }, (_, i) => `<div class="media-r">${chk('c' + i)}${inp('t' + i)}${inp('a' + i)}${stars('r' + i)}</div>`).join('')}
      </div>`,
  });
  T.books = mediaList('books');
  T.movies = mediaList('movies');

  T.monthcal = {
    render: p => {
      const m = p.m, off = monOffset(Y, m);
      let g = DOW_MON.map((d, i) => `<span class="cal-dw">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}</span>`).join('');
      for (let i = 0; i < off; i++) g += '<span class="cal-c empty"></span>';
      for (let d = 1; d <= dim(m); d++) {
        const we = (off + d - 1) % 7 >= 5 ? ' we' : '';
        g += `<a class="cal-c${we}" data-go="${dayId(m, d)}" data-day="${dayId(m, d)}"><b>${d}</b><i class="cal-mood"></i></a>`;
      }
      return `<header class="month-head"><h1 class="hand">${MONTHS[m]}</h1><span class="serif-i">${Y}</span></header>
        <div class="cal-grid">${g}</div>
        <div class="grid2 tight">
          ${box('Focus this month', area('focus', 3))}
          ${box('Notes', area('notes', 3))}
        </div>`;
    },
    after: root => markDays(root),
  };

  T.monthgoals = {
    render: p => head(`${MONTHS[p.m]} goals`, 'intentions & priorities') + `
      <div class="grid2">
        ${box('Goals', todo('g', 6))}
        ${box('Top priorities', numbered('p', 3))}
        ${box('Important dates', Array.from({ length: 4 }, (_, i) => `<div class="date-row">${inp('dd' + i, 'date', 'dd')}${inp('de' + i)}</div>`).join(''))}
        ${box('Looking forward to', lines('lf', 4))}
        ${box('Self-care ideas', todo('sc', 4))}
        ${box('Word of the month', inp('word', '', 'hand big') + area('wordwhy', 2))}
      </div>`,
  };

  T.habits = {
    render: p => {
      const m = p.m, n = dim(m);
      let g = `<span class="hb-corner">Day</span>${Array.from({ length: 6 }, (_, h) => `<input class="hb-name" data-f="h${h}" placeholder="habit ${h + 1}" autocomplete="off">`).join('')}`;
      for (let d = 1; d <= n; d++) {
        const dw = new Date(Y, m, d).getDay();
        g += `<span class="hb-d${dw === 0 || dw === 6 ? ' we' : ''}">${d}<i>${DOW[dw][0]}</i></span>`;
        for (let h = 0; h < 6; h++) g += `<label class="hb-c">${chk(`c${d}_${h}`)}<span></span></label>`;
      }
      g += `<span class="hb-d tot">✓</span>${Array.from({ length: 6 }, (_, h) => `<span class="hb-t" data-out="t${h}">0</span>`).join('')}`;
      return head(`${MONTHS[m]} habits`, 'tiny habits, big results') + `<div class="habits">${g}</div>`;
    },
    after(root, p) {
      const n = dim(p.m);
      for (let h = 0; h < 6; h++) {
        let c = 0; for (let d = 1; d <= n; d++) if (Store.getField(p.id, `c${d}_${h}`)) c++;
        out(root, 't' + h, c + '/' + n);
      }
    },
  };

  T.wellness = {
    render: p => {
      const m = p.m, n = dim(m);
      const moods = ['', ...MOODS.map(x => x[0])];
      const water = ['', '1', '2', '3', '4', '5', '6', '7', '8'];
      let g = `<span class="wl-h">Day</span><span class="wl-h">Mood</span><span class="wl-h">Water 💧</span><span class="wl-h">Sleep (hrs)</span>`;
      for (let d = 1; d <= n; d++) {
        const id = dayId(m, d);
        const dw = new Date(Y, m, d).getDay();
        g += `<a class="wl-d${dw === 0 || dw === 6 ? ' we' : ''}" data-go="${id}">${d} <i>${DOW[dw].slice(0, 2)}</i></a>
          ${cycle(id, 'mood', moods, 'wl-mood', `Mood ${d}`)}
          ${cycle(id, 'water', water, 'wl-water', `Water ${d}`)}
          <input class="ln wl-sleep" type="number" inputmode="decimal" step="0.5" min="0" max="24" data-p="${id}" data-f="sleep" aria-label="Sleep ${d}">`;
      }
      return head(`${MONTHS[m]} wellness`, 'mood · water · sleep') + `<div class="wellness">${g}</div>
        <div class="well-sum"><span>Average sleep <b data-out="sleep">–</b></span><span>Water glasses <b data-out="water">0</b></span><span>Most felt <b data-out="mood">–</b></span></div>`;
    },
    after(root, p) {
      const n = dim(p.m); let s = 0, sc = 0, w = 0; const mc = {};
      for (let d = 1; d <= n; d++) {
        const id = dayId(p.m, d);
        const sl = parseFloat(Store.getField(id, 'sleep')); if (sl) { s += sl; sc++; }
        w += parseInt(Store.getField(id, 'water')) || 0;
        const md = Store.getField(id, 'mood'); if (md) mc[md] = (mc[md] || 0) + 1;
      }
      out(root, 'sleep', sc ? (s / sc).toFixed(1) + ' h' : '–');
      out(root, 'water', String(w));
      const top = Object.entries(mc).sort((a, b) => b[1] - a[1])[0];
      out(root, 'mood', top ? top[0] : '–');
    },
  };

  T.expenses = {
    render: p => head(`${MONTHS[p.m]} expenses`, 'where my money goes') + `
      <div class="grid2 tight">
        <label class="lbl-row"><span>Income <i class="cur"></i></span>${inp('income', '0', '', 'number')}</label>
        <label class="lbl-row"><span>Budget <i class="cur"></i></span>${inp('budget', '0', '', 'number')}</label>
      </div>
      <div class="exp">
        <div class="exp-h"><span>Date</span><span>Item</span><span>Category</span><span>Amount</span></div>
        ${Array.from({ length: 18 }, (_, i) => `<div class="exp-r">${inp('d' + i, '', 'dd')}${inp('i' + i)}<input class="ln" data-f="c${i}" list="catList" autocomplete="off">${inp('a' + i, '', 'amt', 'number')}</div>`).join('')}
      </div>
      <datalist id="catList">${['Food', 'Groceries', 'Transport', 'Bills', 'Rent', 'Shopping', 'Health', 'Fun', 'Gifts', 'Savings', 'Other'].map(c => `<option value="${c}">`).join('')}</datalist>
      <div class="well-sum"><span>Spent <b data-out="spent"></b></span><span>Budget left <b data-out="left"></b></span><span>Income left <b data-out="inc"></b></span></div>
      <div class="progress"><div class="bar" data-out="bar"></div><span data-out="pct"></span></div>`,
    after(root, p) {
      const n = f => parseFloat(Store.getField(p.id, f)) || 0;
      let s = 0; for (let i = 0; i < 18; i++) s += n('a' + i);
      const b = n('budget'), inc = n('income');
      out(root, 'spent', money(s)); out(root, 'left', b ? money(b - s) : '–'); out(root, 'inc', inc ? money(inc - s) : '–');
      const pct = b > 0 ? Math.round(s / b * 100) : 0;
      out(root, 'pct', b ? pct + '% of budget' : '');
      const bar = root.querySelector('[data-out="bar"]'); if (bar) { bar.style.width = Math.min(100, pct) + '%'; bar.classList.toggle('over', pct > 100); }
    },
  };

  T.gratitude = {
    render: p => head(`${MONTHS[p.m]} gratitude`, 'one good thing every day') + `<div class="grat">${Array.from({ length: dim(p.m) }, (_, i) =>
      `<div class="grat-r"><a data-go="${dayId(p.m, i + 1)}">${i + 1}</a>${inp('g' + (i + 1), i === 0 ? 'Today I am grateful for…' : '')}</div>`).join('')}</div>`,
  };

  T.weekly = {
    render: p => {
      const days = Array.from({ length: 7 }, (_, i) => new Date(p.mon.getFullYear(), p.mon.getMonth(), p.mon.getDate() + i));
      const dayBox = (dt, i) => {
        const in27 = dt.getFullYear() === Y;
        const label = `${DOW[dt.getDay()]} <small>${fmtShort(dt)}</small>`;
        return `<section class="box wk"><h4>${in27 ? `<a data-go="${dayId(dt.getMonth(), dt.getDate())}">${label} ›</a>` : label}</h4>${lines(`d${i}_`, 4)}</section>`;
      };
      const range = `${fmtShort(days[0])} – ${fmtShort(days[6])} ${days[6].getFullYear()}`;
      if (p.half === 0) return head(`Week ${p.week}`, range) + `
        <label class="lbl-row"><span>Focus</span>${inp('focus', 'this week I will…')}</label>
        <div class="week-grid one">${days.slice(0, 4).map((dt, i) => dayBox(dt, i)).join('')}</div>`;
      return head(`Week ${p.week}`, 'weekend & wrap-up') + `
        <div class="week-grid one">${days.slice(4).map((dt, i) => dayBox(dt, i + 4)).join('')}</div>
        <div class="grid2">${box('To-do this week', todo('t', 4))}${box('Notes', area('notes', 3))}</div>`;
    },
  };

  T.day = {
    cls: 'day-page',
    render: p => {
      const dt = new Date(Y, p.m, p.d);
      const q = QUOTES[(p.doy * 7 + 3) % QUOTES.length];
      const hours = [];
      for (let h = 6; h <= 22; h++) hours.push(`<div class="hr"><span>${h <= 12 ? h : h - 12}${h < 12 ? 'am' : 'pm'}</span>${inp('h' + h)}</div>`);
      return `
      <header class="day-head">
        <div class="dnum">${p.d}</div>
        <div class="dtxt">
          <div class="dname hand">${DOW[dt.getDay()]}</div>
          <div class="dmeta">${MONTHS[p.m]} ${Y} · Day ${p.doy} of 365 · Week ${p.week}</div>
        </div>
      </header>
      <blockquote class="quote">“${esc(q)}”</blockquote>
      <div class="selectors">
        <div class="sel"><span class="sel-l">Weather</span>${choice('weather', WEATHER)}</div>
        <div class="sel"><span class="sel-l">Mood</span>${choice('mood', MOODS, 'mood')}</div>
      </div>
      <div class="grid2">
        ${box('Top 3 priorities', numbered('p', 3))}
        ${box('To-do', todo('t', 5))}
      </div>
      ${box('Schedule', `<div class="sched">${hours.join('')}</div>`)}
      ${box(`Today in brief <a class="jn-link" data-go="${dayId(p.m, p.d)}-j">Write the full story ›</a>`, area('entry', 6, 'A few lines about your day…', 'entry'))}
      <div class="grid2">
        ${box('Grateful for', numbered('gr', 3))}
        ${box('Water & sleep', counter('water', 8, 'water', '') + `<label class="lbl-row sleep"><span>Slept</span>${inp('sleep', 'hrs', 'small', 'number')}<span>hours</span></label>`)}
      </div>
      ${box('Photos & stickers', `<div class="drop-zone"><button type="button" class="chip" data-insert="image">＋ Photo</button><button type="button" class="chip" data-insert="sticker">✿ Sticker</button><button type="button" class="chip" data-insert="note">✎ Sticky note</button></div>`, 'photos')}
      ${box("Tomorrow's reminders", todo('rm', 3))}`;
    },
  };

  T.contents = {
    render: () => {
      const link = (id, t) => `<a class="ct-l" data-go="${id}"><span>${t}</span><i>${index.get(id)}</i></a>`;
      const start = pages.filter(x => x.section === 'Start' && !['cover', 'contents'].includes(x.type));
      const end = pages.filter(x => x.section === 'End' && !['backcover', 'endpaper'].includes(x.type));
      return head('Contents', 'tap any line to turn to it') + `
        <div class="grid2">
          ${box('The beginning', start.map(x => link(x.id, x.title)).join(''))}
          ${box('End of the year', end.map(x => link(x.id, x.title)).join(''))}
        </div>
        ${box('Months', `<div class="ct-months">${MONTHS.map((M, m) => `<a class="ct-m" style="--mc:${COLORS[m]}" data-go="m${m}-cal"><b class="hand">${M}</b><i>p. ${index.get(`m${m}-cal`)}</i></a>`).join('')}</div>`)}
        <p class="hint-sm">Each day has two pages: a planner, then a full “Dear Diary” page for writing.</p>`;
    },
  };

  T.monthmem = {
    render: p => head(`${MONTHS[p.m]} memories`, 'the moments I want to keep') + `
      <div class="album">${Array.from({ length: 2 }, (_, i) => `<figure class="polaroid r${i}">${photo('ph' + i)}${inp('cap' + i, 'caption', 'hand cap')}</figure>`).join('')}</div>
      ${box(`My favourite memory of ${MONTHS[p.m]}`, area('fav', 5))}
      ${box('Places · people · firsts', area('firsts', 3))}`,
  };

  T.journal = {
    cls: 'notes-page journal-page',
    render: p => {
      const dt = new Date(Y, p.m, p.d);
      return `
      <header class="jn-head">
        <a class="jn-back" data-go="${dayId(p.m, p.d)}" title="Back to the day planner">‹ ${p.d} ${MON3[p.m]}</a>
        <div class="jn-titles">
          <h1 class="hand">Dear Diary</h1>
          <span class="serif-i">${DOW[dt.getDay()]}, ${p.d} ${MONTHS[p.m]} ${Y}</span>
        </div>
      </header>
      <label class="lbl-row"><span>Today's title</span>${inp('title', 'give today a name…', 'hand')}</label>
      <textarea class="lined fill journal" data-f="story" rows="24" placeholder="What happened today? Who did you meet, what did you feel, what do you want to remember…"></textarea>
      <label class="lbl-row jn-best"><span>Best moment</span>${inp('best', '', 'hand')}</label>`;
    },
  };

  T.reflection = {
    render: p => head(`${MONTHS[p.m]} reflection`, 'looking back with kindness') + `
      <div class="sel"><span class="sel-l">This month was</span>${stars('rate')}</div>
      <label class="lbl-row"><span>In one word</span>${inp('word', '', 'hand big')}</label>
      <div class="grid2">
        ${box('Highlights', area('hi', 4))}
        ${box('Challenges', area('ch', 4))}
        ${box('What I learned', area('le', 4))}
        ${box('I am proud of', area('pr', 4))}
      </div>
      ${box(`Next month I want to…`, area('next', 3))}`,
  };

  T.lined = {
    cls: 'notes-page',
    render: () => `<header class="notes-head">${inp('title', 'Notes', 'hand big notes-title')}${inp('date', 'date', 'dd')}</header>${area('body', 24, '', 'fill')}`,
  };
  T.dotted = {
    cls: 'notes-page dotted-page',
    render: () => `<header class="notes-head">${inp('title', 'Notes', 'hand big notes-title')}${inp('date', 'date', 'dd')}</header><textarea class="dots fill" data-f="body" rows="24"></textarea>`,
  };

  T.memories = {
    render: p => head(p.n === 1 ? 'Memories' : `Memories · ${['I', 'II', 'III', 'IV'][p.n - 1]}`, 'moments worth keeping') + `
      <div class="album">${Array.from({ length: 4 }, (_, i) => `<figure class="polaroid r${i}">${photo('ph' + i)}${inp('cap' + i, 'caption', 'hand cap')}${inp('dt' + i, 'date', 'dd')}</figure>`).join('')}</div>`,
  };

  T.yearend = {
    render: () => head('Year-end reflection', 'goodbye 2027, thank you') + `
      <div class="sel"><span class="sel-l">My 2027 rating</span>${stars('rate')}</div>
      <div class="three"><span>2027 in three words</span>${inp('w1', '', 'hand')}${inp('w2', '', 'hand')}${inp('w3', '', 'hand')}</div>
      <div class="grid2">
        ${box('Best moments', area('best', 4))}
        ${box('Biggest lessons', area('less', 4))}
        ${box('Proudest achievement', area('proud', 3))}
        ${box('People I am grateful for', area('ppl', 3))}
        ${box('Things I let go of', area('go', 3))}
        ${box('Goals I reached', area('reach', 3))}
      </div>
      ${box('Dear 2027 me…', area('letter', 5))}`,
  };

  T.future = {
    render: () => head('2028', 'a sneak peek at what comes next') + `
      <div class="year-grid small">${MONTHS.map((_, m) => mini(2028, m, false)).join('')}</div>
      <div class="grid2">
        ${box('Dreams for 2028', todo('d', 5))}
        ${box('Plans & dates', Array.from({ length: 5 }, (_, i) => `<div class="date-row">${inp('pd' + i, 'date', 'dd')}${inp('pe' + i)}</div>`).join(''))}
      </div>`,
  };
  T.future2 = {
    render: () => head('Dear future me', 'to be opened on 1 January 2028') + `
      ${box('Goals to carry into 2028', todo('g', 5))}
      ${box('A letter to my future self', area('letter', 14, 'Dear me…'))}`,
  };

  /* ---------- after-render helpers ---------- */
  function out(root, k, v) { const el = root.querySelector(`[data-out="${k}"]`); if (el) el.textContent = v; }
  let currency = '$';
  function money(v) { return currency + (Math.round(v * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
  function hasContent(id) {
    if (id.startsWith('d-') && !id.endsWith('-j') && hasContent(id + '-j')) return true;
    const r = Store.peek(id);
    if (!r) return false;
    return Object.keys(r.f || {}).some(k => k !== 'mood' && k !== 'weather' && k !== 'water' && k !== 'sleep') || (r.ink && r.ink.length) || (r.items && r.items.length);
  }
  function markDays(root) {
    root.querySelectorAll('[data-day]').forEach(el => {
      const id = el.dataset.day;
      el.classList.toggle('has', !!hasContent(id));
      const md = Store.getField(id, 'mood');
      const mi = el.querySelector('.cal-mood');
      if (mi) mi.textContent = md || '';
      el.dataset.mood = md || '';
    });
  }

  function renderPage(p) {
    const t = T[p.type];
    return t.render(p);
  }

  return {
    Y, MONTHS, MON3, DOW, COLORS, MOODS,
    build, renderPage, types: T, dayId, dim, hasContent, esc,
    get pages() { return pages; },
    indexOf: id => index.get(id),
    page: i => pages[i],
    set currency(c) { currency = c; },
    get currency() { return currency; },
  };
})();
