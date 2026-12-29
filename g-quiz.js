/* سباق المعلومات — سؤال وأربع خيارات، كل واحد يجاوب من جواله، والأسرع بالصح ياخذ زيادة */
(() => {
  let bank = null;
  const AR = ['أ', 'ب', 'ج', 'د'];
  function newRound(S) {
    const P = App.bank.quiz;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('quiz', bank, 15, x => x[0])];
    const x = P.qs[P.i++], opts = shuffle(x.slice(1, 5));
    S.q = { q: x[0], o: opts, a: opts.indexOf(x[1]) };
    Kit.col.begin(S, S.sides.map((_, i) => i), 'ans');
    S.t0 = Date.now(); S.end = S.local || !S.time ? 0 : S.t0 + S.time * 1000; S.res = null;
  }
  function reveal(S) {
    const pts = S.sides.map(() => 0), ok = [];
    Object.entries(S.cv).forEach(([side, v]) => { if (v[0] === S.q.a) { pts[+side] = 1; ok.push([+side, v[1]]); } });
    let fast = -1;
    if (!S.local && ok.length > 1) { ok.sort((a, b) => a[1] - b[1]); fast = ok[0][0]; pts[fast]++; }
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { pts, fast, picks: { ...S.cv } };
    S.ph = 'res'; S.end = 0;
  }
  App.register({
    id: 'quiz', title: 'سباق المعلومات', color: '#3db8ff', ai: false,
    desc: 'سؤال وأربع خيارات. كل واحد يجاوب من جواله، والأسرع بالجواب الصح ياخذ نقطة زيادة.',
    tags: ['٢ وأكثر', 'معلومات وسرعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="10" y="14" width="46" height="36" rx="9" fill="#ff5a4e"/><rect x="64" y="14" width="46" height="36" rx="9" fill="#ffc93c"/><rect x="10" y="58" width="46" height="36" rx="9" fill="#a6e05a"/><rect x="64" y="58" width="46" height="36" rx="9" fill="#fbf1dc"/></g><path d="M77 76l7 7 14-15" stroke="#0d0a12" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    how: 'يطلع سؤال وتحته أربع خيارات. كل واحد يختار جوابه بالسر قبل ما يخلص الوقت. اللي جاوب صح ياخذ <b>نقطة</b>، وأسرع واحد جاوب صح ياخذ <b>نقطة زيادة</b>. على جهاز واحد تمررون الجوال وكل واحد يختار بالسر.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'سؤال',
    settings: [
      { id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[10, '١٠'], [15, '١٥'], [25, '٢٥']], def: 15 },
      { id: 'time', label: 'وقت كل سؤال', type: 'seg', opts: [[10, '١٠ ث'], [15, '١٥ ث'], [25, '٢٥ ث']], def: 15 }
    ],
    async preload() { bank = bank || (await loadData('quiz')).filter(x => Array.isArray(x) && x.length >= 5); },
    bankLeft() { return bank ? Fresh.left('quiz', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.quiz = { qs: Fresh.take('quiz', bank, st.rounds, x => x[0]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, time: st.time };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'ans' ? { ...S, q: { ...S.q, a: -1 }, cv: Kit.col.mask(S) } : S; },
    tick(S, now) { if (S.ph === 'ans' && S.end && now > S.end) { reveal(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': if (S.ph === 'ans' && [0, 1, 2, 3].includes(a.t) && Kit.col.put(S, Kit.col.actor(S, pid), [a.t, Date.now() - S.t0])) reveal(S); break;
        case 'force': if (host && S.ph === 'ans') reveal(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'أذكى واحد فيكم!');
      out += `<div class="qcard"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">${esc(S.q.q)}</div></div>`;
      if (S.ph === 'ans') {
        if (S.end) out += App.timer(S.end, S.time * 1000);
        out += Kit.col.view(S, ctx, i => `${ctx.local ? `<p class="center" style="font-weight:800;margin:12px 0 0">${esc(S.sides[i].n)}، اختر بالسر:</p>` : ''}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">${S.q.o.map((o, k) => `<button type="button" class="btn w" style="min-height:64px;white-space:normal;line-height:1.3" data-act='{"k":"put","t":${k}}'><b style="opacity:.6">${AR[k]}</b> ${esc(o)}</button>`).join('')}</div>`, { gate: 'اختر جوابك بالسر' });
        if (ctx.host && !Object.keys(S.cv).length) out += `<div class="mid"><button class="btn s k" data-act='{"k":"force"}'>اكشف الجواب</button></div>`;
        return out;
      }
      const r = S.res;
      out += `<div class="col" style="margin-top:12px;gap:8px">${S.q.o.map((o, k) => {
        const who = Object.entries(r.picks).filter(([, v]) => v[0] === k).map(([s]) => +s), ok = k === S.q.a;
        return `<div class="panel row" style="padding:10px 14px;${ok ? 'background:#173d36;border-color:var(--teal)' : ''}"><b class="grow" style="font-size:19px">${ok ? '✓ ' : ''}${esc(o)}</b><span class="mid" style="margin:0">${who.map(i => `<span class="pill" style="background:${S.sides[i].c};color:#fff">${esc(S.sides[i].n)}${i === r.fast ? ' ⚡' : ''}</span>`).join('')}</span></div>`;
      }).join('')}</div>`;
      out += r.pts.some(Boolean) ? Kit.pills(S, r.pts) : '<p class="center" style="font-weight:800">محد جابها! 😅</p>';
      if (r.fast >= 0) out += `<p class="center mut small" style="margin:0">⚡ ${esc(S.sides[r.fast].n)} أسرع واحد جاوب صح</p>`;
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`);
      return out;
    }
  });
})();
