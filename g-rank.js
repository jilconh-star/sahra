/* رتّبهم — كل واحد معه رقم سري من ١ لـ ١٠، يلمّح له بجواب، والقائد يرتبهم من الأصغر للأكبر */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.rank;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('rank', bank, 12, x => x[0])];
    S.th = P.qs[P.i++];
    S.cap = (S.round - 1) % S.sides.length;
    S.who = S.sides.map((_, i) => i).filter(i => i !== S.cap);
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, S.who.length);
    S.num = {}; S.who.forEach((i, k) => S.num[i] = nums[k]);
    S.ans = {}; S.ord = []; S.res = null; S.pi = 0; S.shown = false;
    S.ph = S.local ? 'see' : 'play';
  }
  function reveal(S) {
    const seq = S.ord.map(i => S.num[i]), k = S.who.length, l = Kit.lis(seq);
    const pts = l + (l === k ? 2 : 0);
    S.team += pts; S.max += k + 2; S.res = { l, k, pts };
    S.sides.forEach(s => s.s = S.team);
    S.ph = 'res';
  }
  const big = (n, c = '#a6e05a') => `<div style="font-family:var(--t);font-size:96px;line-height:1;color:${c};-webkit-text-stroke:3px #0d0a12;paint-order:stroke">${toAr(n)}</div>`;
  const theme = S => `<div class="qcard"><div class="meta">الموضوع</div><div class="q">${esc(S.th[0])}</div>
    <div class="row" style="justify-content:space-between;margin-top:10px;font-weight:800;font-size:15px"><span>١ = ${esc(S.th[1])}</span><span>١٠ = ${esc(S.th[2])}</span></div></div>`;

  App.register({
    id: 'rank', title: 'رتّبهم', color: '#a6e05a', ai: false,
    desc: 'كل واحد معه رقم سري من ١ لـ ١٠ ويلمّح له بجواب. القائد يرتبكم من الأصغر للأكبر.',
    tags: ['٣ لاعبين وأكثر', 'تعاون وضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><rect x="8" y="58" width="28" height="40" rx="7" fill="#fbf1dc"/><rect x="46" y="36" width="28" height="62" rx="7" fill="#ffc93c"/><rect x="84" y="12" width="28" height="86" rx="7" fill="#ff5a4e"/></g><g font-family="Lalezar" font-size="22" text-anchor="middle"><text x="22" y="86">١</text><text x="60" y="74">٥</text><text x="98" y="62" fill="#fff">١٠</text></g></svg>`,
    how: 'كل جولة فيها قائد، والباقين كل واحد ياخذ رقم سري من ١ لـ ١٠. يطلع موضوع مثل «شي تاخذه معك للبر: ١ = ما له داعي، ١٠ = ما ينطلع بدونه». كل واحد يقول جواب يناسب رقمه بدون ما يقول الرقم (اللي رقمه ١٠ يقول «حطب»، واللي رقمه ٢ يقول «مكواة» 😄). بعدين القائد يرتبكم من الأصغر للأكبر. كل ما كان ترتيبه أصح أخذتوا نقاط أكثر، والترتيب الكامل له بونص. اللعبة تعاونية: كلكم فريق واحد.',
    sides: { kind: 'players', min: 3, max: 10, def: 4, minOnline: 3 },
    unit: 'موضوع',
    settings: [{ id: 'rounds', label: 'عدد الجولات', type: 'seg', opts: [[4, '٤'], [6, '٦'], [8, '٨'], [12, '١٢']], def: 6 }],
    async preload() { bank = bank || await loadData('rank'); },
    bankLeft() { return bank ? Fresh.left('rank', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.rank = { qs: Fresh.take('rank', bank, st.rounds, x => x[0]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, team: 0, max: 0, salt: Kit.salt() };
      newRound(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'res' || S.ph === 'over') return S;
      return { ...S, num: null, px: Kit.px(S, i => S.num[i] ?? null) };
    },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      const isCap = S.local ? host : me === S.cap;
      switch (a.k) {
        case 'pv': if (S.local && host && S.ph === 'see') S.shown = true; break;
        case 'pass': if (S.local && host && S.ph === 'see' && S.shown) { S.shown = false; S.pi++; if (S.pi >= S.who.length) S.ph = 'play'; } break;
        case 'ans': if (!S.local && S.ph === 'play' && S.who.includes(me)) { const t = String(a.t || '').trim().slice(0, 50); if (t) S.ans[me] = t; } break;
        case 'ord': if (isCap && S.ph === 'play' && S.who.includes(a.t) && !S.ord.includes(a.t)) S.ord.push(a.t); break;
        case 'undo': if (isCap && S.ph === 'play') S.ord.pop(); break;
        case 'reveal': if ((isCap || host) && S.ph === 'play' && S.ord.length === S.who.length) reveal(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
      }
    },
    view(S, ctx) {
      const team = `<div class="row" style="justify-content:center;margin-bottom:12px"><span class="pill" style="background:#a6e05a;color:#17131f;font-size:16px">نقاط الفريق: ${toAr(S.team)}${S.max ? ' من ' + toAr(S.max) : ''}</span></div>`;
      if (S.ph === 'over') {
        const r = S.max ? S.team / S.max : 0;
        return team + `<div class="qcard"><div class="q" style="font-size:32px">${r >= .85 ? '🏆 تفاهم أسطوري!' : r >= .6 ? '👏 فريق متفاهم' : '😅 تحتاجون تعرفون بعض أكثر'}</div><div class="meta">جمعتوا ${toAr(S.team)} من ${toAr(S.max)}</div></div>`;
      }
      const me = ctx.local ? null : App.mySide(), cap = S.sides[S.cap];
      const isCap = ctx.local || me === S.cap;
      let out = team + `<p class="center" style="font-weight:800;font-size:19px;margin:0 0 10px">الجولة ${toAr(S.round)} من ${toAr(S.rounds)} · القائد: <span style="color:${cap.c}">${esc(cap.n)}</span></p>`;
      out += theme(S);
      if (S.ph === 'see') {
        const cur = S.who[S.pi];
        out += `<div style="margin-top:14px">${S.shown ? `<div class="qcard"><div class="meta">${esc(S.sides[cur].n)}، رقمك السري</div>${big(S.num[cur])}<p>لا تقوله! بس فكّر بجواب يناسبه</p><button class="btn" data-act='{"k":"pass"}'>شفته، خبّه ومرر</button></div>`
          : Kit.gate(S.sides[cur].n, `القائد (${esc(cap.n)}) ما يشوف أي رقم`)}</div>`;
        return out;
      }
      if (S.ph === 'play') {
        const mine = !ctx.local && S.who.includes(me) ? Kit.mine(S, i => S.num[i] ?? null) : null;
        if (mine != null) out += `<div class="panel col" style="margin-top:14px;align-items:center;text-align:center"><span class="mut">رقمك السري</span>${big(mine)}
          <form class="row" style="width:100%" data-ui="ans"><input id="rka" class="grow" maxlength="50" autocomplete="off" placeholder="اكتب جواب يناسب رقمك (أو قوله بصوت)"><button class="btn g" data-keep>أرسل</button></form>
          ${S.ans[me] ? `<span class="small mut">جوابك: «${esc(S.ans[me])}»</span>` : ''}</div>`;
        if (ctx.local) out += `<p class="center" style="font-weight:800;margin:14px 0 4px">كل واحد يقول جوابه بصوت عالي، وبعدين ${esc(cap.n)} يرتّبكم</p>`;
        const left = S.who.filter(i => !S.ord.includes(i));
        out += `<div class="panel col" style="margin-top:14px"><b>${isCap ? 'رتّبهم من الأصغر للأكبر: اضغط على اللي تحسه أصغر رقم أول' : `${esc(cap.n)} يرتّبكم…`}</b>
          <div class="col" style="gap:6px">${S.ord.map((i, k) => `<div class="row" style="background:#2d2639;border-radius:12px;padding:6px 12px"><span class="dot" style="background:#ffc93c">${toAr(k + 1)}</span><b style="color:${S.sides[i].c}">${esc(S.sides[i].n)}</b>${S.ans[i] ? `<span class="mut">«${esc(S.ans[i])}»</span>` : ''}</div>`).join('')}</div>
          ${left.length ? `<div class="mid">${left.map(i => `<button type="button" class="btn w" ${isCap ? `data-act='{"k":"ord","t":${i}}'` : 'disabled'} style="flex-direction:column;gap:0;min-width:120px"><span>${esc(S.sides[i].n)}</span>${S.ans[i] ? `<span class="small" style="font-weight:500">«${esc(S.ans[i])}»</span>` : ''}</button>`).join('')}</div>` : ''}
          ${isCap ? `<div class="mid">${S.ord.length ? `<button class="btn s k" data-act='{"k":"undo"}'>تراجع</button>` : ''}${!left.length ? `<button class="btn g" data-act='{"k":"reveal"}'>اكشف الأرقام</button>` : ''}</div>` : ''}</div>`;
        if (ctx.host && !isCap && !left.length) out += Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"reveal"}'>اكشف الأرقام</button>`);
        return out;
      }
      // res
      let prev = 0;
      out += `<div class="col" style="margin-top:14px;gap:6px">${S.ord.map((i, k) => {
        const n = S.num[i], ok = n > prev; prev = Math.max(prev, n);
        return `<div class="row" style="background:${ok ? '#173d36' : '#3a1f26'};border:2px solid ${ok ? 'var(--teal)' : 'var(--red)'};border-radius:14px;padding:6px 12px"><span class="dot" style="background:#ffc93c">${toAr(k + 1)}</span><b class="grow" style="color:${S.sides[i].c}">${esc(S.sides[i].n)}${S.ans[i] ? ` <span class="mut" style="font-weight:500">«${esc(S.ans[i])}»</span>` : ''}</b><b style="font-family:var(--t);font-size:30px">${toAr(n)}</b></div>`;
      }).join('')}</div>`;
      const r = S.res;
      out += `<div class="qcard" style="margin-top:12px"><div class="q">${r.l === r.k ? '🎯 ترتيب كامل! +' + toAr(r.pts) : `${toAr(r.l)} من ${toAr(r.k)} بالترتيب الصح · +${toAr(r.pts)}`}</div></div>`;
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'الجولة التالية ←'}</button>`);
      return out;
    },
    ui: { ans() { const t = App.take('rka'); if (t) App.act({ k: 'ans', t }); } }
  });
})();
