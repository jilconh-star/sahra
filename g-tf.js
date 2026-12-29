/* صح ولا غلط — عبارة وعندكم ثواني قليلة: صح ولا غلط؟ */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.tf;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('tf', bank, 15, x => x[0])];
    const x = P.qs[P.i++];
    S.q = { t: x[0], a: x[1], w: x[2] || '' };
    Kit.col.begin(S, S.sides.map((_, i) => i), 'ans');
    S.t0 = Date.now(); S.end = S.local ? 0 : S.t0 + S.time * 1000; S.res = null;
  }
  function reveal(S) {
    const pts = S.sides.map(() => 0);
    Object.entries(S.cv).forEach(([s, v]) => { if (v === S.q.a) pts[+s] = 1; });
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { pts, picks: { ...S.cv } }; S.ph = 'res'; S.end = 0;
  }
  App.register({
    id: 'tf', title: 'صح ولا غلط', color: '#5ce1e6', ai: false,
    desc: 'عبارة ومعلومة غريبة، وعندك ثواني: صح ولا غلط؟ سهلة وتشعل الحماس.',
    tags: ['٢ وأكثر', 'معلومات وسرعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><circle cx="36" cy="55" r="28" fill="#a6e05a"/><circle cx="84" cy="55" r="28" fill="#ff5a4e"/></g><path d="M24 55l8 9 16-18" stroke="#0d0a12" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M74 45l20 20M94 45L74 65" stroke="#0d0a12" stroke-width="6" stroke-linecap="round"/></svg>`,
    how: 'تطلع عبارة، وكل واحد يختار بالسر <b>صح</b> أو <b>غلط</b> قبل ما يخلص الوقت. اللي يجيبها ياخذ <b>نقطة</b>، وبعدها نشرح لكم المعلومة.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'عبارة',
    settings: [
      { id: 'rounds', label: 'عدد العبارات', type: 'seg', opts: [[10, '١٠'], [15, '١٥'], [25, '٢٥']], def: 15 },
      { id: 'time', label: 'الوقت', type: 'seg', opts: [[7, '٧ ث'], [10, '١٠ ث'], [15, '١٥ ث']], def: 10 }
    ],
    async preload() { bank = bank || (await loadData('tf')).filter(x => Array.isArray(x) && x[0] && [0, 1].includes(x[1])); },
    bankLeft() { return bank ? Fresh.left('tf', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.tf = { qs: Fresh.take('tf', bank, st.rounds, x => x[0]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, time: st.time };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'ans' ? { ...S, q: { t: S.q.t, a: -1, w: '' }, cv: Kit.col.mask(S) } : S; },
    tick(S, now) { if (S.ph === 'ans' && S.end && now > S.end) { reveal(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': if (S.ph === 'ans' && [0, 1].includes(a.t) && Kit.col.put(S, Kit.col.actor(S, pid), a.t)) reveal(S); break;
        case 'force': if (host && S.ph === 'ans') reveal(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'ما ينغشّ!');
      out += `<div class="qcard"><div class="meta">العبارة ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">${esc(S.q.t)}</div></div>`;
      if (S.ph === 'ans') {
        if (S.end) out += App.timer(S.end, S.time * 1000);
        out += Kit.col.view(S, ctx, i => `${ctx.local ? `<p class="center" style="font-weight:800;margin:12px 0 0">${esc(S.sides[i].n)}، اختر بالسر:</p>` : ''}<div class="mid"><button type="button" class="btn g" style="min-width:140px;font-size:22px" data-act='{"k":"put","t":1}'>✓ صح</button><button type="button" class="btn r" style="min-width:140px;font-size:22px" data-act='{"k":"put","t":0}'>✗ غلط</button></div>`, { gate: 'اختر بالسر' });
        if (ctx.host && !Object.keys(S.cv).length) out += `<div class="mid"><button class="btn s k" data-act='{"k":"force"}'>اكشف الجواب</button></div>`;
        return out;
      }
      const r = S.res, who = v => Object.entries(r.picks).filter(([, x]) => x === v).map(([s]) => `<span class="pill" style="background:${S.sides[s].c};color:#fff">${esc(S.sides[s].n)}</span>`).join('');
      out += `<div class="qcard" style="margin-top:12px;background:${S.q.a ? '#173d36' : '#3d1d1d'};color:#fff"><div class="q" style="font-size:40px;color:#fff">${S.q.a ? '✓ صح' : '✗ غلط'}</div>${S.q.w ? `<p style="margin:6px 0 0;color:#fff">${esc(S.q.w)}</p>` : ''}</div>`;
      out += `<div class="row" style="gap:10px;margin-top:10px"><div class="panel grow"><b>قالوا صح:</b><div class="mid" style="margin:6px 0 0">${who(1) || '<span class="mut">ولا أحد</span>'}</div></div><div class="panel grow"><b>قالوا غلط:</b><div class="mid" style="margin:6px 0 0">${who(0) || '<span class="mut">ولا أحد</span>'}</div></div></div>`;
      if (r.pts.some(Boolean)) out += Kit.pills(S, r.pts);
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'العبارة التالية ←'}</button>`);
      return out;
    }
  });
})();
