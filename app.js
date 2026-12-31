/* سهرة — النواة: أدوات، شبكة الغرف، الذكاء الاصطناعي، الشاشات العامة */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[rnd(a.length)];
const LS = {
  get(k, d) { try { const v = localStorage.getItem('sahra:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sahra:' + k, JSON.stringify(v)); } catch {} }
};
const COLORS = ['#ff5a4e', '#25c2a6', '#ffc93c', '#7b5cff', '#ff8a3d', '#3fa9ff', '#ff5fa2', '#a6e05a'];
const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
const toAr = n => String(n).replace(/\d/g, d => AR_DIG[d]);
/* النسخة المستقلة (برا Claude) تستخدم غرف عامة ما تحتاج حساب */
const WEB = !!window.claude?.web;
const WEB_URL = 'https://jilconh-star.github.io/sahra/';
const webLink = (t = 'افتحوا نسخة سهرة المستقلة') => `<a href="${WEB_URL}" target="_blank" rel="noopener" style="color:var(--yel);font-weight:800">${t} ↗</a>`;

/* ---------- مطابقة الإجابات العربية ---------- */
function norm(s) {
  return String(s || '').toLowerCase()
    .replace(/[٠-٩]/g, d => AR_DIG.indexOf(d))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
}
function core(s) {
  return norm(s).split(' ').filter(w => !['و', 'في', 'من', 'ال'].includes(w))
    .map(w => (w.length > 3 && w.startsWith('ال')) ? w.slice(2) : (w.length > 4 && w.startsWith('وال')) ? w.slice(3) : w).join('');
}
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let p = Array.from({length: n + 1}, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n];
}
function similar(g, ans) {
  const a = core(g), b = core(ans);
  if (!a || !b) return false;
  if (a === b) return true;
  const L = Math.max(a.length, b.length), d = lev(a, b);
  if (L >= 8 && d <= 2) return true;
  if (L >= 4 && d <= 1) return true;
  if (b.length >= 3 && a.includes(b) && a.length <= b.length + 5) return true;
  if (a.length >= 4 && b.includes(a) && b.length <= a.length + 3) return true;
  return false;
}
/* answer may hold alternatives split by | */
const isMatch = (g, ans) => String(ans).split('|').some(x => similar(g, x));
const mainAns = ans => String(ans).split('|')[0];

/* ---------- عدم تكرار المحتوى ---------- */
const Fresh = {
  take(key, list, n, idf = x => JSON.stringify(x).slice(0, 60)) {
    let used = new Set(LS.get('used:' + key, []));
    let pool = list.filter(x => !used.has(idf(x)));
    if (pool.length < n) { used = new Set(); pool = list; LS.set('used:' + key, []); }
    const out = shuffle(pool).slice(0, n);
    out.forEach(x => used.add(idf(x)));
    LS.set('used:' + key, [...used].slice(-4000));
    return out;
  },
  left(key, list, idf = x => JSON.stringify(x).slice(0, 60)) {
    const used = new Set(LS.get('used:' + key, []));
    return list.filter(x => !used.has(idf(x))).length;
  }
};

const DATA = {};
async function loadData(name) {
  if (DATA[name]) return DATA[name];
  const r = await fetch('data/' + name + '.json');
  if (!r.ok) throw new Error('data ' + name);
  return (DATA[name] = await r.json());
}

function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), ms);
}

/* ---------- تحديث الشاشة بدون ما نعيد بناءها ----------
   نعدّل اللي تغيّر بس، عشان الكيبورد ما يتسكر والكتابة ما تضيع لما يوصل تحديث من الغرفة */
const Morph = {
  key: n => n.nodeType === 1 && n.id ? '#' + n.id : '',
  same(a, b) { return a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.tagName === b.tagName && (a.id || '') === (b.id || ''))); },
  run(root, html) {
    const t = document.createElement('template'); t.innerHTML = html;
    const act = document.activeElement;
    this.act = act && act !== document.body && root.contains(act) ? act : null;
    this.kids(root, t.content);
    this.act = null;
  },
  holds(n) { const a = this.act; if (!a || n.nodeType !== 1) return false; if (!a.id) return false; return n.id === a.id || !!n.querySelector?.('#' + CSS.escape(a.id)); },
  kids(a, b) {
    const keyed = new Map();
    for (const c of a.childNodes) { const k = this.key(c); if (k) keyed.set(k, c); }
    let cur = a.firstChild;
    for (const n of [...b.childNodes]) {
      const k = this.key(n);
      let o = null;
      if (k) { o = keyed.get(k) || null; keyed.delete(k); if (o && (!this.same(o, n) || o.parentNode !== a)) o = null; }
      else if (this.holds(n)) {
        for (let c = cur; c; c = c.nextSibling) if (!this.key(c) && c.contains(this.act) && this.same(c, n)) { o = c; break; }
      }
      if (!o && !k && cur && !this.key(cur) && this.same(cur, n) && !(this.act && cur.contains(this.act) && !this.holds(n))) o = cur;
      if (o) { if (o === cur) cur = cur.nextSibling; else a.insertBefore(o, cur); this.patch(o, n); }
      else a.insertBefore(n, cur);
    }
    while (cur) { const nx = cur.nextSibling; a.removeChild(cur); cur = nx; }
  },
  patch(o, n) {
    if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    const tag = o.tagName;
    for (const at of [...o.attributes]) if (!n.hasAttribute(at.name) && !(tag === 'DETAILS' && at.name === 'open')) o.removeAttribute(at.name);
    for (const at of [...n.attributes]) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
    const focused = o === document.activeElement;
    if (tag === 'TEXTAREA') { if (!focused && o.value !== n.value) o.value = n.value; return; }
    if (tag !== 'INPUT') this.kids(o, n);
    if ((tag === 'INPUT' || tag === 'SELECT') && !focused) {
      if (o.value !== n.value) o.value = n.value;
      if (tag === 'INPUT' && o.checked !== n.checked) o.checked = n.checked;
    }
  }
};

/* تصنيفات الألعاب بالصفحة الرئيسية */
const CATS = [['all', 'الكل'], ['fun', 'ضحك وسوالف'], ['deduce', 'خداع وتحقيق'], ['q', 'أسئلة ومعلومات'], ['fast', 'حماس وسرعة'], ['team', 'تعاون']];
const GCATS = { huroof: ['q', 'fast'], seenjeem: ['q'], feud: ['q', 'fast'], outsider: ['deduce', 'fun'], bluff: ['deduce', 'q'], letters: ['q', 'fast'], taboo: ['fast'], wave: ['team', 'fun'],
  mafia: ['deduce'], rank: ['team', 'fun'], clue1: ['team'], herd: ['fun'], most: ['fun'], wyr: ['fun'], bomb: ['fast', 'fun'], act: ['fast', 'fun'], truth: ['deduce', 'fun'],
  quiz: ['q', 'fast'], emoji: ['q', 'fun'], guess: ['q'], funny: ['fun'], never: ['fun'],
  who: ['fun', 'fast'], tf: ['q', 'fast'], draw: ['fun'], proverb: ['q'], grid: ['team', 'deduce'], chain: ['fun'], sort: ['fast', 'q'], hints: ['q', 'deduce'], dice: ['fast', 'fun'], lie: ['deduce', 'fun'], wrote: ['fun', 'deduce'], quads: ['q', 'deduce'], four: ['fast'] };

