/* سلسلة الرسم — كل واحد يرسم كلمة، اللي بعده يخمّن الرسمة، واللي بعده يرسم التخمين… وبالآخر تشوفون وين وصلت كل فكرة */
(() => {
  let bank = null;
  const CH = '!#$%&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}~';
  const Q = CH.length - 1, WEBM = !!window.claude?.web;
  const COLS = ['#17131f', '#ff5a4e', '#2f7bff', '#1ea672', '#ffb020', '#ffffff'];
  const enc = (x, y) => CH[Math.max(0, Math.min(Q, Math.round(x * Q)))] + CH[Math.max(0, Math.min(Q, Math.round(y * Q)))];
  const tot = a => (a || []).reduce((n, s) => n + s.length, 0);
  const N = S => S.sides.length;
  const chainOf = (S, side) => (side - S.k + N(S)) % N(S);
  const isDraw = S => S.k % 2 === 0;
  const promptOf = (S, side) => S.ch[chainOf(S, side)][S.k];

  function beginStep(S) {
    Kit.col.begin(S, S.sides.map((_, i) => i), 'step');
    S.cur = {};
    S.end = S.local ? 0 : Date.now() + (isDraw(S) ? S.dt : S.gt) * 1000;
  }
  function submit(S, side, v) {
    S.ch[chainOf(S, side)][S.k + 1] = { t: isDraw(S) ? 'd' : 'g', v, by: side };
    return Kit.col.put(S, side, 1);
  }
  function score(S) {
    S.pts = S.sides.map(() => 0);
    S.ch.forEach(ch => { for (let m = 2; m < ch.length; m += 2) { const e = ch[m]; if (e?.t === 'g' && isMatch(e.v, ch[0].v)) { S.pts[e.by]++; S.pts[ch[m - 1].by]++; } } });
    S.pts.forEach((p, i) => S.sides[i].s += p);
  }
  function newRound(S) {
    const n = N(S), words = Fresh.take('chain', bank, n, x => x);
    S.ch = S.sides.map((_, i) => [{ t: 'w', v: words[i % words.length], by: i }]);
    S.k = 0; S.pts = null; S.rc = 0; S.ri = 2;
    beginStep(S);
  }
  function advance(S) {
    S.sides.forEach((_, i) => { if (!(i in S.cv)) S.ch[chainOf(S, i)][S.k + 1] = { t: isDraw(S) ? 'd' : 'g', v: isDraw(S) ? (S.cur[i] || []) : '؟', by: i }; });
    S.k++;
    if (S.k >= S.steps) { score(S); S.ph = 'show'; S.rc = 0; S.ri = 2; S.end = 0; S.cur = {}; }
    else beginStep(S);
  }

  /* ----- اللوحة ----- */
  const D = { draw: false, cur: '', col: 0, mine: [], key: '', want: false };
  const myKey = S => S.salt + ':' + S.round + ':' + S.k;
  const sideNow = S => S.local ? S.cw?.[S.pi] : App.mySide();
  const myStrokes = (S, side) => App.mode === 'player' ? D.mine : (S.cur?.[side] || []);
  function strokesFor(S, src) {
    const side = sideNow(S);
    if (src === 'me') return [...myStrokes(S, side), D.cur];
    if (src === 'p') return App.mode === 'player' ? (S.pd?.[side] || []) : (S.ch ? promptOf(S, side)?.v || [] : []);
    if (src[0] === 'r') { const rv = S.rv || S.ch?.[S.rc]?.slice(0, S.ri) || []; return rv[+src.slice(1)]?.v || []; }
    return [];
  }
  function paint(cv, list) {
    const g = cv.getContext('2d'), W = cv.width;
    g.fillStyle = '#fffdf7'; g.fillRect(0, 0, W, W);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const s of list) {
      if (!s || s.length < 3) continue;
      const c = CH.indexOf(s[0]);
      g.strokeStyle = COLS[c] || COLS[0]; g.lineWidth = c === 5 ? W / 18 : W / 90;
      g.beginPath();
      for (let i = 1; i + 1 < s.length; i += 2) {
        const x = CH.indexOf(s[i]) / Q * W, y = CH.indexOf(s[i + 1]) / Q * W;
        if (i === 1) { g.moveTo(x, y); g.lineTo(x + .01, y); } else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  setInterval(() => {
    const S = App.S; if (!S || S.g !== 'chain') return;
    document.querySelectorAll('canvas.chcv').forEach(cv => {
      const src = cv.dataset.cs, list = strokesFor(S, src), sig = src + ':' + S.round + ':' + S.k + ':' + (S.rc ?? '') + ':' + list.length + ':' + tot(list);
      if (cv._sig !== sig) { paint(cv, list); cv._sig = sig; }
    });
  }, 90);
  /* نعيد إرسال الخطوط اللي ما وصلت للمضيف */
  setInterval(() => {
    const S = App.S; if (!S || S.g !== 'chain' || S.ph !== 'step' || App.mode !== 'player' || !isDraw(S) || D.key !== myKey(S)) return;
    const me = App.mySide(); if (me == null || S.cv?.[me]) return;
    const hn = S.cn?.[me] ?? 0;
    if (hn > D.mine.length) App.act({ k: 'cut', n: D.mine.length });
    else if (hn < D.mine.length) for (let i = hn; i < Math.min(D.mine.length, hn + 3); i++) App.act({ k: 'ln', i, s: D.mine[i] });
    else if (D.want) App.act({ k: 'done', n: D.mine.length });
  }, 1200);
  function canDraw() {
    const S = App.S; if (!S || S.g !== 'chain' || S.ph !== 'step' || !isDraw(S)) return false;
    const s = sideNow(S); return s != null && !(s in (S.cv || {})) && (!S.local || App.mode !== 'player');
  }
  function addStroke(s) {
    const S = App.S, side = sideNow(S);
    if (App.mode === 'player') { D.mine.push(s); App.act({ k: 'ln', i: D.mine.length - 1, s }); }
    else App.act({ k: 'ln', i: (S.cur[side] || []).length, s });
  }
  function flush(final) {
    if (D.cur.length >= 3) addStroke(D.cur);
    D.cur = final ? '' : (D.cur.length >= 3 ? D.cur[0] + D.cur.slice(-2) : '');
  }
  const pos = (cv, e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  document.addEventListener('pointerdown', e => {
    const cv = e.target.closest?.('#chd'); if (!cv || !canDraw()) return;
    const S = App.S;
    if (tot(myStrokes(S, sideNow(S))) > S.mx) { toast('اللوحة امتلت، امسح شوي أو أرسلها كذا'); return; }
    e.preventDefault(); cv.setPointerCapture?.(e.pointerId);
    D.draw = true; const [x, y] = pos(cv, e); D.cur = CH[D.col] + enc(x, y); D.last = [x, y];
  });
  document.addEventListener('pointermove', e => {
    if (!D.draw) return; const cv = document.getElementById('chd'); if (!cv) return;
    e.preventDefault();
    const [x, y] = pos(cv, e), [lx, ly] = D.last;
    if (Math.hypot(x - lx, y - ly) < 0.018) return;
    D.cur += enc(x, y); D.last = [x, y];
    if (D.cur.length > 121) flush(false);
  }, { passive: false });
  const up = () => { if (!D.draw) return; D.draw = false; flush(true); };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);

  const CV = (id, src, big) => `<canvas ${id ? `id="${id}"` : ''} class="chcv" data-cs="${src}" width="${big ? 600 : 420}" height="${big ? 600 : 420}" style="width:100%;max-width:${big ? 500 : 340}px;aspect-ratio:1;display:block;margin:8px auto 0;border-radius:16px;border:3px solid #0d0a12;background:#fffdf7;touch-action:none"></canvas>`;

  App.register({
    id: 'chain', title: 'سلسلة الرسم', color: '#f7a8c4', ai: false,
    desc: 'واحد يرسم، اللي بعده يخمّن وش الرسمة، واللي بعده يرسم التخمين… وبالآخر تضحكون وين وصلت كل فكرة!',
    tags: ['٣ لاعبين وأكثر', 'رسم وضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="6" y="20" width="34" height="34" rx="6" fill="#fbf1dc"/><rect x="43" y="56" width="34" height="34" rx="6" fill="#ffc93c"/><rect x="80" y="20" width="34" height="34" rx="6" fill="#fbf1dc"/></g><path d="M14 44q8-18 18 0M88 44q8-18 18 0" stroke="#ff5a4e" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M40 50l6 6M74 56l6-6" stroke="#0d0a12" stroke-width="4" stroke-linecap="round"/><text x="60" y="80" text-anchor="middle" font-size="18" font-weight="900" fill="#0d0a12">؟</text></svg>`,
    how: 'كل واحد تجيه كلمة سرية ويرسمها. الرسمة تروح للي بعده ويكتب وش يحسبها، والتخمين يروح للي بعده يرسمه، وهكذا لين تلف على الكل. بالآخر تنعرض كل سلسلة خطوة خطوة وتشوفون كيف «سيارة» صارت «ديناصور»! وبعدها جولة جديدة بكلمات جديدة. كل تخمين يطابق الكلمة الأصلية = <b>نقطة</b> للمخمّن ونقطة للي رسم قبله. على جهاز واحد: مرروا الجوال، وكل واحد يشوف بس اللي قبله.',
    sides: { kind: 'players', min: 3, max: 10, def: 4, minOnline: 3 },
    unit: 'كلمة',
    settings: [
      { id: 'rounds', label: 'عدد الجولات', type: 'seg', opts: [[2, '٢'], [3, '٣'], [4, '٤'], [6, '٦']], def: 3 },
      { id: 'dt', label: 'وقت الرسم (عن بعد)', type: 'seg', opts: [[45, '٤٥ ث'], [60, 'دقيقة'], [90, 'دقيقة ونص']], def: 60 },
      { id: 'gt', label: 'وقت التخمين (عن بعد)', type: 'seg', opts: [[20, '٢٠ ث'], [30, '٣٠ ث'], [45, '٤٥ ث']], def: 30 }
    ],
    async preload() { bank = bank || (await loadData('draw')).filter(Boolean); },
    bankLeft() { return bank ? Fresh.left('chain', bank, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      const n = sides.length;
      const S = { sides, local: !online, round: 1, rounds: st.rounds || 3, steps: Math.min(n, 8), dt: st.dt || 60, gt: st.gt || 30, salt: Kit.salt(), mx: WEBM ? 2400 : Math.max(300, Math.floor(2600 / n)) };
      newRound(S); D.mine = []; D.cur = ''; D.want = false;
      return S;
    },
    pub(S) {
      const base = { ...S, ch: null, cur: null };
      if (S.ph === 'step') {
        base.cv = Kit.col.mask(S);
        base.cn = Object.fromEntries(S.sides.map((_, i) => [i, (S.cur[i] || []).length]));
        if (isDraw(S)) base.px = Kit.px(S, side => promptOf(S, side).v);
        else base.pd = Object.fromEntries(S.sides.map((_, i) => [i, promptOf(S, i).v]));
        return base;
      }
      if (S.ph === 'show') return { ...base, rv: S.ch[S.rc].slice(0, S.ri), rl: S.ch[S.rc].length };
      return base;
    },
    tick(S, now) { if (S.ph === 'step' && S.end && now > S.end + 2000) { advance(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      if (a.k === 'adj') { if (host && S.sides[a.i]) S.sides[a.i].s += a.d; return; }
      if (S.ph === 'step') {
        const side = Kit.col.actor(S, pid);
        switch (a.k) {
          case 'pv': if (S.local && host) S.shown = true; return;
          case 'ln': {
            if (!isDraw(S) || side == null || side in S.cv) return;
            const s = String(a.s || ''), cur = S.cur[side] || (S.cur[side] = []);
            if (s.length < 3 || s.length > 200 || [...s].some(ch => !CH.includes(ch)) || !Number.isInteger(a.i) || a.i < 0 || a.i > cur.length) return;
            if (a.i === cur.length && tot(cur) + s.length > S.mx + 200) return;
            cur[a.i] = s; return;
          }
          case 'cut': if (isDraw(S) && side != null && !(side in S.cv) && Number.isInteger(a.n) && a.n >= 0) { const cur = S.cur[side] || []; cur.length = Math.min(a.n, cur.length); S.cur[side] = cur; } return;
          case 'done': {
            if (!isDraw(S) || side == null || side in S.cv) return;
            const cur = S.cur[side] || [];
            if (a.n !== cur.length) return;
            if (submit(S, side, cur.slice())) advance(S);
            return;
          }
          case 'put': {
            if (isDraw(S) || side == null || side in S.cv) return;
            const t = String(a.t || '').trim().slice(0, 40); if (!t) return;
            if (submit(S, side, t)) advance(S);
            return;
          }
          case 'force': if (host) advance(S); return;
        }
        return;
      }
      if (S.ph === 'show' && host) {
        if (a.k === 'rn') {
          if (S.ri < S.ch[S.rc].length) S.ri++;
          else if (S.rc < N(S) - 1) { S.rc++; S.ri = 2; }
          else S.ph = S.round >= S.rounds ? 'over' : 'rend';
        } else if (a.k === 'rall') S.ri = S.ch[S.rc].length;
        return;
      }
      if (S.ph === 'rend' && host && a.k === 'next') { S.round++; newRound(S); }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + (S.pts?.some(Boolean) ? `<p class="center mut" style="margin:0">نقاط آخر جولة</p>` + Kit.pills(S, S.pts) : '') + Kit.over(S, 'فنان السهرة!');
      if (S.ph === 'rend') return out + `<div class="qcard"><div class="meta">خلصت الجولة ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q" style="font-size:28px">${S.pts?.some(Boolean) ? 'نقاط هالجولة' : 'محد جاب الكلمة الأصلية هالمرة 😂'}</div></div>` + (S.pts?.some(Boolean) ? Kit.pills(S, S.pts) : '') + `<p class="center mut" style="margin:8px 0 0">الجولة الجاية كلمات جديدة لكل واحد</p>` + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>الجولة ${toAr(S.round + 1)} ←</button>`);
      if (S.ph === 'show') {
        const c = S.rc, owner = S.sides[c], rv = S.rv || S.ch[c].slice(0, S.ri), len = S.rl || S.ch[c].length, word = rv[0].v;
        out += `<div class="qcard" style="padding:10px"><div class="meta">الجولة ${toAr(S.round)} من ${toAr(S.rounds)} · السلسلة ${toAr(c + 1)} من ${toAr(N(S))}</div><div class="q" style="font-size:24px">فكرة <span style="color:${owner.c}">${esc(owner.n)}</span>: «${esc(word)}»</div></div>`;
        out += rv.slice(1).map((e, k) => {
          const m = k + 1, who = `<b style="color:${S.sides[e.by].c}">${esc(S.sides[e.by].n)}</b>`;
          if (e.t === 'd') return `<p class="center" style="margin:12px 0 0">${who} رسم:</p>` + (e.v?.length ? CV('', 'r' + m) : `<p class="center mut">(ما رسم شي 😅)</p>`);
          const hit = isMatch(e.v, word);
          return `<div class="panel" style="margin-top:10px;text-align:center;font-size:20px;${hit ? 'border-color:var(--teal)' : ''}">${who} خمّن: «${esc(e.v)}» ${hit ? '✓' : ''}</div>`;
        }).join('');
        const end = S.ri >= len, last = end && c >= N(S) - 1;
        return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"rn"}'>${last ? (S.round >= S.rounds ? 'النتيجة النهائية' : 'نتيجة الجولة') : end ? 'السلسلة التالية ←' : 'وش صار بعدها؟ ←'}</button>${end ? '' : `<button class="btn s k" data-act='{"k":"rall"}'>اعرض الكل</button>`}`);
      }
      const dr = isDraw(S);
      if (D.key !== myKey(S)) { D.key = myKey(S); D.mine = []; D.want = false; D.cur = ''; }
      out += `<p class="center mut" style="margin:0 0 6px">الجولة ${toAr(S.round)} من ${toAr(S.rounds)} · الخطوة ${toAr(S.k + 1)} من ${toAr(S.steps)} · ${dr ? 'ارسموا 🎨' : 'خمّنوا 🤔'}</p>`;
      if (S.end) out += App.timer(S.end, (dr ? S.dt : S.gt) * 1000);
      return out + Kit.col.view(S, ctx, side => {
        if (dr) {
          const text = ctx.local ? promptOf(S, side).v : Kit.mine(S, sd => promptOf(S, sd).v);
          return `<div class="qcard" style="padding:10px;margin-top:6px"><div class="meta">${S.k === 0 ? 'ارسم كلمتك' : 'ارسم اللي كتبه اللي قبلك'}</div><div class="q" style="font-size:30px">${esc(text || '')}</div></div>${CV('chd', 'me', true)}
            <div class="mid" style="margin-top:8px">${COLS.map((c, i) => `<button type="button" aria-label="${i === 5 ? 'ممحاة' : 'لون'}" data-ui="col" data-c="${i}" style="width:38px;height:38px;border-radius:50%;border:3px solid ${D.col === i ? '#ffc93c' : '#0d0a12'};background:${c};font-size:16px">${i === 5 ? '🧽' : ''}</button>`).join('')}</div>
            <div class="mid" style="margin-top:4px"><button class="btn s w" data-ui="ck" data-k="undo">↩︎ تراجع</button><button class="btn s w" data-ui="ck" data-k="clr">امسح</button><button class="btn g" data-ui="cdone">${D.want ? 'يرسل…' : ctx.local ? 'خلصت، مرر الجوال' : 'خلصت ✓'}</button></div>`;
        }
        return `<p class="center" style="font-weight:800;margin:6px 0 0">وش هذي الرسمة؟ 🤔</p>${CV('', 'p', true)}<form class="row" style="margin-top:10px" data-ui="put"><input id="cha" class="grow" maxlength="40" autocomplete="off" placeholder="اكتب وش تحسبها"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>`;
      }, { gate: dr ? 'بتشوف وش ترسم، محد يطل!' : 'بتشوف رسمة وتخمّنها', done: 'وصل! ننتظر الباقين' });
    },
    ui: {
      col(el) { D.col = +el.dataset.c; App.render(); },
      ck(el) {
        const S = App.S, side = sideNow(S);
        if (App.mode === 'player') { if (el.dataset.k === 'undo') D.mine.pop(); else D.mine = []; App.act({ k: 'cut', n: D.mine.length }); App.render(); }
        else { const n = (S.cur[side] || []).length; App.act({ k: 'cut', n: el.dataset.k === 'undo' ? Math.max(0, n - 1) : 0 }); }
      },
      cdone() {
        const S = App.S, side = sideNow(S);
        if (App.mode === 'player') { D.want = true; App.act({ k: 'done', n: D.mine.length }); App.render(); }
        else App.act({ k: 'done', n: (S.cur[side] || []).length });
      },
      put() { const t = App.take('cha'); if (t) App.act({ k: 'put', t }); }
    }
  });
})();
