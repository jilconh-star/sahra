/* مين أنا؟ — كل واحد عنده شخصية يشوفها الكل إلا هو. بالدور تسأل «إيه أو لا» لين تعرف شخصيتك.
   وفيه طريقة ثانية: واحد يخمّن كلمات ورا بعض بوقت محدد */
(() => {
  let flat = null;
  const AN = ['إيه ✓', 'لا ✗', 'يمكن 🤷'];
  async function load() {
    if (flat) return;
    const [w, a] = await Promise.all([loadData('who'), loadData('act')]);
    const all = { ...w };
    ['حيوانات', 'مهن', 'أشياء', 'أماكن'].forEach(c => { if (a[c]) all[c] = [...new Set([...(all[c] || []), ...a[c]])]; });
    flat = Object.entries(all).flatMap(([c, ws]) => ws.map(x => [c, x]));
  }
  function draw1() {
    const P = App.bank.who;
    if (P.i >= P.cs.length) P.cs = [...P.cs, ...Fresh.take('who', flat, 30, x => x[1])];
    return P.cs[P.i++];
  }
  /* ---- طريقة الوقت ---- */
  const privT = S => (side) => side !== S.turn ? S.card : null;
  /* ---- كل واحد بشخصية ---- */
  const live = S => S.sides.map((_, i) => i).filter(i => !S.done.includes(i));
  const nextTurn = S => { const L = live(S); if (!L.length) return; const n = S.sides.length; for (let k = 1; k <= n; k++) { const j = (S.turn + k) % n; if (L.includes(j)) { S.turn = j; break; } } S.qi = 0; S.qt = ''; S.ans = {}; S.peek = false; S.guessing = false; };
  const privE = S => (side) => Object.fromEntries(S.cards.map((c, i) => [i, i !== side || S.done.includes(i) ? c[1] : null]).filter(x => x[1] != null));
  function solve(S, side) {
    if (S.done.includes(side)) return;
    S.done.push(side);
    S.sides[side].s += Math.max(1, S.sides.length - S.done.length + 1);
    S.log.unshift([side, 'عرف شخصيته: ' + S.cards[side][1] + ' 🎉', 1]);
    if (live(S).length <= (S.sides.length > 2 ? 1 : 0)) { S.ph = 'over'; return; }
    nextTurn(S);
  }

  App.register({
    id: 'who', title: 'مين أنا؟', color: '#ff9f43', ai: false,
    desc: 'كل واحد عنده شخصية يشوفها الكل إلا هو. بالدور تسأل «أنا إنسان؟» «آكل؟» لين تعرف مين أنت!',
    tags: ['٢ وأكثر', 'أسئلة وضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><circle cx="60" cy="66" r="30" fill="#fbf1dc"/><rect x="36" y="6" width="48" height="34" rx="8" fill="#ffc93c"/></g><text x="60" y="32" text-anchor="middle" font-size="22" font-weight="900" fill="#0d0a12">؟</text><g fill="#0d0a12"><circle cx="50" cy="64" r="4"/><circle cx="70" cy="64" r="4"/></g><path d="M50 80q10 6 20 0" stroke="#0d0a12" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
    how: '<b>كل واحد بشخصية</b> (الطريقة الأساسية): كل لاعب ياخذ شخصية سرية (إنسان، حيوان، أكلة، شي…). كل واحد يشوف شخصيات الباقين إلا شخصيته هو! بالدور، تسأل الباقين سؤال جوابه <b>إيه أو لا</b> مثل «أنا إنسان؟» أو «أنا آكل؟»، وهم يجاوبون، وبعدين يروح الدور للي بعدك. إذا حسيت إنك عرفتها، خمّن بدورك. أول واحد يعرف شخصيته ياخذ أكثر نقاط.<br><br><b>بالوقت</b> (طريقة ثانية): واحد يحط الجوال على جبينه ويخمّن أكثر عدد كلمات قبل ما يخلص الوقت.',
    sides: { kind: 'players', min: 2, max: 10, def: 4, minOnline: 2 },
    unit: 'شخصية',
    settings: [
      { id: 'mode', label: 'طريقة اللعب', type: 'seg', opts: [['each', 'كل واحد بشخصية'], ['timer', 'بالوقت (الجوال على الجبين)']], def: 'each' },
      { id: 'qpt', label: 'كم سؤال بكل دور', type: 'seg', opts: [[1, 'سؤال'], [2, 'سؤالين'], [3, '٣ أسئلة']], def: 1, when: s => s.mode !== 'timer' },
      { id: 'time', label: 'وقت كل دور', type: 'seg', opts: [[60, 'دقيقة'], [90, 'دقيقة ونص'], [120, 'دقيقتين']], def: 90, when: s => s.mode === 'timer' },
      { id: 'laps', label: 'كم مرة يخمّن كل لاعب', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين'], [3, '٣ مرات']], def: 1, when: s => s.mode === 'timer' }
    ],
    async preload() { await load(); },
    bankLeft() { return flat ? Fresh.left('who', flat, x => x[1]) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      App.bank.who = { cs: Fresh.take('who', flat, 40, x => x[1]), i: 0 };
      const S = { sides, local: !online, mode: st.mode === 'timer' ? 'timer' : 'each', turn: 0, salt: Kit.salt() };
      if (S.mode === 'timer') Object.assign(S, { lap: 1, laps: st.laps, time: st.time, ph: 'ready', got: [], end: 0, card: draw1() });
      else Object.assign(S, { ph: 'each', qpt: st.qpt || 1, cards: sides.map(() => draw1()), done: [], log: [], qi: 0, qt: '', ans: {}, peek: false, guessing: false, asked: sides.map(() => 0) });
      return S;
    },
    pub(S) {
      if (S.mode === 'timer') return S.ph === 'play' || S.ph === 'ready' ? { ...S, card: null, px: Kit.px(S, privT(S)) } : S;
      if (S.ph === 'over') return S;
      return { ...S, cards: null, cats: S.cards.map(c => c[0]), px: Kit.px(S, privE(S)) };
    },
    tick(S, now) { if (S.mode === 'timer' && S.ph === 'play' && now > S.end) { S.ph = 'sum'; S.end = 0; return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      if (a.k === 'adj') { if (host && S.sides[a.i]) S.sides[a.i].s += a.d; return; }
      if (S.mode === 'timer') {
        const can = S.local ? host : (host || me != null);
        switch (a.k) {
          case 'go': if (S.ph === 'ready' && can) { S.ph = 'play'; S.end = Date.now() + S.time * 1000; S.got = []; } break;
          case 'hit': if (S.ph === 'play' && can) { S.sides[S.turn].s++; S.got.push([S.card[1], 1]); S.card = draw1(); } break;
          case 'skip': if (S.ph === 'play' && can) { S.got.push([S.card[1], 0]); S.card = draw1(); } break;
          case 'next': if (host && S.ph === 'sum') {
            S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
            if (S.lap > S.laps) S.ph = 'over'; else { S.ph = 'ready'; S.card = draw1(); }
          } break;
        }
        return;
      }
      if (S.ph !== 'each' && a.k !== 'again') return;
      const isAsk = S.local ? host : (me === S.turn), isOther = S.local ? host : (me != null && me !== S.turn);
      switch (a.k) {
        case 'peek': if (S.local && host) S.peek = !S.peek; break;
        case 'ask': if (isAsk && S.qi < S.qpt) { S.qi++; S.qt = String(a.t || '').trim().slice(0, 80); S.ans = {}; S.asked[S.turn]++; S.guessing = false; } break;
        case 'ans': if (isOther && !S.local && [0, 1, 2].includes(a.v) && S.qi > 0) S.ans[me] = a.v; break;
        case 'wantg': if (isAsk) S.guessing = !S.guessing; break;
        case 'guess': {
          if (!isAsk) return;
          const t = String(a.t || '').trim().slice(0, 40); if (!t) return;
          if (isMatch(t, S.cards[S.turn][1])) solve(S, S.turn);
          else { S.log.unshift([S.turn, 'خمّن «' + t + '» وطلع غلط', 0]); nextTurn(S); }
          S.log = S.log.slice(0, 6);
          break;
        }
        case 'right': if (host && S.local) solve(S, S.turn); break;
        case 'pass': if (isAsk || host) { if (S.local) S.asked[S.turn]++; nextTurn(S); } break;
        case 'end': if (host) S.ph = 'over'; break;
      }
    },
    view(S, ctx) {
      if (S.mode === 'timer') return viewTimer(S, ctx);
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.ph === 'over' ? undefined : S.turn });
      const me = ctx.local ? null : App.mySide(), T = S.sides[S.turn];
      const known = S.ph === 'over' ? Object.fromEntries(S.cards.map((c, i) => [i, c[1]])) : ctx.local ? null : Kit.mine(S, privE(S)) || {};
      const cat = i => (S.cards ? S.cards[i]?.[0] : S.cats?.[i]) || '';
      if (S.ph === 'over') {
        out += `<div class="qcard"><div class="q" style="font-size:28px">انتهت! 🎭</div></div>`;
        out += `<div class="col" style="gap:8px;margin-top:10px">${S.sides.map((s, i) => `<div class="panel row" style="padding:10px 14px"><b style="color:${s.c};width:100px">${esc(s.n)}</b><span class="grow" style="font-size:20px">${esc(S.cards[i][1])}</span><span class="mut small">${S.done.includes(i) ? `✓ عرفها (${toAr(S.asked[i])} سؤال)` : 'ما عرفها'}</span></div>`).join('')}</div>`;
        return out + Kit.over(S, 'يعرف نفسه زين!');
      }
      /* قائمة الشخصيات */
      if (!ctx.local) out += `<div class="col" style="gap:6px">${S.sides.map((s, i) => {
        const w = known[i], done = S.done.includes(i), mine = i === me;
        return `<div class="panel row" style="padding:8px 12px;${i === S.turn ? `border-color:${s.c};border-width:3px` : ''}${done ? ';opacity:.7' : ''}"><b style="color:${s.c};width:96px">${esc(s.n)}${mine ? ' (أنت)' : ''}</b><span class="grow" style="font-size:19px;font-weight:800">${mine && !done ? '❓ ؟؟؟' : esc(w || '')}</span><span class="mut small">${done ? '✓' : esc(cat(i))}</span></div>`;
      }).join('')}</div>`;
      else out += `<div class="mid">${S.sides.map((s, i) => `<span class="pill" style="background:${s.c};color:#fff">${esc(s.n)} ${S.done.includes(i) ? '✓' : ''}</span>`).join('')}</div>`;
      /* الدور */
      const amA = !ctx.local && me === S.turn;
      out += `<div class="qcard" style="margin-top:10px;padding:14px"><div class="meta">دور</div><div class="q" style="font-size:28px;color:${T.c}">${amA ? 'أنت! اسأل عن شخصيتك' : esc(T.n) + ' يسأل'}</div><div class="meta">فئة شخصيته: ${esc(cat(S.turn))}${ctx.local ? '' : ` · سؤال ${toAr(S.qi)} من ${toAr(S.qpt)}`}</div></div>`;
      if (ctx.local) {
        out += `<p class="center" style="font-weight:800;margin:10px 0 0">${esc(T.n)}، لا تطالع الشاشة! 🙈</p>`;
        out += S.peek ? `<div class="qcard" style="padding:0;overflow:hidden;margin-top:8px"><div style="background:#ff9f43;color:#17131f;padding:8px;font-weight:800">شخصية ${esc(T.n)} (${esc(S.cards[S.turn][0])})</div><div style="padding:22px;font-family:var(--t);font-size:46px">${esc(S.cards[S.turn][1])}</div></div>
          <div class="mid"><button class="btn s k" data-act='{"k":"peek"}'>اخفها 🙈</button></div>`
          : `<div class="mid"><button class="btn w" data-act='{"k":"peek"}'>الباقين بس: ورّنا شخصيته 👀</button></div>`;
        out += `<p class="center mut small" style="margin:8px 0 0">${esc(T.n)} يسأل ${S.qpt > 1 ? toAr(S.qpt) + ' أسئلة' : 'سؤال'} جوابها إيه أو لا، أو يخمّن. والباقين يجاوبون بصوت.</p>`;
        out += `<div class="mid"><button class="btn g" data-act='{"k":"right"}'>✓ خمّنها صح!</button><button class="btn" data-act='{"k":"pass"}'>الدور للي بعده ←</button></div>`;
      } else {
        if (S.qi > 0) {
          const by = v => Object.entries(S.ans).filter(([, x]) => x === v).map(([s]) => esc(S.sides[s].n));
          out += `<div class="panel" style="margin-top:8px"><b>${S.qt ? '«' + esc(S.qt) + '»' : 'السؤال بالصوت 🗣️'}</b><div class="mut small" style="margin-top:4px">${[0, 1, 2].map(v => by(v).length ? `${AN[v]}: ${by(v).join('، ')}` : '').filter(Boolean).join(' · ') || 'ننتظر الأجوبة…'}</div></div>`;
        }
        if (amA) {
          if (S.qi < S.qpt && !S.guessing) out += `<form class="row" style="margin-top:10px" data-ui="ask"><input id="whq" class="grow" maxlength="80" autocomplete="off" placeholder="مثلاً: أنا إنسان؟ (أو قله بصوت)"><button class="btn g" data-keep>اسأل</button></form>`;
          if (S.guessing) out += `<form class="row" style="margin-top:10px" data-ui="guess"><input id="whg" class="grow" maxlength="40" autocomplete="off" placeholder="مين أنت؟"><button class="btn g">خمّن</button></form>`;
          out += `<div class="mid"><button class="btn s ${S.guessing ? 'k' : 'w'}" data-act='{"k":"wantg"}'>${S.guessing ? 'رجوع للأسئلة' : 'عرفتها! أبي أخمّن 💡'}</button><button class="btn s" data-act='{"k":"pass"}'>الدور للي بعدي ←</button></div>`;
        } else if (me != null) {
          out += S.qi > 0 ? `<p class="center" style="font-weight:800;margin:10px 0 0">جاوب ${esc(T.n)}:</p><div class="mid">${AN.map((l, v) => `<button type="button" class="btn ${S.ans[me] === v ? '' : 'w'}" style="min-width:96px;${S.ans[me] === v ? `background:${T.c};color:#fff` : ''}" data-act='{"k":"ans","v":${v}}'>${l}</button>`).join('')}</div>`
            : `<p class="center mut" style="margin:10px 0 0">ننتظر ${esc(T.n)} يسأل… لا تقولون شخصيته! 🤫</p>`;
          if (ctx.host) out += `<div class="mid"><button class="btn s k" data-act='{"k":"pass"}'>مرّر دوره</button></div>`;
        }
      }
      if (S.log.length) out += `<p class="center small" style="margin:10px 0 0">${S.log.map(([s, t, ok]) => `<span style="color:${ok ? 'var(--teal)' : 'inherit'}">${esc(S.sides[s].n)} ${esc(t)}</span>`).join(' · ')}</p>`;
      out += Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"end"}'>إنهاء وكشف الشخصيات</button>`);
      return out;
    },
    ui: {
      ask() { const t = App.take('whq', true); App.act({ k: 'ask', t }); },
      guess() { const t = App.take('whg'); if (t) App.act({ k: 'guess', t }); }
    }
  });

  function viewTimer(S, ctx) {
    let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.turn });
    if (S.ph === 'over') return out + Kit.over(S, 'يعرف نفسه زين!');
    const T = S.sides[S.turn], me = ctx.local ? null : App.mySide(), amG = !ctx.local && me === S.turn;
    out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 10px">المخمّن: <span style="color:${T.c}">${esc(T.n)}</span>${S.laps > 1 ? ` · ${toAr(S.lap)} من ${toAr(S.laps)}` : ''}</p>`;
    if (S.ph === 'ready') {
      out += `<div class="qcard"><div class="q">${ctx.local ? `${esc(T.n)}، خذ الجوال وحطه على جبينك والشاشة للباقين 📱` : amG ? 'دورك تخمّن! الكل بيشوف الكلمة إلا أنت 🙈' : `${esc(T.n)} بيخمّن. جاوبوا أسئلته بإيه أو لا بس`}</div><p style="margin:6px 0 0">الأسئلة لازم جوابها «إيه» أو «لا». ممنوع تقولون الكلمة!</p></div>`;
      return out + `<div class="mid"><button class="btn g" style="font-size:22px" data-act='{"k":"go"}'>ابدأ الوقت</button></div>`;
    }
    if (S.ph === 'play') {
      out += App.timer(S.end, S.time * 1000);
      const card = ctx.local ? S.card : Kit.mine(S, privT(S));
      if (card && !amG) out += `<div class="qcard" style="padding:0;overflow:hidden"><div style="background:#ff9f43;color:#17131f;padding:8px;font-weight:800">${esc(card[0])}</div><div style="padding:24px;font-family:var(--t);font-size:48px;line-height:1.3">${esc(card[1])}</div></div>${ctx.local ? '' : `<p class="center mut">لا تقولها لـ ${esc(T.n)}! جاوبوا بإيه أو لا 🤫</p>`}`;
      else out += `<div class="qcard"><div class="q" style="font-size:34px">مين أنت؟ 🤔</div><p style="margin:6px 0 0">اسأل الباقين أسئلة جوابها إيه أو لا</p></div>`;
      out += `<div class="mid"><button class="btn g" style="font-size:20px;min-height:58px" data-act='{"k":"hit"}'>✓ عرفها</button><button class="btn s k" data-act='{"k":"skip"}'>تخطي</button></div>`;
      return out + `<p class="center mut small">عرف ${toAr(S.got.filter(g => g[1]).length)} بهالدور</p>`;
    }
    const ok = S.got.filter(g => g[1]).length;
    out += `<div class="qcard"><div class="q">خلص الوقت! ${esc(T.n)} عرف ${toAr(ok)}</div><div class="mid">${S.got.map(([w, r]) => `<span class="pill" style="background:${r ? '#25c2a6' : '#cfc3b0'};color:#17131f">${esc(w)}</span>`).join('')}</div></div>`;
    return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>الدور التالي ←</button>`);
  }
})();