/* ---------- التطبيق ---------- */
const App = {
  games: {}, order: [],
  mode: 'local',          // local | host | player
  S: null,                // حالة اللعبة الحالية
  game: null, screen: 'home', setup: {},
  me: { name: LS.get('name', '') },
  pid: 'H',
  drafts: {}, bank: {},
  clockOff: 0,
  register(g) { this.games[g.id] = g; this.order.push(g.id); },

  boot() {
    this.roomP = (window.claude?.use?.('room') || Promise.resolve(null)).catch(() => null);
    this.sampleP = (window.claude?.use?.('sample') || Promise.resolve(null)).catch(() => null);
    this.sampleP.then(s => { this.sample = s; if (this.screen === 'setup') this.render(); });
    const root = $('#app');
    root.addEventListener('click', e => this.onClick(e));
    root.addEventListener('input', e => { if (e.target.id) this.drafts[e.target.id] = e.target.value; if (e.target.dataset.in) this.callUi(e.target.dataset.in, e.target, e); });
    root.addEventListener('change', e => { if (e.target.dataset.ch) this.callUi(e.target.dataset.ch, e.target, e); });
    root.addEventListener('pointerdown', e => { if (e.target.type === 'range') this.holding = true; });
    root.addEventListener('mousedown', e => { if (e.target.closest('[data-keep]') && document.activeElement?.tagName === 'INPUT') e.preventDefault(); });
    addEventListener('pointerup', () => { if (this.holding) { this.holding = false; if (this.pending) { this.pending = false; setTimeout(() => this.render(), 50); } } });
    root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute('role') === 'button') { e.preventDefault(); e.target.click(); } });
    root.addEventListener('submit', e => {
      e.preventDefault();
      const f = e.target, fn = f.dataset.ui;
      if (fn) this.callUi(fn, f, e);
    });
    $('#logo').onclick = () => this.goHome();
    $('#logo').onkeydown = e => { if (e.key === 'Enter') this.goHome(); };
    setInterval(() => this.tickTimers(), 200);
    setInterval(() => {
      if (this.screen === 'sync') Sync.tick();
      if (this.mode !== 'player' && this.S && this.game?.tick && this.S.ph !== 'lobby') {
        if (this.game.tick(this.S, Date.now())) this.commit();
      }
    }, 300);
    const hot = window.claude?.hot;
    hot?.snapshot?.(() => this.mode === 'local' && this.screen === 'game' ? { S: this.S, g: this.game?.id, bank: this.bank } : {});
    const startup = d => {
      if (d?.S && this.games[d.g]) { this.S = d.S; this.game = this.games[d.g]; this.bank = d.bank || {}; this.screen = 'game'; }
      this.render();
    };
    hot?.ready ? hot.ready(startup) : startup(hot?.data);
    if (this.screen === 'home') Net.autoResume();
  },

  /* ----- أحداث ----- */
  onClick(e) {
    const a = e.target.closest('[data-act]');
    if (a && !a.disabled) { this.act(JSON.parse(a.dataset.act)); return; }
    const u = e.target.closest('[data-ui]');
    if (u && u.tagName !== 'FORM' && !u.disabled) this.callUi(u.dataset.ui, u, e);
  },
  callUi(fn, el, e) {
    const [scope, name] = fn.includes('.') ? fn.split('.') : ['g', fn];
    const ctx = this.ctx();
    if (scope === 'app') return this.ui[name].call(this, el, e);
    if (scope === 'sync') return Sync.call(name, el, e);
    const f = this.game?.ui?.[name];
    if (f) f(el, ctx, e);
  },
  ctx() {
    const S = this.S || {};
    return { host: this.mode !== 'player', local: this.mode === 'local', online: this.mode !== 'local', pid: this.pid, me: S.pl?.[this.pid], S };
  },
  act(a) {
    if (!this.S) return;
    if (this.mode === 'player') return Net.send(a);
    this.handle(this.pid, a);
  },
  handle(pid, a) {
    const S = this.S;
    if (!S || !a || typeof a !== 'object') return;
    if (a.k === 'side') {
      if (S.pl[pid] && S.sides && Number.isInteger(a.v) && a.v >= 0 && a.v < S.sides.length) S.pl[pid].side = a.v;
    } else if (S.ph !== 'lobby' && this.game?.act) {
      try { this.game.act(S, pid, a, this.ctx()); } catch (err) { console.error(err); }
    }
    this.commit();
  },
  commit() { this.render(); if (this.mode === 'host') Net.publish(); },

  /* ----- العرض ----- */
  render() {
    if (this.holding) { this.pending = true; return; }
    const root = $('#app');
    const fa = document.activeElement, fid = fa && fa.id, sel = fid && fa.selectionStart;
    let html = '';
    if (this.screen === 'home') html = this.viewHome();
    else if (this.screen === 'setup') html = this.viewSetup();
    else if (this.screen === 'join') html = this.viewJoin();
    else if (this.screen === 'game') html = this.viewGame();
    else if (this.screen === 'sync') html = Sync.Z ? Sync.view() : this.viewHome();
    else if (this.screen === 'syncseat') html = Sync.viewSeat();
    try { Morph.run(root, html); } catch (e) { console.warn('morph', e); root.innerHTML = html; }
    for (const [id, v] of Object.entries(this.drafts)) { const el = document.getElementById(id); if (el && 'value' in el && el.dataset.nokeep == null && el.value !== v) el.value = v; }
    if (fid) { const el = document.getElementById(fid); if (el && el.focus && el !== document.activeElement) { el.focus(); try { if (sel != null) el.setSelectionRange(sel, sel); } catch {} } }
    this.tickTimers();
    this.badge();
  },
  netChanged() { if (this.screen === 'setup' || this.screen === 'join') this.render(); },
  badge() {
    const b = $('#netBadge');
    if (this.mode === 'local' || !Net.code) { b.classList.add('hide'); return; }
    const n = Object.values(this.S?.pl || {}).filter(p => p.on !== false).length;
    b.classList.remove('hide');
    b.textContent = 'غرفة ' + (this.mode === 'host' && Net.st !== 'ok' ? '…' : Net.code) + (this.mode === 'host' ? ' · ' + toAr(n) + ' لاعبين' : '') + (Net.ok ? '' : ' · غير متصل');
    b.style.borderColor = Net.ok && !Net.pubErr ? 'var(--teal)' : 'var(--red)';
  },
  tickTimers() {
    const now = Date.now() + (this.mode === 'player' ? this.clockOff : 0);
    document.querySelectorAll('[data-end]').forEach(el => {
      const end = +el.dataset.end, dur = +el.dataset.dur || 1;
      const left = Math.max(0, end - now);
      const bar = el.querySelector('i'); if (bar) bar.style.width = (100 * left / dur) + '%';
      const t = el.querySelector('em') || (el.tagName === 'EM' ? el : null);
      if (t) t.textContent = toAr(Math.ceil(left / 1000));
    });
  },
  timer(end, dur) {
    if (!end) return '';
    return `<div class="row" data-end="${end}" data-dur="${dur}"><div class="timer grow" style="margin:0"><i></i></div><b style="font-family:var(--t);font-size:26px;width:40px;text-align:center"><em></em></b></div>`;
  },
  async goHome() {
    if (this.mode === 'player') { if (!await ask('تبي تطلع من الغرفة؟')) return; Net.leave(); }
    this.screen = 'home';
    if (this.mode === 'host' && this.S) { this.S = { g: null, ph: 'lobby', pl: this.S.pl }; Net.publish(); }
    this.render(); scrollTo(0, 0);
  },

  /* ----- الرئيسية ----- */
  viewHome() {
    const cat = this.cat || 'all';
    const cards = this.order.filter(id => cat === 'all' || (GCATS[id] || []).includes(cat)).map(id => {
      const g = this.games[id];
      return `<div class="card ${g.cls || ''}" style="background:${g.color}" data-ui="app.open" data-g="${id}" tabindex="0" role="button">
        <div><h2>${g.title}</h2><p>${g.desc}</p><div class="tags">${g.tags.map(t => `<span>${t}</span>`).join('')}</div></div>
        <div class="ic">${g.icon}</div><div class="go" aria-hidden="true">‹</div></div>`;
    }).join('');
    const resume = Sync.saved(), ns = this.mode === 'local' ? Net.sess() : null;
    return `<section class="hero">
      <div><h1>سهرتكم تبدأ <b>هنا</b></h1>
      <p>ألعاب جماعية بالعربي تنفع لثلاثة أشخاص وأكثر، حضورياً أو عن بعد. ${WEB ? 'كل جولة أسئلة جديدة من بنك كبير. ما يحتاج تسجيل ولا تحميل: افتح الرابط والعب.' : 'كل جولة أسئلة جديدة من بنك كبير، ولو خلص المحتوى يولّد لكم الذكاء الاصطناعي أسئلة جديدة بأي موضوع تختارونه.'}</p>
      <div class="panel" style="margin-top:14px"><form class="row" data-ui="app.join">
        <div class="grow" style="flex-basis:140px"><label for="jcode">عندك رمز؟</label><input id="jcode" inputmode="numeric" maxlength="7" placeholder="الرمز اللي وصلك" autocomplete="off"></div>
        <div class="grow" style="flex-basis:140px"><label for="jname">اسمك</label><input id="jname" maxlength="16" placeholder="اسمك باللعبة" value="${esc(this.me.name)}"></div>
        <button class="btn g" style="align-self:end">انضم</button></form>
        ${ns ? `<div class="row" style="margin-top:10px"><span class="mut small grow">${ns.kind === 'host' ? 'غرفتك' : 'كنت بالغرفة'} ${esc(ns.code)} قبل شوي</span><button class="btn s w" data-ui="app.netResume">ارجع لها</button></div>` : ''}
        ${resume ? `<div class="row" style="margin-top:10px"><span class="mut small grow">عندك لعبة «${this.games[resume.g].title}» بالرمز ${resume.code}</span><button class="btn s w" data-ui="app.resume">كمّل</button></div>` : ''}</div>
      ${WEB ? '' : `<div class="okbox" style="margin-top:12px;display:block;line-height:1.9">تبون تلعبون أونلاين مع أي أحد، حتى لو ما عنده حساب Claude؟ ${webLink()}<br><span class="mut small" style="font-weight:500">نفس الألعاب، وأي أحد عنده الرابط يدخل الغرفة من جواله بدون تسجيل.</span></div>`}
      </div>
      <div class="art">${HERO_ART}</div>
    </section>
    <div class="feat"><div><b>عن بعد</b><span>واحد يختار اللعبة ويرسل لكم رمز، وكل واحد يلعب من جواله وأنتم بمكالمة</span></div>
      <div><b>محتوى ما يخلص</b><span>آلاف الأسئلة والكلمات، وما تتكرر عليك لين تخلص كلها</span></div>
      ${WEB ? '<div><b>بدون تسجيل</b><span>أي أحد عنده الرابط يدخل ويلعب من جواله، بدون حساب</span></div>' : '<div><b>بالذكاء الاصطناعي</b><span>اكتب أي موضوع (أنمي، كورة، أفلام) ويطلع لك أسئلة جديدة</span></div>'}</div>
    <div class="sec-h"><h2>اختاروا لعبتكم</h2><span class="mut small">${toAr(this.order.length)} ${this.order.length > 10 ? 'لعبة' : 'ألعاب'}</span></div>
    <div class="cats" role="group" aria-label="نوع اللعبة">${CATS.map(([k, l]) => `<button type="button" class="${cat === k ? 'on' : ''}" data-ui="app.cat" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="cards">${cards}</div>`;
  },

  /* ----- الإعداد ----- */
  viewSetup() {
    const g = this.game, st = this.setup, online = this.mode === 'host';
    const canSync = Sync.has(g.id), where = online ? 'host' : st.where === 'sync' && canSync ? 'sync' : 'local';
    const S = this.S;
    const sideCfg = g.sides || { kind: 'teams', min: 2, max: 4 };
    let sidesHtml = '';
    if (!online || sideCfg.kind === 'teams') {
      const names = st.sideNames;
      sidesHtml = `<div class="panel col"><h3 style="font-size:24px">${sideCfg.kind === 'teams' ? 'الفرق' : 'اللاعبين'}</h3>
        ${names.map((n, i) => `<div class="row"><span class="dot" style="background:${COLORS[i]}">${toAr(i + 1)}</span><input class="grow" id="side${i}" value="${esc(n)}" maxlength="18" data-nokeep data-in="app.sideName" data-i="${i}" aria-label="الاسم ${i + 1}">
        ${names.length > (sideCfg.min || 2) && !sideCfg.fixed ? `<button class="btn s k" data-ui="app.delSide" data-i="${i}" aria-label="حذف">✕</button>` : ''}</div>`).join('')}
        ${names.length < (sideCfg.max || 4) && !sideCfg.fixed ? `<button class="btn s k" data-ui="app.addSide">+ أضف</button>` : ''}
        ${online ? '<p class="mut small" style="margin:0">كل لاعب يختار فريقه من جواله.</p>' : ''}</div>`;
    }
    const bad = Net.st === 'blocked' || Net.st === 'slow';
    const lobby = online ? `<div class="panel col">${Net.statusHtml('host')}
        ${Net.code && Net.st === 'ok' ? `<div class="row" style="justify-content:space-between"><div><div class="mut small">رمز الغرفة</div><div class="code">${Net.code}</div></div>
        <button class="btn s w" data-ui="app.copyCode">انسخ الرمز</button></div>
        <p class="mut small" style="margin:0">أصحابك يفتحون نفس الرابط، ويكتبون الرمز في «عندك رمز؟» بالصفحة الرئيسية. خلك فاتح هالصفحة وأنت ترسل الرمز.</p>
        ${this.viewPlayers()}
        ${Object.keys(S?.pl || {}).length <= 1 ? WEB ? '<p class="mut small" style="margin:0">لو أحد كتب الرمز وما طلع اسمه هنا خلال ثواني، خله يتأكد من الرمز ومن الإنترنت عنده.</p>' : `<p class="mut small" style="margin:0">المتصلين بالموقع الحين غيرك: ${toAr(Net.site)}. لو أحد كتب الرمز وما طلع اسمه هنا خلال ثواني، يعني جهازه ما يقدر يتصل بالغرف (غالباً فاتح من رابط عام أو بدون تسجيل دخول)${canSync ? '، فالعبوا بـ«الرمز المشترك»' : ''}.</p>` : ''}` : ''}</div>` : '';
    const sd = Sync.defs[g.id];
    const syncPanel = where === 'sync' ? `<div class="panel col"><h3 style="font-size:24px">الرمز المشترك</h3>
        <div><label>كم واحد بتلعبون؟</label><div class="seg">${Array.from({ length: sd.max - sd.min + 1 }, (_, i) => sd.min + i).map(n => `<button type="button" class="${st.syncN === n ? 'on' : ''}" data-ui="app.opt" data-o="syncN" data-v="${n}">${toAr(n)}</button>`).join('')}</div></div>
        <div class="row" style="justify-content:space-between"><div><div class="mut small">أرسل هالرمز لأصحابك</div><div class="code">${Sync.newCode(g.id, st.syncN, st.syncMid)}</div></div>
        <button class="btn s w" data-ui="app.copySync">انسخ الرمز</button></div>
        <ol class="steps"><li>أرسل الرمز لأصحابك (واتساب مثلاً).</li><li>كل واحد يفتح نفس الرابط من جواله، يكتب الرمز في «عندك رمز؟» بالصفحة الرئيسية، ويختار رقمه. أنت رقم ١.</li><li>تكلموا بمكالمة صوتية، وانتقلوا للجولة الجاية مع بعض.</li></ol>
        <p class="mut small" style="margin:0">ما يحتاج تسجيل دخول ولا اتصال بين الأجهزة: كل الجوالات تطلع نفس الجولة من نفس الرمز، وكل واحد يشوف اللي يخصه بس.</p></div>` : '';
    const modes = WEB ? [['local', 'جهاز واحد'], ['host', 'عن بعد: كل واحد بجواله'], ...(canSync ? [['sync', 'رمز مشترك (بدون اتصال)']] : [])]
      : [['local', 'جهاز واحد'], ...(canSync ? [['sync', 'عن بعد: رمز مشترك']] : []), ['host', 'عن بعد: غرفة أونلاين']];
    const whereTxt = {
      local: canSync ? 'جهاز واحد للكل، تمررونه بينكم.' : 'جهاز واحد للكل. <b>عن بعد؟</b> اللي يقدّم يفتح اللعبة بجهازه ويشارك شاشته بالمكالمة (ديسكورد، واتساب، زوم) ويقرأ الأسئلة، والباقين يجاوبون بالصوت.',
      sync: 'كل واحد يلعب من جواله وأنتم بمكالمة. ما يحتاج أي اتصال أو تسجيل دخول، ويشتغل لأي أحد عنده الرابط.',
      host: WEB ? 'كل واحد يلعب من جواله، والأجهزة متصلة ببعض وأنت المضيف. أرسل لهم الرمز، ويشتغل لأي أحد عنده الرابط بدون تسجيل.' : 'كل الأجهزة متصلة ببعض وأنت المضيف. <b>تنبيه:</b> الغرف تشتغل بس لو كل اللاعبين مسجلين دخول في Claude ومضافين للموقع بالإيميل من زر «مشاركة». اللي يفتح من رابط عام ما يقدر يدخل.' + (canSync ? ' لو ما ضبطت معكم، استخدموا «الرمز المشترك».' : ' لو ما ضبطت معكم، العبوا بجهاز واحد مع مشاركة الشاشة.') + ' أو ' + webLink('العبوا من النسخة المستقلة') + '، والغرف فيها لأي أحد بدون حساب.'
    }[where];
    const opts = (g.settings || []).filter(o => !o.online || online).map(o => this.viewOpt(o)).join('');
    const ai = this.sample && g.ai !== false ? `<div class="ai col"><h3>محتوى جديد بالذكاء الاصطناعي</h3>
        <div class="seg">${[['bank', 'من بنك الأسئلة'], ['ai', 'ولّد لي جديد ✦']].map(([v, l]) => `<button type="button" class="${st.src === v ? 'on' : ''}" data-ui="app.opt" data-o="src" data-v='"${v}"'>${l}</button>`).join('')}</div>
        ${st.src === 'ai' ? `<input id="topic" maxlength="60" placeholder="${esc(g.topicHint || 'موضوع خاص (اختياري): مثلاً أنمي، الدوري السعودي، أفلام')}">` : ''}
        <p class="mut small" style="margin:0">التوليد يستخدم حسابك في Claude ويحتاج موافقتك أول مرة.</p></div>` : '';
    const left = g.bankLeft ? g.bankLeft() : null;
    return `<div class="screen">
      <div class="ghead"><button class="btn s k" data-ui="app.home">→ رجوع</button><h1 style="color:${g.color}">${g.title}</h1></div>
      <div class="grid2">
        <div class="col">
          <div class="panel col"><h3 style="font-size:24px">طريقة اللعب</h3><div class="mut" style="line-height:1.9">${g.how}</div>
          ${left != null ? `<span class="pill">باقي لك ${toAr(left)} ${g.unit || 'سؤال'} ما لعبتها</span>` : ''}</div>
          <div class="panel col"><h3 style="font-size:24px">وين تلعبون؟</h3>
          <div class="seg">${modes.map(([v, l]) => `<button type="button" class="${where === v ? 'on' : ''}" data-ui="app.mode" data-v="${v}">${l}</button>`).join('')}</div>
          <p class="mut small" style="margin:0">${whereTxt}</p></div>
          ${lobby}${syncPanel}
        </div>
        <div class="col">${where === 'sync' ? '' : sidesHtml + (opts ? `<div class="panel col">${opts}</div>` : '') + ai}
          <button class="btn" style="font-size:22px;min-height:60px" data-ui="app.start" ${this.busy ? 'disabled' : ''}>${this.busy ? '<span class="spin"></span> يجهز…' : where === 'sync' ? 'ابدأ (أنت لاعب ١)' : 'ابدأ اللعب'}</button>
          ${online ? `<input id="hname" maxlength="16" placeholder="اسمك" value="${esc(this.me.name)}" aria-label="اسمك" data-nokeep data-in="app.hname">` : ''}
        </div>
      </div></div>`;
  },
  viewOpt(o) {
    if (o.when && !o.when(this.setup)) return '';
    const v = this.setup[o.id];
    if (o.type === 'seg') return `<div><label>${o.label}</label><div class="seg">${o.opts.map(([val, l]) => `<button type="button" class="${v === val ? 'on' : ''}" data-ui="app.opt" data-o="${o.id}" data-v='${JSON.stringify(val)}'>${l}</button>`).join('')}</div></div>`;
    if (o.type === 'multi') {
      const opts = typeof o.opts === 'function' ? o.opts() : o.opts;
      return `<div><label>${o.label}</label><div class="seg" style="max-height:260px;overflow:auto">${opts.map(([val, l]) => `<button type="button" class="${v.includes(val) ? 'on' : ''}" data-ui="app.multi" data-o="${o.id}" data-v="${esc(val)}">${esc(l)}</button>`).join('')}</div>${o.note ? `<p class="mut small" style="margin:6px 0 0">${o.note}</p>` : ''}</div>`;
    }
    return '';
  },
  viewPlayers() {
    const S = this.S; if (!S) return '';
    const sides = S.sides;
    const pls = Object.entries(S.pl || {}).filter(([, p]) => p.on !== false);
    if (!pls.length) return '<p class="mut">بانتظار اللاعبين…</p>';
    return `<div class="plist">${pls.map(([id, p]) => `<span class="pl"><span class="dot" style="background:${sides && p.side != null ? sides[p.side]?.c : COLORS[p.ci % 8]}">${esc((p.n || '?').slice(0, 1))}</span>${esc(p.n)}${id === this.pid ? ' (أنت)' : ''}</span>`).join('')}</div>`;
  },

  /* ----- الانضمام ----- */
  viewJoin() {
    const st = Net.st, msg = this.joinMsg ? `<p class="mut">${esc(this.joinMsg)}</p>` : Net.statusHtml('player');
    const spin = st !== 'blocked' && st !== 'slow';
    return `<div class="screen center col" style="align-items:center;padding-top:30px;text-align:center">${spin ? '<span class="spin" style="width:40px;height:40px"></span>' : ''}
      <h2 style="font-size:30px">${Net.code ? 'غرفة ' + esc(Net.code) : 'الدخول للغرفة'}</h2>
      <div style="max-width:560px;text-align:start">${msg}</div>
      <button class="btn k" data-ui="app.home">رجوع</button></div>`;
  },

  /* ----- شاشة اللعب ----- */
  viewGame() {
    const S = this.S;
    if (!S) return this.viewJoin();
    if (this.mode === 'player' && (S.ph === 'lobby' || !S.g)) {
      const g = S.g && this.games[S.g];
      const me = S.pl?.[this.pid];
      return `<div class="screen col" style="align-items:center;text-align:center;padding-top:20px">
        <div class="mut">رمز الغرفة</div><div class="code">${Net.code}</div>
        <h2 style="font-size:36px;color:${g ? g.color : 'var(--cream)'}">${g ? g.title : 'المضيف يختار اللعبة…'}</h2>
        ${g ? `<p class="mut" style="max-width:36em">${g.how}</p>` : ''}
        ${S.sides ? `<div class="panel col" style="width:min(520px,100%)"><b>اختر فريقك</b><div class="seg" style="justify-content:center">${S.sides.map((s, i) => `<button type="button" class="${me?.side === i ? 'on' : ''}" style="${me?.side === i ? `background:${s.c}` : ''}" data-act='{"k":"side","v":${i}}'>${esc(s.n)}</button>`).join('')}</div></div>` : ''}
        <div class="panel" style="width:min(520px,100%)">${this.viewPlayers()}</div>
        <p class="mut">انتظر المضيف يبدأ اللعب…</p></div>`;
    }
    const g = this.games[S.g];
    if (!g) return '<p>لعبة غير معروفة</p>';
    const ctx = this.ctx();
    let body = '';
    try { body = g.view(S, ctx); } catch (err) { console.error(err); body = '<p>صار خطأ بالعرض</p>'; }
    const hostBar = ctx.host ? `<button class="btn s k" data-ui="app.endGame">إنهاء</button>` : '';
    return `<div class="screen"><div class="ghead"><h1 style="color:${g.color};font-size:34px">${g.title}</h1><span class="grow"></span>${hostBar}</div>${body}</div>`;
  },

  scores(S, opts = {}) {
    const ctx = this.ctx();
    return `<div class="scores">${S.sides.map((s, i) => `<div class="sc ${opts.turn === i ? 'on' : ''} ${ctx.host && opts.adj ? 'adjc' : ''}" style="background:${s.c}"><span>${esc(s.n)}</span>
      ${ctx.host && opts.adj ? `<div class="adj"><button data-act='{"k":"adj","i":${i},"d":-${opts.step || 100}}' aria-label="نقص">−</button></div>` : ''}<b>${toAr(s.s)}</b>
      ${ctx.host && opts.adj ? `<div class="adj"><button data-act='{"k":"adj","i":${i},"d":${opts.step || 100}}' aria-label="زيد">+</button></div>` : ''}</div>`).join('')}</div>`;
  },
  /* ناخذ النص المكتوب ونفضي الخانة فوراً عشان تقدر تكتب اللي بعده */
  take(id, keep) {
    const el = document.getElementById(id), t = String(this.drafts[id] ?? el?.value ?? '').trim();
    this.drafts[id] = ''; if (el) el.value = '';
    if (keep && el && document.activeElement !== el) try { el.focus({ preventScroll: true }); } catch {}
    return t;
  },
  mySide() { const p = this.S?.pl?.[this.pid]; return p ? p.side : null; },
  sideOf(S, pid) { return S.pl?.[pid]?.side; },
  nameOf(S, pid) { return S.pl?.[pid]?.n || 'لاعب'; },

  /* ----- الذكاء الاصطناعي ----- */
  async ai(prompt, tier = 'default') {
    const sample = this.sample || await this.sampleP;
    if (!sample) throw { code: 'none' };
    return sample.json(prompt, { modelTier: tier, cache: false });
  },
  aiErr(e) {
    const m = { not_granted: 'ما تم السماح باستخدام Claude، بنكمل من بنك الأسئلة', rate_limited: 'وصلت الحد المسموح حالياً، جرب بعد شوي', invalid_json: 'الرد ما وصل كامل، جرب مرة ثانية', refused: 'ما قدر يولّد هالموضوع، جرب موضوع ثاني' };
    toast(m[e?.code] || 'ما قدرنا نولّد محتوى الحين، بنكمل من البنك');
  },

  /* ----- أزرار عامة ----- */
  ui: {
    open(el) {
      const g = this.games[el.dataset.g];
      this.game = g; this.screen = 'setup';
      const sc = g.sides || { kind: 'teams', min: 2, max: 4 };
      const defNames = sc.kind === 'teams' ? ['الفريق الأحمر', 'الفريق الأخضر', 'الفريق الأصفر', 'الفريق البنفسجي'] : ['لاعب ١', 'لاعب ٢', 'لاعب ٣', 'لاعب ٤', 'لاعب ٥', 'لاعب ٦', 'لاعب ٧', 'لاعب ٨'];
      const saved = LS.get('sides:' + sc.kind, null);
      this.setup = { src: 'bank', sideNames: (saved || defNames).slice(0, Math.max(sc.def || sc.min || 2, Math.min(saved?.length || 0, sc.max || 4))) };
      if (sc.fixed) this.setup.sideNames = (saved || defNames).slice(0, sc.fixed);
      while (this.setup.sideNames.length < (sc.fixed || sc.min || 2)) this.setup.sideNames.push(defNames[this.setup.sideNames.length]);
      (g.settings || []).forEach(o => this.setup[o.id] = typeof o.def === 'function' ? o.def() : JSON.parse(JSON.stringify(o.def)));
      const sd = Sync.defs[g.id];
      this.setup.where = this.where || 'local';
      if (sd) { this.setup.syncMid = 1000 + rnd(9000); this.setup.syncN = Math.min(sd.max, Math.max(sd.min, LS.get('syncN', sc.def || 3))); }
      this.drafts = {};
      if (this.mode === 'host') this.lobbyState();
      const go = () => { this.render(); scrollTo(0, 0); };
      g.preload ? g.preload().then(go, go) : go();
    },
    home() { this.goHome(); },
    cat(el) { this.cat = el.dataset.v; this.render(); },
    mode(el) {
      const v = el.dataset.v;
      if (v === 'local' || v === 'sync') {
        if (this.mode === 'host') Net.leave();
        this.mode = 'local'; this.S = null; this.setup.where = this.where = v; this.render(); return;
      }
      this.setup.where = this.where = 'host';
      if (this.mode === 'host' && Net.nr && Net.st !== 'blocked') return;
      if (this.mode === 'host') Net.leave();
      Net.host();
    },
    opt(el) { this.setup[el.dataset.o] = JSON.parse(el.dataset.v); this.render(); },
    multi(el) {
      const a = this.setup[el.dataset.o], v = el.dataset.v, i = a.indexOf(v);
      if (i >= 0) a.splice(i, 1); else a.push(v);
      this.render();
    },
    sideName(el) { this.setup.sideNames[+el.dataset.i] = el.value; LS.set('sides:' + (this.game.sides?.kind || 'teams'), this.setup.sideNames); if (this.mode === 'host') { this.lobbyState(true); } },
    addSide() { const k = this.game.sides?.kind || 'teams'; this.setup.sideNames.push(k === 'teams' ? 'فريق ' + toAr(this.setup.sideNames.length + 1) : 'لاعب ' + toAr(this.setup.sideNames.length + 1)); if (this.mode === 'host') this.lobbyState(true); this.render(); },
    delSide(el) { this.setup.sideNames.splice(+el.dataset.i, 1); if (this.mode === 'host') this.lobbyState(true); this.render(); },
    hname(el) { this.me.name = Wire.str(el.value).trim(); LS.set('name', this.me.name); if (this.S?.pl?.H) { this.S.pl.H.n = this.me.name || 'المضيف'; Net.publish(); } },
    copySync() { const c = Sync.newCode(this.game.id, this.setup.syncN, this.setup.syncMid); navigator.clipboard?.writeText(c).then(() => toast('انسخ الرمز'), () => toast('الرمز: ' + c)); },
    resume() { const z = Sync.saved(); if (z) Sync.enter(z.code, z.me, z); },
    netResume() { Net.resume(); },
    copyCode() { navigator.clipboard?.writeText(Net.code).then(() => toast('انسخ الرمز'), () => toast('الرمز: ' + Net.code)); },
    async start() {
      const g = this.game, st = { ...this.setup, topic: (this.drafts.topic || '').trim() };
      if (this.mode !== 'host' && st.where === 'sync' && Sync.has(g.id)) { LS.set('syncN', st.syncN); return Sync.enter(Sync.newCode(g.id, st.syncN, st.syncMid), 1); }
      if (this.mode === 'host' && (Net.st === 'blocked' || !Net.nr)) { toast('الغرفة مو شغالة. جرّب «الرمز المشترك» أو جهاز واحد', 4000); return; }
      const online = this.mode === 'host';
      const sc = g.sides || { kind: 'teams' };
      let sides, pl = online ? this.S.pl : {};
      if (online && sc.kind === 'players') {
        const ids = Object.keys(pl).filter(id => pl[id].on !== false);
        if (ids.length < (sc.minOnline || 2)) { toast('تحتاج ' + toAr(sc.minOnline || 2) + ' لاعبين على الأقل بالغرفة'); return; }
        Object.values(pl).forEach(p => { delete p.side; });   // نمسح فرق اللعبة اللي قبل عشان ما تنحسب نقاط أحد لغيره
        sides = ids.map((id, i) => { pl[id].side = i; return { n: pl[id].n, c: COLORS[i % 8], s: 0 }; });
      } else {
        sides = st.sideNames.map((n, i) => ({ n: (n || '').trim() || 'فريق ' + toAr(i + 1), c: COLORS[i], s: 0 }));
      }
      this.busy = true; this.render();
      try {
        const S = await g.start(st, sides, pl, { online });
        if (!S) { this.busy = false; this.render(); return; }
        S.g = g.id; S.pl = pl; S.sides = S.sides || sides;
        this.S = S; this.screen = 'game';
        this.busy = false; this.drafts = {};
        this.commit(); scrollTo(0, 0);
      } catch (e) { console.error(e); this.busy = false; toast('ما قدرنا نبدأ اللعبة'); this.render(); }
    },
    async endGame() {
      if (!await ask('تبي تنهي اللعبة وترجع للإعدادات؟')) return;
      this.screen = 'setup';
      if (this.mode === 'host') this.lobbyState(); else this.S = null;
      this.render(); scrollTo(0, 0);
    },
    join(el) {
      const code = (this.drafts.jcode || $('#jcode').value || '').replace(/[٠-٩]/g, d => AR_DIG.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g, '');
      const name = Wire.str(this.drafts.jname ?? $('#jname').value ?? '').trim();
      if (code.length === 6) { if (!Sync.askSeat(code)) toast('الرمز غلط، تأكد منه'); return; }
      if (code.length !== 5) { toast(code ? 'الرمز لازم يكون ٥ أرقام (غرفة) أو ٦ أرقام (رمز مشترك)' : 'اكتب الرمز'); return; }
      if (!name) { toast('اكتب اسمك'); return; }
      this.me.name = name; LS.set('name', name);
      Net.joinAs(code);
    }
  },
  lobbyState(keep) {
    const pl = this.S?.pl || { H: { n: this.me.name || 'المضيف', ci: 0, side: 0 } };
    const g = this.game, sc = g?.sides || { kind: 'teams' };
    const sides = g && sc.kind === 'teams' ? this.setup.sideNames.map((n, i) => ({ n: n || 'فريق ' + toAr(i + 1), c: COLORS[i], s: 0 })) : null;
    if (sides) Object.values(pl).forEach((p, i) => { if (p.side == null || p.side >= sides.length) p.side = i % sides.length; });
    this.S = { g: g?.id || null, ph: 'lobby', pl, sides };
    Net.publish();
  }
};

/* نافذة تأكيد داخل الصفحة (confirm مرفوض داخل الإطار) */
function ask(msg, yes = 'إيه', no = 'لا') {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="col"><h2 style="font-size:26px"></h2><div class="row"><button class="btn r" data-y></button><button class="btn k" data-n></button></div></div>`;
    m.querySelector('h2').textContent = msg; m.querySelector('[data-y]').textContent = yes; m.querySelector('[data-n]').textContent = no;
    const done = v => { m.remove(); removeEventListener('keydown', k); res(v); };
    const k = e => { if (e.key === 'Escape') done(false); };
    m.onclick = e => { if (e.target.closest('[data-y]')) done(true); else if (e.target.closest('[data-n]') || e.target === m) done(false); };
    addEventListener('keydown', k);
    document.body.append(m); m.querySelector('[data-y]').focus();
  });
}

