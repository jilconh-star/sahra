/* كمّل المثل — يطلع أول المثل، وكل واحد يكتب تكملته بسرعة */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.proverb;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('proverb', bank, 15, x => x[0])];
    const x = P.qs[P.i++];
    S.q = { s: x[0], a: x[1] };
    Kit.col.begin(S, S.sides.map((_, i) => i), 'write');
    S.end = S.local || !S.time ? 0 : Date.now() + S.time * 1000; S.ok = null;
  }
  function judge(S) {
    S.ok = {}; Object.entries(S.cv).forEach(([side, t]) => { S.ok[side] = isMatch(t, S.q.a) ? 1 : 0; });
    S.ph = 'res'; S.end = 0;
  }
  App.register({
    id: 'proverb', title: 'كمّل المثل', color: '#d9b26f', ai: false,
    desc: '«اللي ما يعرف الصقر...» يطلع أول المثل، ومين يكمّله صح قبل ما يخلص الوقت؟',
    tags: ['٢ وأكثر', 'أمثال وتراث'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><path d="M16 20h60l28 0v62H16z" fill="#fbf1dc"/><path d="M16 20v62" /></g><path d="M28 40h54M28 54h40M28 68h24" stroke="#0d0a12" stroke-width="5" stroke-linecap="round"/><path d="M62 68h26" stroke="#ff5a4e" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 6"/></svg>`,
    how: 'يطلع <b>أول المثل</b> أو الحكمة، وكل واحد يكتب التكملة بالسر قبل ما يخلص الوقت. اللي يجيبها صح ياخذ <b>نقطة</b>. المضيف يقدر يحسبها لو أحد كتبها بطريقة ثانية بس المعنى صح.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'مثل',
    settings: [
      { id: 'rounds', label: 'عدد الأمثال', type: 'seg', opts: [[8, '٨'], [12, '١٢'], [20, '٢٠']], def: 12 },
      { id: 'time', label: 'الوقت', type: 'seg', opts: [[15, '١٥ ث'], [25, '٢٥ ث'], [0, 'بدون']], def: 25 }
    ],
    async preload() { bank = bank || (await loadData('proverb')).filter(x => Array.isArray(x) && x[0] && x[1]); },
    bankLeft() { return bank ? Fresh.left('proverb', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.proverb = { qs: Fresh.take('proverb', bank, st.rounds, x => x[0]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, time: st.time };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'write' ? { ...S, q: { s: S.q.s, a: '' }, cv: Kit.col.mask(S) } : S; },
    tick(S, now) { if (S.ph === 'write' && S.end && now > S.end) { judge(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write') return;
          const t = String(a.t || '').trim().slice(0, 60); if (!t) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), t)) judge(S);
          break;
        }
        case 'force': if (host && S.ph === 'write') judge(S); break;
        case 'fix': if (host && S.ph === 'res' && S.ok && a.t in S.ok) S.ok[a.t] = S.ok[a.t] ? 0 : 1; break;
        case 'next': {
          if (!host || S.ph !== 'res') return;
          Object.entries(S.ok || {}).forEach(([s, v]) => { if (v) S.sides[+s].s++; });
          if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); }
          break;
        }
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'حافظ الأمثال!');
      out += `<div class="qcard"><div class="meta">المثل ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">«${esc(S.q.s)} …»</div></div>`;
      if (S.ph === 'write') {
        if (S.end) out += App.timer(S.end, S.time * 1000);
        out += Kit.col.view(S, ctx, () => `<form class="row" style="margin-top:12px" data-ui="put"><input id="prva" class="grow" maxlength="60" autocomplete="off" placeholder="كمّل المثل"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>`, { gate: 'اكتب التكملة بالسر' });
        out += Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"force"}'>اكشف التكملة</button>`);
        return out;
      }
      out += `<div class="qcard" style="margin-top:12px"><div class="meta">المثل كامل</div><div class="q">«${esc(S.q.s)} <span style="color:#14967f">${esc(mainAns(S.q.a))}</span>»</div></div>`;
      out += `<div class="col" style="margin-top:10px;gap:8px">${Object.entries(S.cv).map(([s, t]) => {
        const ok = S.ok[s];
        return `<div class="panel row" ${ctx.host ? `data-act='{"k":"fix","t":${+s}}' role="button" tabindex="0" style="cursor:pointer;` : 'style="'}padding:10px 14px;${ok ? 'background:#173d36;border-color:var(--teal)' : ''}"><b style="color:${S.sides[s].c};width:100px">${esc(S.sides[s].n)}</b><span class="grow" style="font-size:18px">${esc(t)}</span><b>${ok ? '✓' : '✗'}</b></div>`;
      }).join('') || '<p class="center mut">محد كتب شي</p>'}</div>`;
      if (ctx.host) out += `<p class="mut small center" style="margin:6px 0 0">لو أحد كتبها صح بطريقة ثانية، اضغط على جوابه وتنحسب له.</p>`;
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'المثل التالي ←'}</button>`);
      return out;
    },
    ui: { put() { const t = App.take('prva'); if (t) App.act({ k: 'put', t }); } }
  });
})();
