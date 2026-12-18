/* الرمز المشترك — لعب عن بعد بدون أي اتصال:
   كل الأجهزة تولّد نفس المحتوى من نفس الرمز ورقم الجولة، وكل واحد يشوف اللي يخصه بس. */
(() => {
  function seedOf(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }
  function rng(...parts) {
    let a = seedOf(parts.join('|'));
    return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const sshuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const memo = {};
  const cached = (k, f) => memo[k] || (memo[k] = f());
  const seat = (Z, s) => `لاعب ${toAr(s)}${s === Z.me ? ' (أنت)' : ''}`;

  const Sync = {
    ids: ['outsider', 'wave', 'taboo', 'letters'],   // أول رقم بالرمز = اللعبة، آخر رقم = عدد اللاعبين
    defs: {},
    Z: null,
    def(id, d) { this.defs[id] = d; },
    has(id) { return !!this.defs[id]; },
    newCode(id, n, mid) { return String(this.ids.indexOf(id) + 1) + String(mid) + String(n); },
    parse(code) {
      if (!/^\d{6}$/.test(code)) return null;
      const id = this.ids[+code[0] - 1], n = +code[5], d = this.defs[id];
      if (!d || !App.games[id] || n < d.min || n > d.max) return null;
      return { id, n };
    },
    save() { if (this.Z) LS.set('sync', { ...this.Z, t: Date.now() }); },
    saved() { const z = LS.get('sync', null); return z && z.code && Date.now() - (z.t || 0) < 8 * 3600e3 && this.parse(z.code) ? z : null; },
    async enter(code, me, resume) {
      const p = this.parse(code); if (!p) { toast('الرمز غلط، تأكد منه'); return; }
      const d = this.defs[p.id];
      try { if (d.prep) await d.prep(); } catch (e) { console.error(e); toast('ما قدرنا نحمّل اللعبة، جرب مرة ثانية'); return; }
      if (App.mode === 'host') Net.leave();
      App.mode = 'local'; App.S = null; App.drafts = {};
      App.game = App.games[p.id];
      this.Z = resume && resume.code === code ? resume : { code, g: p.id, n: p.n, me, r: 1, l: {}, sc: Array(p.n).fill(0), tot: 0 };
      this.Z.me = me;
      App.screen = 'sync'; this.save(); App.render(); scrollTo(0, 0);
    },
    askSeat(code) {
      const p = this.parse(code); if (!p) return false;
      this.pending = code; App.game = App.games[p.id]; App.screen = 'syncseat'; App.render(); scrollTo(0, 0);
      return true;
    },
    viewSeat() {
      const code = this.pending, p = this.parse(code), g = App.games[p.id];
      return `<div class="screen col" style="align-items:center;text-align:center;padding-top:16px">
        <h1 style="color:${g.color};font-size:44px">${g.title}</h1>
        <div class="row" style="justify-content:center"><span class="pill">الرمز ${code}</span><span class="pill">${toAr(p.n)} لاعبين</span><span class="pill">بدون اتصال</span></div>
        <h2 style="font-size:32px;margin-top:10px">أنت أي رقم؟</h2>
        <p class="mut" style="max-width:30em">اتفقوا بالمكالمة: كل واحد ياخذ رقم مختلف. اللي أرسل الرمز هو رقم ١.</p>
        <div class="seats">${Array.from({ length: p.n }, (_, i) => `<button class="btn w" data-ui="sync.seat" data-v="${i + 1}">${toAr(i + 1)}</button>`).join('')}</div>
        <p class="mut small">${g.how}</p>
        <button class="btn k" data-ui="app.home">رجوع</button></div>`;
    },
    view() {
      const Z = this.Z, d = this.defs[Z.g], g = App.games[Z.g];
      let rd = null, body = '';
      try { rd = d.round(Z); body = d.view(Z, rd, Z.l); } catch (e) { console.error(e); body = '<p>صار خطأ بالعرض</p>'; }
      const lbl = d.unit || 'الجولة';
      return `<div class="screen">
        <div class="ghead"><h1 style="color:${g.color};font-size:34px">${g.title}</h1><span class="grow"></span><button class="btn s k" data-ui="sync.exit">خروج</button></div>
        <div class="syncbar"><span class="pill">الرمز ${Z.code}</span><span class="pill" style="background:${COLORS[(Z.me - 1) % 8]};color:#17131f">أنت لاعب ${toAr(Z.me)}</span><span class="grow"></span>
          <div class="rnav"><button class="btn s k" data-ui="sync.go" data-d="-1" ${Z.r <= 1 ? 'disabled' : ''} aria-label="السابقة">→</button><b>${lbl}&nbsp;${toAr(Z.r)}</b><button class="btn s k" data-ui="sync.go" data-d="1" aria-label="التالية">←</button></div></div>
        ${body}
        ${d.board ? this.board(Z) : ''}
        <p class="mut small" style="text-align:center;margin-top:18px">تأكدوا إن رقم ${lbl === 'الجولة' ? 'الجولة' : 'الدور'} نفسه عند الكل. لو أحد سبقكم أو تأخر يحرّك الأسهم فوق.</p></div>`;
    },
    board(Z) {
      return `<details class="panel" style="margin-top:14px" ${Z.bo ? 'open' : ''}><summary data-ui="sync.bo" style="cursor:pointer;font-weight:800">سجل النقاط (واحد منكم يسجل للكل)</summary>
        <div class="col" style="margin-top:10px">${Z.sc.map((s, i) => `<div class="row" style="justify-content:space-between"><span><span class="dot" style="background:${COLORS[i % 8]}">${toAr(i + 1)}</span> ${seat(Z, i + 1)}</span>
          <span class="row"><button class="btn s k" data-ui="sync.pt" data-i="${i}" data-d="-1" aria-label="نقص">−</button><b style="min-width:2.2em;text-align:center;font-size:22px">${toAr(s)}</b><button class="btn s k" data-ui="sync.pt" data-i="${i}" data-d="1" aria-label="زيد">+</button></span></div>`).join('')}</div></details>`;
    },
    tick() {
      const L = this.Z?.l; if (!L || !L.end || L.over) return;
      if (Date.now() >= L.end) { L.over = true; this.save(); App.render(); }
    },
    ui: {
      seat(el) { this.enter(this.pending, +el.dataset.v); },
      go(el) {
        const Z = this.Z, nr = Z.r + +el.dataset.d; if (nr < 1) return;
        Z.r = nr; Z.l = {}; App.drafts = {}; this.save(); App.render(); scrollTo(0, 0);
      },
      async exit() { if (!await ask('تبي تطلع من اللعبة؟')) return; App.screen = 'home'; App.render(); scrollTo(0, 0); },
      bo(el, e) { e.preventDefault(); this.Z.bo = !this.Z.bo; this.save(); App.render(); },
      pt(el) { const Z = this.Z, i = +el.dataset.i; Z.sc[i] = Math.max(-99, Math.min(999, Z.sc[i] + +el.dataset.d)); this.save(); App.render(); },
      set(el) { this.Z.l[el.dataset.k] = JSON.parse(el.dataset.v); this.save(); App.render(); },
      async reveal(el) {
        if (el.dataset.q && !await ask(el.dataset.q, 'اكشف', 'لا')) return;
        this.Z.l.rev = true; const d = this.defs[this.Z.g]; d.onReveal?.(this.Z, d.round(this.Z), this.Z.l);
        this.save(); App.render();
      }
    },
    call(name, el, e) {
      if (this.ui[name]) return this.ui[name].call(this, el, e);
      const d = this.defs[this.Z?.g], f = d?.ui?.[name];
      if (f) { const r = f.call(d, this.Z, el, e); this.save(); if (r !== 'skip') App.render(); }
    }
  };
  window.Sync = Sync;

  /* ---------- برا السالفة ---------- */
  Sync.def('outsider', {
    min: 3, max: 8, board: true,
    async prep() { await loadData('outsider'); },
    round(Z) {
      const bank = DATA.outsider;
      const list = cached('o' + Z.code, () => sshuffle(Object.keys(bank).flatMap(c => bank[c].map(w => [c, w])), rng(Z.code, 'outsider')));
      const [cat, word] = list[(Z.r - 1) % list.length];
      const r = rng(Z.code, 'o', Z.r);
      const out = 1 + Math.floor(r() * Z.n);
      const opts = sshuffle([word, ...sshuffle(bank[cat].filter(w => w !== word), r).slice(0, 7)], r);
      const seats = sshuffle(Array.from({ length: Z.n }, (_, i) => i + 1), r);
      return { cat, word, out, opts, pairs: seats.map((s, i) => [s, seats[(i + 1) % seats.length]]) };
    },
    view(Z, d, L) {
      const isOut = d.out === Z.me;
      let card;
      if (L.rev) card = '';
      else if (!L.see) card = `<div class="mid col" style="padding:10px 0"><button class="btn w" style="font-size:24px;min-height:70px" data-ui="sync.set" data-k="see" data-v="true">👀 اضغط وشوف كلمتك</button><span class="mut small">تأكد محد يشوف شاشتك</span></div>`;
      else card = (isOut
        ? `<div class="qcard" style="background:var(--red);color:#fff"><div style="font-family:var(--t);font-size:42px">أنت برا السالفة!</div><div style="font-size:20px">الفئة: <b>${esc(d.cat)}</b></div><p style="margin:6px 0 0">حاول تمشّي حالك وتعرف الكلمة من أسئلتهم.</p></div>`
        : `<div class="qcard"><div class="mut">السالفة</div><div style="font-family:var(--t);font-size:48px">${esc(d.word)}</div><div>الفئة: ${esc(d.cat)}</div></div>`)
        + `<div class="mid"><button class="btn s k" data-ui="sync.set" data-k="see" data-v="false">خبّها</button></div>`;
      let res = '';
      if (L.rev) {
        const g = L.guess;
        res = `<div class="qcard" style="background:var(--yel);color:#17131f"><div>اللي برا السالفة</div><div style="font-family:var(--t);font-size:44px">${seat(Z, d.out)}</div>
          ${isOut && g == null ? '<div>اختار الكلمة اللي تحسها هي السالفة 👇</div>' : `<div style="font-size:22px">السالفة كانت: <b>${esc(d.word)}</b></div>`}</div>
          <div class="panel col"><b>${isOut ? 'خمّن السالفة:' : `خيارات لاعب ${toAr(d.out)} (يختار وحدة منها ويقولها لكم):`}</b>
          <div class="opts">${d.opts.map((w, i) => isOut && g == null
            ? `<button class="btn w" data-ui="sync.og" data-i="${i}">${esc(w)}</button>`
            : `<span class="opt" style="${w === d.word ? 'background:var(--teal);color:#17131f' : i === g ? 'background:var(--red);color:#fff' : ''}">${esc(w)}</span>`).join('')}</div>
          ${isOut && g != null ? `<b style="font-size:22px">${d.opts[g] === d.word ? '✓ صح! خذ نقطة زيادة' : '✗ للأسف غلط'}</b>` : ''}</div>
          <p class="mut small">النقاط: كل واحد صوّت على اللي برا السالفة صح <b>+١</b>. لو ما صادوه <b>+٢</b> له، ولو خمّن السالفة صح <b>+١</b>.</p>`;
      }
      return `${card}
        ${!L.rev ? `<div class="panel col"><b>مين يسأل مين</b>
          <div class="col" style="gap:6px">${d.pairs.map(([a, b]) => `<div class="row"><span class="dot" style="background:${COLORS[(a - 1) % 8]}">${toAr(a)}</span><span>${seat(Z, a)} يسأل ${seat(Z, b)}</span></div>`).join('')}</div>
          <p class="mut small" style="margin:0">اسألوا أسئلة عن السالفة بدون ما تفضحونها. بعدين صوّتوا: عدّوا ٣، ٢، ١ وكل واحد يقول رقم اللي يشك فيه.</p>
          <button class="btn r" data-ui="sync.reveal" data-q="صوّتوا كلكم؟ الكشف يبين مين برا السالفة">اكشف مين برا السالفة</button></div>` : res}
        ${L.rev ? `<div class="mid"><button class="btn g" style="font-size:22px" data-ui="sync.go" data-d="1">الجولة الجاية ←</button></div>` : ''}`;
    },
    ui: { og(Z, el) { Z.l.guess = +el.dataset.i; } }
  });

  /* ---------- الموجة ---------- */
  Sync.def('wave', {
    min: 2, max: 8,
    async prep() { await loadData('wave'); },
    round(Z) {
      const list = cached('w' + Z.code, () => sshuffle(DATA.wave, rng(Z.code, 'wave')));
      const p = list[(Z.r - 1) % list.length], r = rng(Z.code, 'w', Z.r);
      const pair = r() < .5 ? p : [p[1], p[0]];
      return { pair, target: 5 + Math.floor(r() * 91), psy: ((Z.r - 1) % Z.n) + 1 };
    },
    onReveal(Z, d, L) {
      if (d.psy === Z.me || L.pts != null) return;
      L.pts = App.games.wave.ptsFor(Math.abs((L.v ?? 50) - d.target));
      Z.tot += L.pts;
    },
    view(Z, d, L) {
      const W = App.games.wave, psy = d.psy === Z.me, v = L.v ?? 50;
      const total = `<div class="mid"><span class="pill">مجموع نقاطك: ${toAr(Z.tot)}</span></div>`;
      if (psy) return `<div class="qcard" style="background:var(--blu);color:#17131f"><div style="font-family:var(--t);font-size:34px">🎯 أنت الموجّه</div><div>الهدف باللون. قل <b>تلميح واحد</b> يوصلهم لمكانه بالضبط.</div></div>
        ${W.dial({ pair: d.pair }, { target: d.target })}
        <p class="mut" style="text-align:center">مثلاً لو المقياس «بارد ⟷ حار» والهدف قريب من الحار، قل «شاهي الصبح». بعدين هم يحطون تخمينهم ويكشفون.</p>
        <div class="mid"><button class="btn g" data-ui="sync.go" data-d="1">الجولة الجاية ←</button></div>${total}`;
      return `<div class="qcard"><div>الموجّه هالجولة: <b>${seat(Z, d.psy)}</b></div><div class="mut">اسمع تلميحه وحط المؤشر وين تحس الهدف</div></div>
        ${W.dial({ pair: d.pair }, { target: L.rev ? d.target : null, needles: [[v, '#fbf1dc']] })}
        ${L.rev ? `<div class="qcard" style="background:var(--yel);color:#17131f"><div style="font-family:var(--t);font-size:40px">${L.pts ? '+' + toAr(L.pts) + ' نقاط' : 'ولا نقطة 😅'}</div><div>قولوا نقاطكم لبعض</div></div>
          <div class="mid"><button class="btn g" style="font-size:22px" data-ui="sync.go" data-d="1">الجولة الجاية ←</button></div>`
        : `<input type="range" id="sywv" min="0" max="100" value="${v}" style="width:100%;max-width:520px;display:block;margin:10px auto" data-ch="sync.slide" aria-label="مكان المؤشر">
          <div class="mid"><button class="btn r" data-ui="sync.reveal" data-q="حطيتوا تخميناتكم كلكم؟">اكشف الهدف</button></div>`}
        ${total}`;
    },
    ui: { slide(Z, el) { Z.l.v = +el.value; } }
  });

  /* ---------- قول بس لا تقول ---------- */
  const TB_TIME = 60;
  Sync.def('taboo', {
    min: 2, max: 8, board: true, unit: 'الدور',
    async prep() { await loadData('taboo'); },
    round(Z) {
      const list = cached('t' + Z.code, () => sshuffle(DATA.taboo, rng(Z.code, 'taboo')));
      const st = ((Z.r - 1) * 30) % list.length;
      return { desc: ((Z.r - 1) % Z.n) + 1, cards: Array.from({ length: 30 }, (_, i) => list[(st + i) % list.length]) };
    },
    view(Z, d, L) {
      const mine = d.desc === Z.me, i = L.i || 0, card = d.cards[i % d.cards.length];
      const running = L.end && !L.over;
      if (!mine) return `<div class="qcard"><div style="font-family:var(--t);font-size:36px">🗣️ ${seat(Z, d.desc)} يوصّف</div><div>خمّنوا الكلمة بصوت عالي!</div></div>
        ${running ? App.timer(L.end, TB_TIME * 1000) : L.over ? '<p class="mid" style="font-size:22px;font-weight:800">خلص الوقت! اسألوه كم جاب</p>' : `<div class="mid"><button class="btn k" data-ui="sync.tstart">شغّل المؤقت عندي (اختياري)</button></div>`}
        <p class="mut" style="text-align:center">الكلمات تطلع بس عند اللي يوصّف. كل كلمة تعرفونها: <b>+١</b> له و<b>+١</b> للي عرفها.</p>
        ${L.over || !running ? `<div class="mid"><button class="btn g" data-ui="sync.go" data-d="1">الدور الجاي ←</button></div>` : ''}`;
      if (!L.end) return `<div class="qcard" style="background:var(--red);color:#fff"><div style="font-family:var(--t);font-size:40px">🎤 دورك توصّف!</div><div>قل للكل «يلا» واضغط ابدأ. عندك دقيقة.</div></div>
        <div class="mid"><button class="btn g" style="font-size:24px;min-height:64px" data-ui="sync.tstart">ابدأ</button></div>`;
      if (L.over) return `<div class="qcard" style="background:var(--yel);color:#17131f"><div style="font-family:var(--t);font-size:40px">خلص الوقت!</div>
        <div style="font-size:20px">عرفوا ${toAr(L.hit || 0)} · ممنوعة ${toAr(L.bad || 0)}</div><div>قل النتيجة للكل عشان تنسجل</div></div>
        <div class="mid"><button class="btn g" style="font-size:22px" data-ui="sync.go" data-d="1">الدور الجاي ←</button></div>`;
      return `${App.timer(L.end, TB_TIME * 1000)}
        <div class="qcard"><div style="font-family:var(--t);font-size:46px">${esc(card[0])}</div>
          <div class="mut">ممنوع تقول:</div><div class="opts" style="justify-content:center">${card.slice(1).map(w => `<span class="opt" style="background:var(--red);color:#fff">${esc(w)}</span>`).join('')}</div></div>
        <div class="row" style="justify-content:center"><button class="btn g" style="font-size:22px" data-ui="sync.tn" data-k="hit">عرفوها ✓</button><button class="btn k" data-ui="sync.tn" data-k="skip">تخطي</button><button class="btn r" data-ui="sync.tn" data-k="bad">قلت ممنوعة ✗</button></div>
        <p class="mid mut">عرفوا ${toAr(L.hit || 0)} · ممنوعة ${toAr(L.bad || 0)}</p>`;
    },
    ui: {
      tstart(Z) { Z.l.end = Date.now() + TB_TIME * 1000; Z.l.over = false; },
      tn(Z, el) { const L = Z.l, k = el.dataset.k; if (!L.end || L.over) return; if (k !== 'skip') L[k] = (L[k] || 0) + 1; L.i = (L.i || 0) + 1; }
    }
  });

  /* ---------- اسم جماد ---------- */
  const LT_TIME = 90;
  Sync.def('letters', {
    min: 1, max: 8,
    round(Z) {
      const G = App.games.letters;
      const Ls = cached('l' + Z.code, () => sshuffle(G.LET, rng(Z.code, 'letters')));
      return { L: Ls[(Z.r - 1) % Ls.length], cats: sshuffle(G.POOL, rng(Z.code, 'lc', Z.r)).slice(0, 6) };
    },
    view(Z, d, L) {
      const G = App.games.letters, show = d.L === 'ا' ? 'أ' : d.L;
      const head = `<div class="qcard"><div class="mut">الحرف</div><div style="font-family:var(--t);font-size:64px;line-height:1.1">${show}</div></div>`;
      const total = `<div class="mid"><span class="pill">مجموعك: ${toAr(Z.tot)}</span></div>`;
      if (!L.end) return `${head}<p style="text-align:center">لما الكل جاهز، عدّوا ٣، ٢، ١ واضغطوا ابدأ مع بعض. عندكم دقيقة ونص.</p>
        <div class="mid"><button class="btn g" style="font-size:24px;min-height:64px" data-ui="sync.lstart">ابدأ</button></div>${total}`;
      const ans = L.ans || [];
      if (!L.over) return `${head}${App.timer(L.end, LT_TIME * 1000)}
        <div class="col">${d.cats.map((c, i) => `<div><label for="sylt${i}">${esc(c)}</label><input id="sylt${i}" maxlength="30" autocomplete="off" value="${esc(ans[i] || '')}" data-in="sync.lans" data-i="${i}" placeholder="${show}…"></div>`).join('')}</div>
        <div class="mid" style="margin-top:12px"><button class="btn r" style="font-size:24px" data-ui="sync.lstop">ستوب ✋ خلصت</button></div>
        <p class="mut small" style="text-align:center">أول واحد يخلص يقول «ستوب» بصوت عالي، والباقين يكملون ١٠ ثواني وبعدين يضغطون ستوب.</p>`;
      const pts = L.pts || d.cats.map((_, i) => G.startsWith(ans[i] || '', d.L) ? 10 : 0);
      return `${head}<div class="panel col"><b>اقرأوا إجاباتكم بالدور، وكل واحد يحسب نقاطه:</b>
        <span class="mut small"><b>١٥</b> لو محد غيرك جاوب بهالفئة · <b>١٠</b> جواب مختلف · <b>٥</b> لو أحد كتب نفس جوابك · <b>٠</b> غلط</span>
        ${d.cats.map((c, i) => `<div class="lrow"><div class="grow"><div class="mut small">${esc(c)}</div><b>${esc(ans[i] || '—')}</b> ${ans[i] && !G.startsWith(ans[i], d.L) ? '<span class="pill" style="background:var(--red)">ما يبدأ بالحرف</span>' : ''}</div>
          <div class="seg">${[15, 10, 5, 0].map(p => `<button type="button" class="${pts[i] === p ? 'on' : ''}" data-ui="sync.lpt" data-i="${i}" data-v="${p}" ${L.done ? 'disabled' : ''}>${toAr(p)}</button>`).join('')}</div></div>`).join('')}
        <div class="row" style="justify-content:space-between"><b style="font-size:22px">نقاط الجولة: ${toAr(pts.reduce((a, b) => a + b, 0))}</b>
        ${L.done ? '<span class="pill" style="background:var(--teal);color:#17131f">انحسبت ✓</span>' : `<button class="btn g" data-ui="sync.ldone">احسبها</button>`}</div></div>
        ${total}<div class="mid"><button class="btn g" style="font-size:22px" data-ui="sync.go" data-d="1">الجولة الجاية ←</button></div>`;
    },
    ui: {
      lstart(Z) { Z.l.end = Date.now() + LT_TIME * 1000; Z.l.over = false; Z.l.ans = []; },
      lstop(Z) { Z.l.over = true; },
      lans(Z, el) { (Z.l.ans = Z.l.ans || [])[+el.dataset.i] = el.value.slice(0, 30); Sync.save(); return 'skip'; },
      lpt(Z, el) {
        const d = this.round(Z), G = App.games.letters, ans = Z.l.ans || [];
        Z.l.pts = Z.l.pts || d.cats.map((_, i) => G.startsWith(ans[i] || '', d.L) ? 10 : 0);
        Z.l.pts[+el.dataset.i] = +el.dataset.v;
      },
      ldone(Z) {
        if (Z.l.done) return;
        const d = this.round(Z), G = App.games.letters, ans = Z.l.ans || [];
        const pts = Z.l.pts || d.cats.map((_, i) => G.startsWith(ans[i] || '', d.L) ? 10 : 0);
        Z.l.pts = pts; Z.l.done = true; Z.tot += pts.reduce((a, b) => a + b, 0);
      }
    }
  });
})();