/* نافذة اختيار من عدة خيارات. ترجع رقم الخيار، أو -1 لو ألغى */
function choose(msg, opts) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="col"><h2 style="font-size:24px;line-height:1.4"></h2><div class="col" data-o></div><button class="btn k" data-n>إلغاء</button></div>`;
    m.querySelector('h2').textContent = msg;
    const box = m.querySelector('[data-o]');
    opts.forEach(([l, c], i) => { const b = document.createElement('button'); b.className = 'btn' + (c ? '' : ' w'); b.textContent = l; if (c) { b.style.background = c; b.style.color = '#fff'; } b.dataset.i = i; box.append(b); });
    const done = v => { m.remove(); removeEventListener('keydown', k); res(v); };
    const k = e => { if (e.key === 'Escape') done(-1); };
    m.onclick = e => { const b = e.target.closest('[data-i]'); if (b) done(+b.dataset.i); else if (e.target.closest('[data-n]') || e.target === m) done(-1); };
    addEventListener('keydown', k);
    document.body.append(m);
  });
}

/* ---------- الشبكة: غرف بالرمز عبر presence ---------- */
/* المنصة تقبل في presence مفاتيح مثل المعرّفات فقط ونصوص بدون رموز مخفية، فنرمّز كل شي قبل الإرسال */
const Wire = {
  RES: new Set(['prototype', '__proto__', ...Object.getOwnPropertyNames(Object.prototype)]),
  BAD: /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0\uFFF0-\uFFFB\uE000-\uF8FF]/g,
  str(s) {
    s = String(s).replace(/[\t\n\r]+/g, ' ').replace(this.BAD, '')
      .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
      .replace(/([\uFE00-\uFE0F])[\uFE00-\uFE0F]+/g, '$1');
    if (s.length > 330) { const te = new TextEncoder(); while (te.encode(s).length > 1000) s = s.slice(0, -10); }
    return s;
  },
  ek(k) { return /^[A-Za-z][A-Za-z0-9]{0,40}$/.test(k) && !this.RES.has(k) ? k : '_' + String(k).replace(/[^A-Za-z0-9]/g, c => '_' + c.charCodeAt(0).toString(16).padStart(4, '0')); },
  dk(k) { return k[0] === '_' ? k.slice(1).replace(/_([0-9a-f]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16))) : k; },
  enc(v) {
    if (v === null) return null;
    const t = typeof v;
    if (t === 'string') return this.str(v);
    if (t === 'number') return Number.isFinite(v) ? v : null;
    if (t === 'boolean') return v;
    if (Array.isArray(v)) return v.map(x => { const e = this.enc(x); return e === undefined ? null : e; });
    if (t === 'object') { const o = {}; for (const k of Object.keys(v)) { const e = this.enc(v[k]); if (e !== undefined) o[this.ek(k)] = e; } return o; }
    return undefined;
  },
  dec(v) {
    if (Array.isArray(v)) return v.map(x => this.dec(x));
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) { const d = this.dk(k); if (d !== '__proto__') o[d] = this.dec(v[k]); } return o; }
    return v;
  },
  bytes(v) { return new TextEncoder().encode(JSON.stringify(v)).length; }
};
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);
const DEAD = ['not_granted', 'revoked', 'capability_disabled', 'capability_removed', 'transform_error', 'not_permitted'];

const Net = {
  room: null, lob: null, nr: null, code: null, ok: false, seq: 0, q: [], seen: {}, pubT: 0, hostSeen: 0, v: 0,
  st: 'idle',          // idle | connecting | ok | slow | blocked
  err: '', since: 0, everOk: false, pubErr: '',
  rp: [], lp: [],      // الموجودين: بالغرفة المسماة / بالردهة العامة للموقع
  site: 0, otherHosts: 0, inRoom: 0,
  async getRoom() {
    if (this.room) return this.room;
    this.room = await withTimeout(App.roomP, 20000).catch(() => null);
    if (this.room && !this.lobW) {
      // الردهة: كل اللي فاتحين الموقع. نستخدمها قناة ثانية احتياط، وعشان نعرف مين متصل
      this.lobW = true;
      try { this.room.onPeers(ch => { this.lp = ch.peers; this.merge(); }, e => console.warn('lobby', e?.code)); } catch (e) { console.warn(e); }
    }
    return this.room;
  },
  /* نفتح غرفة باسم الرمز، ولو المنصة ما سمحت بالغرف المسماة نكتفي بالردهة */
  async open(room, c) {
    try { return [await withTimeout(room.join('sahra-' + c), 12000), room]; }
    catch (e) {
      if (['not_permitted', 'limit_reached', 'timeout', 'upstream_error'].includes(e?.code)) { console.warn('named room failed, lobby only', e?.code); return [room, null]; }
      throw e;
    }
  },
  chans() { return [this.nr, this.lob].filter(Boolean); },
  pres(patch) { return Promise.all(this.chans().map(c => c.presence(patch))); },
  reset() { this.st = 'connecting'; this.err = ''; this.since = Date.now(); this.everOk = false; this.ok = false; this.pubErr = ''; this.rp = []; this.inRoom = 0; },
  fail(code) {
    this.st = 'blocked'; this.err = code || 'none';
    App.render();
  },
  watch(nr) {
    nr.onPeers(ch => { if (nr === this.nr) { this.rp = ch.peers; this.merge(); } }, e => this.onErr(e, nr));
    nr.onConnection(c => {
      if (nr !== this.nr) return;
      this.ok = c;
      if (c) { this.everOk = true; if (this.st !== 'blocked') this.st = 'ok'; }
      App.badge(); App.netChanged();
    }, e => this.onErr(e, nr));
    clearTimeout(this.slowT);
    this.slowT = setTimeout(() => { if (this.nr === nr && !this.everOk && this.st === 'connecting') { this.st = 'slow'; App.netChanged(); } }, 9000);
  },
  /* نجمع الموجودين من القناتين */
  merge() {
    const code = this.code, others = this.lp.filter(p => !p.sameTab);
    this.site = others.length;
    this.otherHosts = others.filter(p => p.presence?.r === 'h' && p.presence?.c && p.presence.c !== code).length;
    if (!code || App.mode === 'local') return;
    const all = [...this.rp, ...this.lp.filter(p => p.presence?.c === code)];
    this.inRoom = new Set(all.filter(p => !p.sameTab).map(p => p.peer)).size;
    this.onPeers(all);
  },
  onErr(e, nr) {
    if (nr !== this.nr) return;
    const code = e?.code || 'upstream_error';
    console.warn('room error', code, e?.message);
    if (DEAD.includes(code)) { if (!this.lob || !this.everOk) this.fail(code); return; }
    // انقطعت الغرفة لسبب مؤقت: نرجع ندخلها بنفس الرمز
    if (this.rejoining) return;
    this.rejoining = true; this.ok = false; App.badge();
    setTimeout(async () => {
      try {
        const room = await this.getRoom(); if (!room || this.nr !== nr) return;
        [this.nr, this.lob] = await this.open(room, this.code);
        this.watch(this.nr);
        if (App.mode === 'player') this.nr.presence(this.playerPres()).catch(() => {});
        else this.publish();
      } catch (er) { if (DEAD.includes(er?.code)) this.fail(er.code); else toast('انقطع الاتصال بالغرفة'); }
      finally { this.rejoining = false; }
    }, 1500);
  },
  playerPres() { return Wire.enc({ r: 'p', c: this.code, n: App.me.name.slice(0, 16), a: this.q }); },
  async host(code, S0) {
    App.busy = true; this.reset(); this.code = null; App.render();
    const room = await this.getRoom();
    App.busy = false;
    App.mode = 'host';
    if (S0) App.S = S0; else { App.S = null; App.lobbyState(); }
    if (!room) { this.fail('none'); return; }
    try {
      if (!this.nr) {
        const c = code || String(10000 + rnd(90000));
        [this.nr, this.lob] = await this.open(room, c);
        this.code = c; LS.set('playSess', null);
        if (!code) { this.seen = {}; this.v = 0; }
        this.watch(this.nr);
        if (this.nr.connected?.()) { this.ok = this.everOk = true; this.st = 'ok'; }
      }
      if (S0) this.publish(); else App.lobbyState();
      App.render();
    } catch (e) { console.warn(e); this.nr = null; this.fail(e?.code || 'join'); }
  },
  async joinAs(code) {
    App.screen = 'join'; this.reset(); this.code = code; App.joinMsg = ''; App.render();
    const room = await this.getRoom();
    if (!room) { this.fail('none'); return; }
    try {
      if (this.nr && this.nr !== room) await this.nr.leave().catch(() => {});
      [this.nr, this.lob] = await this.open(room, code);
      LS.set('hostSess', null);
      this.code = code; App.mode = 'player'; App.S = null; App.pid = null; this.q = []; this.seq = Date.now(); this.hostSeen = 0;
      this.watch(this.nr);
      if (this.nr.connected?.()) { this.ok = this.everOk = true; this.st = 'ok'; }
      this.pres(this.playerPres()).catch(e => console.warn('presence', e));
      LS.set('playSess', { code, n: App.me.name, t: Date.now() });
      this.merge();
      App.render();
      clearInterval(this.waitI);
      this.waitI = setInterval(() => { if (App.mode !== 'player' || App.screen !== 'join') clearInterval(this.waitI); else App.render(); }, 2000);
    } catch (e) { console.warn(e); this.nr = null; this.fail(e?.code || 'join'); }
  },
  leave() {
    if (this.nr && this.nr !== this.room) this.nr.leave().catch(() => {});
    this.room?.presence({ r: null, c: null, n: null, s: null, v: null, now: null, a: null }).catch(() => {});
    this.nr = null; this.lob = null; this.code = null; this.st = 'idle'; this.err = ''; this.rp = [];
    clearInterval(this.waitI); clearTimeout(this.slowT); clearTimeout(this.pubT);
    LS.set('hostSess', null); LS.set('playSess', null);
    App.mode = 'local'; App.S = null; App.pid = 'H';
  },
  onPeers(peers) {
    if (App.mode === 'host') {
      const S = App.S; if (!S) return;
      const live = new Set();
      let changed = false;
      for (const p of peers) {
        const pr = p.presence || {};
        if (p.sameTab || pr.r !== 'p' || pr.c !== this.code) continue;
        live.add(p.peer);
        const n = Wire.str(pr.n || 'لاعب').slice(0, 16) || 'لاعب';
        if (!S.pl[p.peer]) {
          const ci = Object.keys(S.pl).length;
          S.pl[p.peer] = { n, ci, on: true };
          if (S.sides && S.ph === 'lobby') S.pl[p.peer].side = ci % S.sides.length;
          changed = true;
        } else if (S.pl[p.peer].n !== n || S.pl[p.peer].on === false) { S.pl[p.peer].n = n; S.pl[p.peer].on = true; changed = true; }
        const acts = Array.isArray(pr.a) ? pr.a : [];
        for (const it of acts) {
          if (!Array.isArray(it)) continue;
          const sq = it[0], a = Wire.dec(it[1]);
          if (typeof sq === 'number' && sq > (this.seen[p.peer] || 0)) { this.seen[p.peer] = sq; App.handle(p.peer, a); }
        }
      }
      for (const [id, p] of Object.entries(S.pl)) if (id !== 'H' && !live.has(id) && p.on !== false) { p.on = false; changed = true; }
      // رجع نفس اللاعب باتصال جديد (مثلاً انعادت صفحته): ياخذ مكانه القديم بنفس الاسم
      if (S.ph !== 'lobby') for (const [id, q] of Object.entries(S.pl)) {
        if (id === 'H' || q.on !== false || q.side == null) continue;
        const nw = Object.entries(S.pl).find(([id2, r]) => id2 !== id && id2 !== 'H' && r.on !== false && r.side == null && r.n === q.n);
        if (nw) { nw[1].side = q.side; nw[1].ci = q.ci; delete S.pl[id]; changed = true; }
      }
      if (changed) App.commit(); else if (App.screen === 'setup') App.netChanged();
    } else if (App.mode === 'player') {
      const me = peers.find(p => p.sameTab); if (me) App.pid = me.peer;
      let h = null;
      for (const p of peers) if (!p.sameTab && p.presence?.r === 'h' && p.presence?.c === this.code && p.presence.s && (!h || (p.presence.now || 0) > (h.presence.now || 0))) h = p;
      if (!h) { if (App.S) { App.S = null; App.joinMsg = 'المضيف طلع من الغرفة… ننتظره يرجع'; App.screen = 'join'; App.render(); } return; }
      const pr = h.presence;
      if (pr.v === this.hostSeen && pr.now === this.hostNow && App.S) return;
      this.hostSeen = pr.v; this.hostNow = pr.now;
      App.S = Wire.dec(pr.s); App.clockOff = (pr.now || Date.now()) - Date.now();
      App.game = App.games[App.S?.g] || null;
      App.screen = 'game'; App.joinMsg = '';
      if (Date.now() - (this.lastSave || 0) > 5000) { this.lastSave = Date.now(); LS.set('playSess', { code: this.code, n: App.me.name, t: Date.now() }); }
      App.render();
    }
  },
  publish() {
    if (App.mode !== 'host' || !this.nr) return;
    clearTimeout(this.pubT);
    this.pubT = setTimeout(() => {
      const S = App.S;
      let s = S;
      if (S && S.ph !== 'lobby' && App.game?.pub && S.g === App.game.id) { try { s = App.game.pub(S); } catch (e) { console.warn(e); } }
      this.v = (this.v || 0) + 1;
      const msg = Wire.enc({ r: 'h', c: this.code, n: (App.me.name || 'المضيف').slice(0, 16), s, v: this.v, now: Date.now() });
      const size = Wire.bytes(msg);
      if (size > 4000) console.warn('presence size', size);
      this.nr.presence(msg).then(() => { if (this.pubErr) { this.pubErr = ''; App.badge(); } }, e => {
        console.warn('presence', e, size);
        this.pubErr = e?.code || 'err'; App.badge();
        if (DEAD.includes(e?.code)) this.fail(e.code);
      });
      this.lob?.presence(msg).catch(e => console.warn('lobby presence', e?.code));
      this.saveSess();
    }, 60);
  },
  saveSess() {
    if (App.mode !== 'host' || !this.code) return;
    LS.set('hostSess', { code: this.code, g: App.game?.id || null, S: App.S, setup: App.setup, bank: App.bank, seen: this.seen, v: this.v, scr: App.screen, t: Date.now() });
  },
  /* لو الصفحة انعادت (مثلاً طلعت للواتساب ورجعت)، نرجعك لنفس الغرفة بنفس الرمز */
  sess() {
    const now = Date.now(), h = LS.get('hostSess', null), p = LS.get('playSess', null);
    if (h?.code && now - h.t < 45 * 60e3 && (!h.g || App.games[h.g])) return { kind: 'host', ...h };
    if (p?.code && now - p.t < 45 * 60e3) return { kind: 'player', ...p };
    return null;
  },
  async resume(s) {
    s = s || this.sess(); if (!s) return;
    if (s.kind === 'player') { if (s.n) App.me.name = s.n; return this.joinAs(s.code); }
    const g = s.g ? App.games[s.g] : null;
    App.game = g; App.setup = s.setup || {}; App.bank = s.bank || {};
    if (g?.preload) await g.preload().catch(() => {});
    this.seen = s.seen || {}; this.v = (s.v || 0) + 1;
    App.screen = s.scr === 'game' && s.S?.ph !== 'lobby' && g ? 'game' : g ? 'setup' : 'home';
    await this.host(s.code, s.S);
    App.render();
  },
  autoResume() {
    const s = this.sess();
    if (s && Date.now() - s.t < 4 * 60e3) { toast('رجعناك لغرفتك ' + s.code); this.resume(s); }
  },
  send(a) {
    if (!this.nr) return;
    if (!this.ok) toast('الاتصال مقطوع… بنرسلها أول ما يرجع');
    this.seq++; this.q.push([this.seq, a]); this.q = this.q.slice(-6);
    this.pres({ a: Wire.enc(this.q) }).catch(e => console.warn(e));
  },
  /* رسالة الحالة لكل من المضيف واللاعب */
  statusHtml(role) {
    const st = this.st;
    const syncTip = `<span><b>الحل الأسهل:</b> ${webLink('افتحوا نسخة سهرة المستقلة')}. فيها نفس الألعاب، والغرف تشتغل لأي أحد عنده الرابط بدون حساب Claude.</span><span><b>أو</b> العبوا بـ<b>«الرمز المشترك»</b>. يشتغل لأي أحد عنده الرابط وما يحتاج اتصال أبد. اللي يختار اللعبة يضغط «عن بعد: رمز مشترك» ويرسل لكم رمز من ٦ أرقام (موجود في برا السالفة، الموجة، قول بس لا تقول، اسم جماد).</span>`;
    if (WEB && (st === 'blocked' || st === 'slow')) {
      return `<div class="warnbox col"><b>${st === 'slow' ? 'الاتصال بخادم الغرف متأخر…' : 'ما قدرنا نتصل بخادم الغرف.'}</b>
        <span>تأكد إن الإنترنت شغال عندك، وجرّب مرة ثانية بعد شوي.</span>
        <span>ولو ما ضبط، تقدرون تلعبون بـ<b>«الرمز المشترك»</b> (ما يحتاج اتصال)، أو بجهاز واحد مع مشاركة الشاشة.</span>
        ${role === 'host' && App.game && Sync.has(App.game.id) ? `<button class="btn g" data-ui="app.mode" data-v="sync">العبوا بالرمز المشترك</button>` : ''}
        ${st === 'slow' ? '<span class="mut small">لو تأخر شوي بس، انتظر ثواني ويتصل لحاله.</span>' : ''}</div>`;
    }
    if (st === 'blocked' || st === 'slow') {
      const why = st === 'slow' ? 'جهازك ما قدر يتصل بالغرف للحين.' : this.err === 'none' || this.err === 'not_granted' ? 'جهازك ما يقدر يدخل الغرف الأونلاين.' : 'ما قدرنا نفتح الغرفة.';
      return `<div class="warnbox col"><b>${why}</b>
        <span>الغرف الأونلاين ميزة من Claude، وتشتغل بس للي <b>مسجّل دخول في Claude</b> و<b>مضاف للموقع بالإيميل</b> من زر «مشاركة». اللي يفتح الموقع من <b>رابط عام</b> أو بدون تسجيل دخول ما يقدر يدخل أي غرفة.</span>
        ${syncTip}
        ${role === 'host' && App.game && Sync.has(App.game.id) ? `<button class="btn g" data-ui="app.mode" data-v="sync">العبوا بالرمز المشترك</button>` : ''}
        ${st === 'slow' ? '<span class="mut small">لو تأخر شوي بس، انتظر ثواني ويتصل لحاله.</span>' : ''}</div>`;
    }
    if (role === 'host') {
      if (st === 'ok' && this.code) return `<div class="okbox">🟢 الغرفة جاهزة. أرسل الرمز لأصحابك${this.pubErr ? ' <b style="color:var(--red)">(فيه مشكلة بالإرسال)</b>' : ''}</div>`;
      return `<div class="okbox wait"><span class="spin"></span> جاري تجهيز الغرفة… الرمز يطلع أول ما تتصل</div>`;
    }
    // لاعب ينتظر
    if (st !== 'ok') return `<p class="mut">جاري الاتصال بالغرفة ${esc(this.code || '')}…</p>`;
    const secs = (Date.now() - this.since) / 1000;
    if (secs < 6) return `<p class="mut">دخلت الغرفة، ندوّر على المضيف…</p>`;
    if (WEB) return `<div class="warnbox col"><b>ما لقينا المضيف بالغرفة ${esc(this.code || '')}.</b>
      <span>${this.inRoom ? `فيه ${toAr(this.inRoom)} غيرك بالغرفة، بس ولا واحد منهم مضيف.` : 'ما فيه أحد غيرك بهالغرفة.'}</span>
      <span>تأكد من الرمز (٥ أرقام)، وإن المضيف فاتح صفحة اللعبة ومكتوب عنده «🟢 الغرفة جاهزة». لو المضيف طلع ورجع للصفحة، بيطلع لك تلقائي، خلك هنا.</span></div>`;
    const why = this.otherHosts
      ? `فيه مضيف متصل الحين بس غرفته برمز ثاني غير ${esc(this.code)}. تأكد من الرمز، أو يمكن المضيف سوّى رمز جديد.`
      : this.site === 0 && !this.inRoom
        ? 'جهازك متصل، بس ما فيه أي أحد غيرك متصل بالموقع الحين. يعني جهاز المضيف مو متصل بالغرف: غالباً فاتح الموقع من <b>رابط عام</b> أو بدون تسجيل دخول في Claude (هذولي المنصة ما تسمح لهم بالغرف)، أو طلع من الصفحة وانقطعت عنده.'
        : `فيه ${toAr(Math.max(this.site, this.inRoom))} متصلين بالموقع الحين، بس ولا واحد منهم مضيف بهالرمز.`;
    return `<div class="warnbox col"><b>ما لقينا المضيف بالغرفة ${esc(this.code || '')}.</b>
      <span>${why}</span>
      <span>لو المضيف رجع للصفحة، بيطلع لك تلقائي، خلك هنا.</span>
      ${syncTip}</div>`;
  }
};

const HERO_ART = `<svg viewBox="0 0 400 320" width="100%" height="100%" role="img" aria-label="بطاقات ألعاب ملونة">
<g stroke="#0d0a12" stroke-width="5" stroke-linejoin="round">
<rect x="40" y="60" width="170" height="210" rx="26" fill="#25c2a6" transform="rotate(-10 125 165)"/>
<rect x="190" y="40" width="170" height="210" rx="26" fill="#ff5a4e" transform="rotate(9 275 145)"/>
<rect x="115" y="80" width="170" height="210" rx="26" fill="#ffc93c"/>
<g transform="translate(140 120)"><polygon points="30,0 60,17 60,52 30,69 0,52 0,17" fill="#fbf1dc"/><polygon points="90,0 120,17 120,52 90,69 60,52 60,17" fill="#ff5a4e"/><polygon points="60,52 90,69 90,104 60,121 30,104 30,69" fill="#25c2a6"/></g>
<rect x="255" y="190" width="110" height="80" rx="20" fill="#fbf1dc"/><rect x="290" y="250" width="40" height="30" fill="#fbf1dc" stroke="none"/>
<path d="M300 268 l-14 24 34-22" fill="#fbf1dc"/>
<rect x="20" y="200" width="90" height="70" rx="18" fill="#7b5cff"/></g>
<text x="211" y="215" font-family="Lalezar,sans-serif" font-size="44" fill="#17131f" stroke="none">ح</text><text x="173" y="168" font-family="Lalezar,sans-serif" font-size="34" fill="#17131f">س</text><text x="232" y="168" font-family="Lalezar,sans-serif" font-size="34" fill="#fff">ج</text>
<g fill="#17131f"><circle cx="288" cy="230" r="8"/><circle cx="310" cy="230" r="8"/><circle cx="332" cy="230" r="8"/></g>
<text x="65" y="250" font-family="Lalezar,sans-serif" font-size="46" fill="#fff" text-anchor="middle">؟</text>
</svg>`;
