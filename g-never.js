/* عمرك سويتها؟ — كل واحد يقول بالسر سواها ولا لا، ويتوقع كم واحد سواها */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.never;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('never', bank, 15, x => x)];
    S.q = P.qs[P.i++];
    Kit.col.begin(S, S.sides.map((_, i) => i), 'ans');
    S.res = null; App._nv = null;
  }
  function reveal(S) {
    const yes = Object.entries(S.cv).filter(([, v]) => v.y).map(([s]) => +s);
    const pts = S.sides.map(() => 0);
    Object.entries(S.cv).forEach(([s, v]) => { if (v.g === yes.length) pts[+s] = 1; });
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { yes, n: Object.keys(S.cv).length, pts, g: Object.fromEntries(Object.entries(S.cv).map(([s, v]) => [s, v.g])) };
    S.ph = 'res';
  }
  App.register({
    id: 'never', title: 'عمرك سويتها؟', color: '#c9a7ff', cls: 'pur', ai: false,
    desc: '«عمرك نمت بالدوام؟» كل واحد يجاوب بالسر ويتوقع كم واحد فيكم سواها. الفضايح تنكشف!',
    tags: ['٣ لاعبين وأكثر', 'ضحك وفضايح'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="10" y="24" width="46" height="62" rx="12" fill="#a6e05a"/><rect x="64" y="24" width="46" height="62" rx="12" fill="#ff5a4e"/></g><path d="M22 56l8 8 16-18" stroke="#0d0a12" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M78 44l18 22M96 44L78 66" stroke="#0d0a12" stroke-width="6" stroke-linecap="round"/></svg>`,
    how: 'يطلع سؤال مثل «عمرك نمت بالدوام؟». كل واحد يختار بالسر <b>إيه سويتها</b> أو <b>لا</b>، وبعدها يتوقع كم واحد من الموجودين سواها. اللي يتوقع العدد بالضبط ياخذ <b>نقطة</b>. بالنهاية نكشف مين سواها 😏 (تقدرون تخلونها سرية بالإعدادات).',
    sides: { kind: 'players', min: 3, max: 12, def: 5, minOnline: 3 },
    unit: 'سؤال',
    settings: [
      { id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[8, '٨'], [12, '١٢'], [20, '٢٠']], def: 12 },
      { id: 'open', label: 'نكشف الأسماء؟', type: 'seg', opts: [[1, 'إيه، نكشف مين سواها'], [0, 'لا، العدد بس']], def: 1 }
    ],
    async preload() { bank = bank || (await loadData('never')).filter(Boolean); },
    bankLeft() { return bank ? Fresh.left('never', bank, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.never = { qs: Fresh.take('never', bank, st.rounds, x => x), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, open: st.open };
      newRound(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'ans') return { ...S, cv: Kit.col.mask(S) };
      if (S.ph === 'res' && !S.open) return { ...S, cv: {}, res: { ...S.res, yes: S.res.yes.map(() => -1) } };
      return S;
    },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'ans' || ![0, 1].includes(a.y) || !Number.isInteger(a.g) || a.g < 0 || a.g > S.sides.length) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), { y: a.y, g: a.g })) reveal(S);
          break;
        }
        case 'force': if (host && S.ph === 'ans' && Object.keys(S.cv).length) reveal(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'يعرفكم زين!');
      out += `<div class="qcard"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">عمرك ${esc(S.q)}؟</div></div>`;
      if (S.ph === 'ans') {
        return out + Kit.col.view(S, ctx, i => {
          const y = App._nv;
          if (y == null) return `<p class="center" style="font-weight:800;margin:12px 0 0">${ctx.local ? esc(S.sides[i].n) + '، ' : ''}جاوب بصراحة (محد بيشوف):</p>
            <div class="mid"><button type="button" class="btn g" style="min-width:130px" data-ui="nv" data-v="1">إيه سويتها 🙋</button><button type="button" class="btn r" style="min-width:130px" data-ui="nv" data-v="0">لا أبد 🙅</button></div>`;
          return `<p class="center" style="font-weight:800;margin:12px 0 0">جاوبت «${y ? 'إيه' : 'لا'}». كم واحد فيكم تتوقع سواها؟ (أنت معهم)</p>
            <div class="mid">${S.sides.map((_, k) => k).concat(S.sides.length).map(k => `<button type="button" class="btn w" style="min-width:56px" data-ui="nvg" data-g="${k}">${toAr(k)}</button>`).join('')}</div>
            <div class="mid"><button type="button" class="btn s k" data-ui="nv" data-v="">غيّرت رايي</button></div>`;
        }, { gate: 'جاوب بالسر' });
      }
      const r = S.res;
      out += `<div class="qcard" style="margin-top:12px"><div class="q" style="font-size:44px">${toAr(r.yes.length)} من ${toAr(r.n)}</div><div class="meta">${r.yes.length ? 'سووها!' : 'محد سواها 😇'}</div></div>`;
      if (S.open && r.yes.length) out += `<div class="mid">${r.yes.map(i => `<span class="pill" style="background:${S.sides[i].c};color:#fff">🙋 ${esc(S.sides[i].n)}</span>`).join('')}</div>`;
      out += `<p class="center mut small" style="margin:6px 0 0">التوقعات: ${Object.entries(r.g).map(([s, g]) => esc(S.sides[s].n) + ' ' + toAr(g) + (g === r.yes.length ? ' 🎯' : '')).join(' · ')}</p>`;
      if (r.pts.some(Boolean)) out += Kit.pills(S, r.pts);
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`);
      return out;
    },
    ui: {
      nv(el) { App._nv = el.dataset.v === '' ? null : +el.dataset.v; App.render(); },
      nvg(el) { const y = App._nv; if (y == null) return; App._nv = null; App.act({ k: 'put', y, g: +el.dataset.g }); }
    }
  });
})();
