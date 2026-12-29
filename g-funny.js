/* أظرف جواب — سؤال مفتوح، الكل يكتب أظرف جواب، وبعدين تصوّتون بدون أسماء */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.funny;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('funny', bank, 15, x => x)];
    S.q = P.qs[P.i++];
    Kit.col.begin(S, S.sides.map((_, i) => i), 'write');
    S.ans = null; S.ord = null; S.res = null;
  }
  function toVote(S) {
    S.ans = { ...S.cv }; S.ord = shuffle(Object.keys(S.ans).map(Number));
    if (S.ord.length < 2) { S.res = { c: {}, pts: S.sides.map(() => 0) }; S.ph = 'res'; return; }
    Kit.col.begin(S, S.sides.map((_, i) => i), 'vote');
  }
  function tally(S) {
    const c = {}, pts = S.sides.map(() => 0);
    Object.values(S.cv).forEach(k => { const a = S.ord[k]; if (a != null) { c[a] = (c[a] || 0) + 1; pts[a]++; } });
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { c, pts }; S.ph = 'res';
  }
  App.register({
    id: 'funny', title: 'أظرف جواب', color: '#ff8fb1', ai: false,
    desc: 'سؤال مفتوح مثل «أسوأ شي تقوله بأول يوم دوام». الكل يكتب، وتصوّتون على أظرف جواب بدون ما تعرفون مين كاتبه.',
    tags: ['٣ لاعبين وأكثر', 'ضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><path d="M14 18h92v54H54l-20 18V72H14z" fill="#fbf1dc"/></g><path d="M38 40q22 22 44 0" stroke="#0d0a12" stroke-width="6" fill="#ff5a4e" stroke-linecap="round"/><g fill="#0d0a12"><circle cx="42" cy="32" r="4"/><circle cx="78" cy="32" r="4"/></g></svg>`,
    how: 'يطلع سؤال مفتوح، وكل واحد يكتب <b>أظرف جواب</b> يجي في باله بالسر. بعدين تطلع الأجوبة كلها بدون أسماء، وكل واحد يصوّت لأظرف جواب (ما يصوّت لنفسه). كل صوت = <b>نقطة</b> لصاحب الجواب.',
    sides: { kind: 'players', min: 3, max: 12, def: 5, minOnline: 3 },
    unit: 'سؤال',
    settings: [{ id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[5, '٥'], [8, '٨'], [12, '١٢']], def: 8 }],
    async preload() { bank = bank || (await loadData('funny')).filter(Boolean); },
    bankLeft() { return bank ? Fresh.left('funny', bank, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.funny = { qs: Fresh.take('funny', bank, st.rounds, x => x), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, salt: Kit.salt() };
      newRound(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'write') return { ...S, cv: Kit.col.mask(S) };
      if (S.ph === 'vote') return { ...S, cv: Kit.col.mask(S), ans: null, ord: null, list: S.ord.map(s => S.ans[s]), px: Kit.px(S, side => S.ord.indexOf(side)) };
      return S;
    },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write') return;
          const t = String(a.t || '').trim().slice(0, 80); if (!t) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), t)) toVote(S);
          break;
        }
        case 'vote': {
          if (S.ph !== 'vote' || !Number.isInteger(a.t) || S.ord[a.t] == null) return;
          const me = Kit.col.actor(S, pid);
          if (me == null || S.ord[a.t] === me) return;
          if (Kit.col.put(S, me, a.t)) tally(S);
          break;
        }
        case 'force': if (host) { if (S.ph === 'write' && Object.keys(S.cv).length) toVote(S); else if (S.ph === 'vote' && Object.keys(S.cv).length) tally(S); } break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'أظرف واحد فيكم!');
      out += `<div class="qcard"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">${esc(S.q)}</div></div>`;
      if (S.ph === 'write') {
        return out + Kit.col.view(S, ctx, () => `<form class="row" style="margin-top:12px" data-ui="put"><input id="fna" class="grow" maxlength="80" autocomplete="off" placeholder="اكتب أظرف جواب"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>`, { gate: 'اكتب جوابك بالسر' });
      }
      if (S.ph === 'vote') {
        const list = S.list || S.ord.map(s => S.ans[s]);
        return out + Kit.col.view(S, ctx, i => {
          const mine = S.local ? S.ord.indexOf(i) : Kit.mine(S, side => S.ord.indexOf(side));
          return `<p class="center" style="font-weight:800;margin:12px 0 0">${ctx.local ? esc(S.sides[i].n) + '، ' : ''}صوّت لأظرف جواب:</p><div class="col" style="gap:8px;margin-top:10px">${list.map((t, k) => `<button type="button" class="btn w" style="white-space:normal;text-align:start;min-height:52px" ${k === mine ? 'disabled' : `data-act='{"k":"vote","t":${k}}'`}>${esc(t)}${k === mine ? ' <span class="mut small">(جوابك)</span>' : ''}</button>`).join('')}</div>`;
        }, { gate: 'صوّت بالسر', done: 'وصل صوتك! ننتظر الباقين' });
      }
      const r = S.res, ord = S.ord || [];
      out += `<div class="col" style="margin-top:12px;gap:8px">${ord.map(s => [s, r.c[s] || 0]).sort((a, b) => b[1] - a[1]).map(([s, n], k) => `<div class="panel row" style="padding:10px 14px;${k === 0 && n ? 'background:#173d36;border-color:var(--teal)' : ''}"><span class="grow" style="font-size:18px">${k === 0 && n ? '😂 ' : ''}${esc(S.ans[s])}</span><b style="color:${S.sides[s].c}">${esc(S.sides[s].n)}</b><span class="pill" style="background:#2d2639;color:#fff">${toAr(n)} ${n === 1 ? 'صوت' : 'أصوات'}</span></div>`).join('')}</div>`;
      if (r.pts.some(Boolean)) out += Kit.pills(S, r.pts);
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`);
      return out;
    },
    ui: { put() { const t = App.take('fna'); if (t) App.act({ k: 'put', t }); } }
  });
})();
