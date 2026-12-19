/* لو خيروك — واحد يختار بين شيئين، والباقين يتوقعون وش بيختار */
(() => {
  let qs = null;
  function newRound(S) {
    const P = App.bank.wyr;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('wyr', qs, 15, x => x[0])];
    const d = P.qs[P.i++];
    S.d = Math.random() < .5 ? d : [d[1], d[0]];
    const all = S.sides.map((_, i) => i);
    Kit.col.begin(S, [S.turn, ...all.filter(i => i !== S.turn)], 'pick');
    S.res = null;
  }
  function score(S) {
    const c = S.cv[S.turn], pts = S.sides.map(() => 0);
    if (c != null) S.cw.forEach(i => { if (i !== S.turn && S.cv[i] === c) pts[i] = 1; });
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { c: c ?? -1, pts }; S.ph = 'res';
  }
  const AB = ['أ', 'ب'], COL = ['#ff5a4e', '#3fa9ff'];

  App.register({
    id: 'wyr', title: 'لو خيروك', color: '#5b4bd6', cls: 'pur', ai: false,
    desc: 'لو خيروك بين شيئين، وش تختار؟ وأصحابك لازم يتوقعون اختيارك.',
    tags: ['٢ وأكثر', 'تعرف أصحابك؟'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="8" y="22" width="46" height="62" rx="12" fill="#ff5a4e"/><rect x="66" y="22" width="46" height="62" rx="12" fill="#3fa9ff"/></g><circle cx="60" cy="53" r="16" fill="#fbf1dc" stroke="#0d0a12" stroke-width="4"/><text x="60" y="61" font-family="Lalezar" font-size="20" text-anchor="middle">أو</text><g font-family="Lalezar" font-size="26" fill="#fff" text-anchor="middle"><text x="31" y="62">أ</text><text x="89" y="62">ب</text></g></svg>`,
    how: 'كل جولة واحد بالكرسي الساخن 🔥 ويطلع له سؤال «لو خيروك» مثل: تعيش بدون جوال سنة ولا بدون قهوة سنة؟ هو يختار بالسر، والباقين كل واحد يتوقع وش بيختار. اللي يتوقع صح ياخذ <b>نقطة</b>. بعدين ناقشوه ليش اختار كذا 😄',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'سؤال',
    settings: [{ id: 'laps', label: 'كم مرة كل واحد يجلس بالكرسي', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين'], [3, '٣ مرات']], def: 2 }],
    async preload() { qs = qs || await loadData('wyr'); },
    bankLeft() { return qs ? Fresh.left('wyr', qs, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.wyr = { qs: Fresh.take('wyr', qs, sides.length * st.laps, x => x[0]), i: 0 };
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'pick' ? { ...S, cv: Kit.col.mask(S) } : S; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': if (S.ph === 'pick' && (a.t === 0 || a.t === 1) && Kit.col.put(S, Kit.col.actor(S, pid), a.t)) score(S); break;
        case 'force': if (host && S.ph === 'pick' && S.turn in S.cv) score(S); break;
        case 'next': if (host && S.ph === 'res') {
          S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          if (S.lap > S.laps) S.ph = 'over'; else newRound(S);
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.turn });
      if (S.ph === 'over') return out + Kit.over(S, 'يعرفكم أكثر من نفسكم!');
      const H = S.sides[S.turn];
      out += `<p class="center" style="font-weight:800;font-size:19px;margin:0 0 10px">🔥 بالكرسي الساخن: <span style="color:${H.c}">${esc(H.n)}</span> · الدور ${toAr(S.lap)} من ${toAr(S.laps)}</p>`;
      const opts = (act, on) => `<div class="grid2" style="margin-top:12px">${S.d.map((t, k) => `<button type="button" class="btn" style="min-height:110px;font-size:21px;line-height:1.5;background:${COL[k]};color:#fff;${on === k ? 'outline:4px solid var(--cream);outline-offset:3px' : ''}" ${act ? `data-act='{"k":"put","t":${k}}'` : 'disabled'}><span style="font-family:var(--t);font-size:30px">${AB[k]}</span>&nbsp; ${esc(t)}</button>`).join('')}</div>`;
      if (S.ph === 'pick') {
        out += `<div class="qcard"><div class="meta">لو خيروك…</div><div class="q"><span style="color:${COL[0]}">${esc(S.d[0])}</span> <span class="mut">ولا</span> <span style="color:${COL[1]}">${esc(S.d[1])}</span>؟</div></div>`;
        out += Kit.col.view(S, ctx, i => `<p class="center" style="font-weight:800;font-size:19px;margin:14px 0 0">${i === S.turn ? `${esc(H.n)}، وش تختار أنت؟` : `${ctx.local ? esc(S.sides[i].n) + '، ' : ''}وش بيختار ${esc(H.n)}؟`}</p>` + opts(true), { gate: 'اختر بالسر!', spect: 'ننتظر الباقين…' });
        return out;
      }
      const r = S.res;
      out += `<div class="qcard"><div class="q">${r.c >= 0 ? `${esc(H.n)} اختار: <span style="color:${COL[r.c]}">${AB[r.c]}. ${esc(S.d[r.c])}</span>` : `${esc(H.n)} ما اختار`}</div></div>`;
      out += opts(false, r.c);
      const right = Object.entries(S.cv).filter(([i, v]) => +i !== S.turn && v === r.c).map(([i]) => +i);
      const wrong = Object.entries(S.cv).filter(([i, v]) => +i !== S.turn && v !== r.c).map(([i]) => +i);
      out += `<div class="panel col" style="margin-top:12px;gap:6px">${right.length ? `<div>✓ توقعوا صح: ${Kit.names(S, right)}</div>` : ''}${wrong.length ? `<div>✕ توقعوا غلط: ${Kit.names(S, wrong)}</div>` : ''}<div class="mut small">ناقشوه: ليش اختار كذا؟</div></div>`;
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>التالي ←</button>`);
      return out;
    }
  });
})();
