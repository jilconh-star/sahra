/* مين الأكثر؟ — صوّتوا مين أكثر واحد فيكم ممكن يسوي الشي. اللي يتوقع الأغلبية ياخذ نقطة */
(() => {
  let qs = null;
  function newRound(S) {
    const P = App.bank.most;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('most', qs, 15, x => x)];
    S.q = P.qs[P.i++];
    Kit.col.begin(S, S.sides.map((_, i) => i), 'vote');
    S.res = null;
  }
  function tally(S) {
    const c = S.sides.map(() => 0);
    Object.values(S.cv).forEach(t => { if (c[t] != null) c[t]++; });
    const mx = Math.max(...c), top = c.map((n, i) => n === mx && mx > 0 ? i : -1).filter(i => i >= 0);
    const pts = S.sides.map(() => 0);
    Object.entries(S.cv).forEach(([v, t]) => { if (top.includes(t)) pts[+v] = 1; });
    pts.forEach((p, i) => S.sides[i].s += p);
    top.forEach(i => S.cr[i] = (S.cr[i] || 0) + 1);
    S.res = { c, top, pts, votes: S.open ? { ...S.cv } : null };
    S.ph = 'res';
  }

  App.register({
    id: 'most', title: 'مين الأكثر؟', color: '#ffb36b', ai: false,
    desc: '«مين أكثر واحد ممكن ينام بالعرس؟» صوّتوا على بعض، وشوفوا مين ياخذ اللقب.',
    tags: ['٣ لاعبين وأكثر', 'ضحك وفضايح'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><path d="M34 34l10-18 16 12 16-12 10 18z" fill="#ffc93c"/><circle cx="60" cy="62" r="26" fill="#fbf1dc"/><path d="M12 102c4-14 14-20 22-20M108 102c-4-14-14-20-22-20" fill="none"/></g><g fill="#0d0a12"><circle cx="51" cy="58" r="4"/><circle cx="69" cy="58" r="4"/></g><path d="M50 72q10 8 20 0" stroke="#0d0a12" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M14 60l12 6M106 60l-12 6" stroke="#ff5a4e" stroke-width="6" stroke-linecap="round"/></svg>`,
    how: 'يطلع سؤال مثل «مين أكثر واحد ممكن يتأخر على عرسه؟». كل واحد يصوّت بالسر على واحد من الموجودين (حتى نفسه). بعدين نكشف النتيجة ومين أخذ اللقب 👑. اللي صوّت لصاحب اللقب ياخذ <b>نقطة</b>، يعني حاول تتوقع وش بيقولون الأغلبية.',
    sides: { kind: 'players', min: 3, max: 12, def: 5, minOnline: 3 },
    unit: 'سؤال',
    settings: [
      { id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[8, '٨'], [12, '١٢'], [20, '٢٠']], def: 12 },
      { id: 'open', label: 'التصويت', type: 'seg', opts: [[0, 'سري'], [1, 'نكشف مين صوّت لمين']], def: 0 }
    ],
    async preload() { qs = qs || await loadData('most'); },
    bankLeft() { return qs ? Fresh.left('most', qs, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.most = { qs: Fresh.take('most', qs, st.rounds, x => x), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, open: st.open, cr: {} };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'vote' ? { ...S, cv: Kit.col.mask(S) } : S; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': if (S.ph === 'vote' && Number.isInteger(a.t) && S.sides[a.t] && Kit.col.put(S, Kit.col.actor(S, pid), a.t)) tally(S); break;
        case 'force': if (host && S.ph === 'vote' && Object.keys(S.cv).length) tally(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') {
        const king = Object.entries(S.cr).sort((a, b) => b[1] - a[1])[0];
        return out + Kit.over(S, 'يعرفكم زين!') + (king ? `<div class="qcard" style="margin-top:12px"><div class="q">👑 صاحب أكثر ألقاب: ${esc(S.sides[king[0]].n)} (${toAr(king[1])})</div></div>` : '');
      }
      out += `<div class="qcard"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">مين أكثر واحد ${esc(S.q)}؟</div></div>`;
      if (S.ph === 'vote') {
        out += Kit.col.view(S, ctx, i => `<p class="center" style="font-weight:800;margin:14px 0 0">${ctx.local ? esc(S.sides[i].n) + '، ' : ''}صوّت بالسر:</p>` + Kit.who(S, S.sides.map((_, j) => j), { k: 'put' }), { gate: 'صوّت بالسر، ومحد يطل!' });
        return out;
      }
      const r = S.res, mx = Math.max(1, ...r.c);
      out += `<div class="col" style="margin-top:14px;gap:6px">${r.c.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]).map(([n, i]) => `<div class="row" style="gap:8px"><b style="width:110px;color:${S.sides[i].c}">${r.top.includes(i) ? '👑 ' : ''}${esc(S.sides[i].n)}</b>
        <div class="grow" style="background:#2d2639;border-radius:10px;height:26px;overflow:hidden"><i style="display:block;height:100%;width:${100 * n / mx}%;background:${S.sides[i].c}"></i></div><b style="width:28px;text-align:center">${toAr(n)}</b></div>`).join('')}</div>`;
      out += `<div class="qcard" style="margin-top:12px"><div class="q">${r.top.length ? `👑 ${r.top.map(i => esc(S.sides[i].n)).join(' و ')}` : 'محد صوّت'}</div><div class="meta">${r.top.length > 1 ? 'تعادل! ' : ''}اللي صوّتوا ${r.top.length > 1 ? 'لهم' : 'له'} ياخذون نقطة</div></div>`;
      if (r.votes) out += `<p class="center mut small">${Object.entries(r.votes).map(([v, t]) => esc(S.sides[v].n) + ' ← ' + esc(S.sides[t].n)).join(' · ')}</p>`;
      out += Kit.pills(S, r.pts);
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`);
      return out;
    }
  });
})();
