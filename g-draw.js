/* ارسم وخمّن — الرسام يشوف كلمة ويرسمها، والباقين يخمّنون. الرسمة توصل لجوالات الكل */
(() => {
  let bank = null;
  const CH = '!#$%&()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}~';
  const Q = CH.length - 1, MAXT = window.claude?.web ? 6000 : 1800;
  const COLS = ['#17131f', '#ff5a4e', '#2f7bff', '#1ea672', '#ffb020', '#ffffff'];
  const enc = (x, y) => CH[Math.max(0, Math.min(Q, Math.round(x * Q)))] + CH[Math.max(0, Math.min(Q, Math.round(y * Q)))];
  const total = S => (S.ln || []).reduce((n, s) => n + s.length, 0);

  async function load() { bank = bank || (await loadData('draw')).filter(Boolean); }
  function pickWord(S) {
    const P = App.bank.draw;
    if (P.i >= P.ws.length) P.ws = [...P.ws, ...Fresh.take('draw', bank, 20, x => x)];
    S.word = P.ws[P.i++];
  }
  function newRound(S) {
    pickWord(S);
    S.ln = []; S.got = []; S.feed = []; S.shown = false;
    S.ph = S.local ? 'see' : 'draw';
    S.end = S.local ? 0 : Date.now() + S.time * 1000;
    S.dp = S.local ? null : Kit.pidOf(S, S.turn);
  }
  const priv = S => (side, pid) => side === S.turn || S.got.includes(side) ? S.word : null;
  function endRound(S) {
    S.ph = 'res'; S.end = 0;
  }
  function award(S, side) {
    if (side === S.turn || S.got.includes(side)) return;
    S.got.push(side);
    S.sides[side].s += S.got.length === 1 ? 3 : 2;
    S.sides[S.turn].s += 1;
  }

  /* ----- اللوحة ----- */
  const D = { draw: false, cur: '', col: 0, pend: [] };
  function paint(cv, S) {
    const g = cv.getContext('2d'), W = cv.width;
    g.fillStyle = '#fffdf7'; g.fillRect(0, 0, W, W);
    g.lineCap = 'round'; g.lineJoin = 'round';
    D.pend = D.pend.filter(s => !(S.ln || []).includes(s));
    for (const s of [...(S.ln || []), ...D.pend, D.cur]) {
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
    cv._sig = sig(S);
  }
  const sig = S => (S.ln || []).length + ':' + total(S) + ':' + D.pend.length + ':' + D.cur.length;
  setInterval(() => {
    const cv = document.getElementById('dgc'), S = App.S;
    if (!cv || !S || S.g !== 'draw') return;
    if (cv._sig !== sig(S)) paint(cv, S);
  }, 90);
  const canDraw = () => { const S = App.S; if (!S || S.g !== 'draw' || S.ph !== 'draw') return false; return S.local ? App.mode !== 'player' : (App.pid === S.dp || (App.mode === 'host' && App.mySide() === S.turn)); };
  const pos = (cv, e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  function flush(final) {
    if (D.cur.length >= 3) { const s = D.cur; D.pend.push(s); App.act({ k: 'ln', s }); }
    D.cur = final ? '' : (D.cur.length >= 3 ? D.cur[0] + D.cur.slice(-2) : '');
  }
  document.addEventListener('pointerdown', e => {
    const cv = e.target.closest?.('#dgc'); if (!cv || !canDraw()) return;
    if (total(App.S) + D.pend.reduce((n, s) => n + s.length, 0) > MAXT) { toast('اللوحة امتلأت، امسح شوي أو كمّل كذا'); return; }
    e.preventDefault(); cv.setPointerCapture?.(e.pointerId);
    D.draw = true; const [x, y] = pos(cv, e); D.cur = CH[D.col] + enc(x, y); D.last = [x, y];
  });
  document.addEventListener('pointermove', e => {
    if (!D.draw) return; const cv = document.getElementById('dgc'); if (!cv) return;
    e.preventDefault();
    const [x, y] = pos(cv, e), [lx, ly] = D.last;
    if (Math.hypot(x - lx, y - ly) < 0.018) return;
    D.cur += enc(x, y); D.last = [x, y];
    if (D.cur.length > 121) flush(false);
    paint(cv, App.S);
  }, { passive: false });
  const up = () => { if (!D.draw) return; D.draw = false; flush(true); const cv = document.getElementById('dgc'); if (cv) paint(cv, App.S); };
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);

  App.register({
    id: 'draw', title: 'ارسم وخمّن', color: '#7bd389', ai: false,
    desc: 'واحد يرسم الكلمة السرية والباقين يخمّنون. الرسمة توصل لجوال كل واحد!',
    tags: ['٣ لاعبين وأكثر', 'رسم وضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="10" y="12" width="76" height="76" rx="10" fill="#fbf1dc"/><path d="M84 30l22-22 8 8-22 22-12 4z" fill="#ffc93c"/></g><path d="M24 70q14-34 28-6t22-18" stroke="#ff5a4e" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="34" cy="34" r="8" fill="#3db8ff" stroke="#0d0a12" stroke-width="3"/></svg>`,
    how: 'بالدور: واحد يصير <b>الرسام</b> ويشوف كلمة سرية، ويرسمها بإصبعه <b>بدون حروف ولا أرقام</b>. الباقين يشوفون الرسمة بجوالاتهم ويكتبون تخميناتهم. أول واحد يعرفها ياخذ <b>٣</b>، والباقين اللي يعرفونها <b>٢</b>، والرسام ياخذ <b>نقطة</b> عن كل واحد عرفها. على جهاز واحد: الرسام يرسم والكل يشوف ويقول تخمينه بصوت، والمضيف يضغط اسم اللي عرفها.',
    sides: { kind: 'players', min: 3, max: 10, def: 4, minOnline: 3 },
    unit: 'كلمة',
    settings: [
      { id: 'time', label: 'وقت الرسم', type: 'seg', opts: [[60, 'دقيقة'], [80, '٨٠ ث'], [120, 'دقيقتين']], def: 80 },
      { id: 'laps', label: 'كم مرة يرسم كل لاعب', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين']], def: 1 }
    ],
    async preload() { await load(); },
    bankLeft() { return bank ? Fresh.left('draw', bank, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      App.bank.draw = { ws: Fresh.take('draw', bank, 20, x => x), i: 0 };
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps, time: st.time, salt: Kit.salt() };
      S.pl = pl; newRound(S); D.pend = []; D.cur = '';
      return S;
    },
    pub(S) { return S.ph === 'res' || S.ph === 'over' ? S : { ...S, word: null, px: Kit.px(S, priv(S)) }; },
    tick(S, now) { if (S.ph === 'draw' && S.end && now > S.end) { endRound(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      const isD = S.local ? host : (me === S.turn);
      switch (a.k) {
        case 'pv': if (S.local && host && S.ph === 'see') S.shown = true; break;
        case 'go': if (S.local && host && S.ph === 'see') { S.ph = 'draw'; S.end = Date.now() + S.time * 1000; } break;
        case 'swap': if (isD && (S.ph === 'see' || (S.ph === 'draw' && !S.ln.length))) pickWord(S); break;
        case 'ln': {
          if (S.ph !== 'draw' || !isD) return;
          const s = String(a.s || '');
          if (s.length < 3 || s.length > 200 || [...s].some(ch => !CH.includes(ch)) || total(S) + s.length > MAXT + 200) return;
          if (!S.ln.includes(s)) S.ln.push(s);
          break;
        }
        case 'undo': if (S.ph === 'draw' && isD) S.ln.pop(); break;
        case 'clr': if (S.ph === 'draw' && isD) S.ln = []; break;
        case 'gs': {
          if (S.local || S.ph !== 'draw' || me == null || me === S.turn || S.got.includes(me)) return;
          const t = String(a.t || '').trim().slice(0, 30); if (!t) return;
          if (isMatch(t, S.word)) { award(S, me); S.feed.unshift([me, null]); if (S.got.length >= S.sides.length - 1) endRound(S); }
          else S.feed.unshift([me, t]);
          S.feed = S.feed.slice(0, 6);
          break;
        }
        case 'got': if (host && S.ph === 'draw' && Number.isInteger(a.t) && S.sides[a.t]) { award(S, a.t); if (S.got.length >= S.sides.length - 1) endRound(S); } break;
        case 'end': if (host && S.ph === 'draw') endRound(S); break;
        case 'next': if (host && S.ph === 'res') {
          S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          D.pend = []; D.cur = '';
          if (S.lap > S.laps) S.ph = 'over'; else newRound(S);
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.ph === 'over' ? undefined : S.turn });
      if (S.ph === 'over') return out + Kit.over(S, 'الفنان!');
      const T = S.sides[S.turn], me = ctx.local ? null : App.mySide(), amD = ctx.local ? false : me === S.turn;
      const word = ctx.local ? S.word : Kit.mine(S, priv(S));
      out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 8px">الرسام: <span style="color:${T.c}">${esc(T.n)}</span>${S.laps > 1 ? ` · ${toAr(S.lap)} من ${toAr(S.laps)}` : ''}</p>`;
      if (S.ph === 'see') {
        if (!S.shown) return out + Kit.gate(T.n, 'بتشوف الكلمة اللي بترسمها، محد يطل!', 'أنا ' + esc(T.n) + '، ورني الكلمة');
        return out + `<div class="qcard"><div class="meta">ارسم</div><div class="q" style="font-size:44px">${esc(S.word)}</div><p style="margin:6px 0 0">احفظها! بتختفي وأنت ترسم عشان الباقين ما يشوفونها</p></div>
          <div class="mid"><button class="btn s w" data-act='{"k":"swap"}'>كلمة ثانية</button><button class="btn g" style="font-size:20px" data-act='{"k":"go"}'>جاهز، ابدأ الرسم</button></div>`;
      }
      if (S.ph === 'draw') {
        if (S.end) out += App.timer(S.end, S.time * 1000);
        if (amD) out += `<div class="qcard" style="padding:10px"><div class="meta">ارسم</div><div class="q" style="font-size:30px">${esc(word || '')}</div></div>`;
        else if (word && !ctx.local) out += `<div class="okbox" style="justify-content:center">✓ عرفتها: ${esc(word)}</div>`;
      }
      const drawer = S.ph === 'draw' && (ctx.local ? ctx.host : amD);
      out += `<canvas id="dgc" width="640" height="640" style="width:100%;max-width:520px;aspect-ratio:1;display:block;margin:8px auto 0;border-radius:16px;border:3px solid #0d0a12;background:#fffdf7;touch-action:none;${drawer ? 'cursor:crosshair' : ''}"></canvas>`;
      if (drawer) out += `<div class="mid" style="margin-top:8px">${COLS.map((c, i) => `<button type="button" aria-label="${i === 5 ? 'ممحاة' : 'لون'}" data-ui="col" data-c="${i}" style="width:38px;height:38px;border-radius:50%;border:3px solid ${D.col === i ? '#ffc93c' : '#0d0a12'};background:${c};font-size:16px">${i === 5 ? '🧽' : ''}</button>`).join('')}</div>
        <div class="mid" style="margin-top:4px"><button class="btn s w" data-ui="dk" data-k="undo">↩︎ تراجع</button><button class="btn s w" data-ui="dk" data-k="clr">امسح الكل</button>${S.ln.length ? '' : `<button class="btn s w" data-act='{"k":"swap"}'>كلمة ثانية</button>`}</div>`;
      if (S.ph === 'draw') {
        if (!ctx.local && !amD && me != null && !S.got.includes(me)) out += `<form class="row" style="margin-top:10px" data-ui="gs"><input id="dga" class="grow" maxlength="30" autocomplete="off" placeholder="وش يرسم؟"><button class="btn g" data-keep>خمّن</button></form>`;
        if (S.feed.length) out += `<p class="center small" style="margin:8px 0 0">${S.feed.map(([s, t]) => t == null ? `<b style="color:${S.sides[s].c}">✓ ${esc(S.sides[s].n)} عرفها!</b>` : `<span class="mut">${esc(S.sides[s].n)}: ${esc(t)}</span>`).join(' · ')}</p>`;
        if (ctx.local && ctx.host) out += `<p class="center" style="font-weight:800;margin:10px 0 0">مين عرفها؟</p>` + Kit.who(S, S.sides.map((_, i) => i).filter(i => i !== S.turn), { k: 'got' }, { off: S.got });
        if (ctx.host) out += `<div class="mid"><button class="btn s k" data-act='{"k":"end"}'>${S.got.length ? 'خلصنا، اكشف الكلمة' : 'محد عرفها، اكشف'}</button></div>`;
        return out;
      }
      out += `<div class="qcard" style="margin-top:12px"><div class="meta">الكلمة كانت</div><div class="q" style="font-size:40px">${esc(S.word)}</div><div class="meta">${S.got.length ? 'عرفوها: ' + Kit.names(S, S.got) : 'محد عرفها 😅'}</div></div>`;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>الرسام التالي ←</button>`);
    },
    ui: {
      col(el) { D.col = +el.dataset.c; App.render(); },
      dk(el) { D.pend = []; D.cur = ''; App.act({ k: el.dataset.k }); },
      gs() { const t = App.take('dga', true); if (t) App.act({ k: 'gs', t }); }
    }
  });
})();
