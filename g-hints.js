/* خمّن من التلميح — خمس تلميحات من الأصعب للأسهل. كل ما عرفته بدري، نقاطك أكثر */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.hints;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('hints', bank, 10, x => x[1])];
    S.q = P.qs[P.i++];
    S.ci = 0; S.got = {}; S.tr = {}; S.feed = []; S.ph = 'play';
    S.end = S.local ? 0 : Date.now() + S.ct * 1000;
  }
  const nC = S => S.q.length - 2;
  const pts = (S, ci) => nC(S) - ci;
  function reveal(S) { S.ph = 'res'; S.end = 0; }
  function nextClue(S) { if (S.ci < nC(S) - 1) { S.ci++; S.end = S.local ? 0 : Date.now() + S.ct * 1000; } else reveal(S); }
  function award(S, side) {
    if (side in S.got) return;
    S.got[side] = S.ci; S.sides[side].s += pts(S, S.ci);
    if (Object.keys(S.got).length >= S.sides.length) reveal(S);
  }
  App.register({
    id: 'hints', title: 'خمّن من التلميح', color: '#c3a6ff', ai: false,
    desc: 'خمس تلميحات تطلع وحدة ورا وحدة، من الأصعب للأسهل. اللي يعرفها من أول تلميح ياخذ ٥ نقاط!',
    tags: ['٢ وأكثر', 'معلومات وذكاء'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round">${[0, 1, 2].map(i => `<rect x="${14 + i * 8}" y="${14 + i * 22}" width="${92 - i * 16}" height="18" rx="6" fill="${['#fbf1dc', '#ffc93c', '#ff9f43'][i]}"/>`).join('')}<circle cx="86" cy="86" r="16" fill="#c3a6ff"/></g><text x="86" y="93" text-anchor="middle" font-size="20" font-weight="900" fill="#0d0a12">؟</text></svg>`,
    how: 'تطلع فئة الجواب، وبعدين أول تلميح (الأصعب). كل شوي تطلع تلميحة أسهل. اكتب تخمينك من جوالك بأي وقت، بس لك <b>تخمين واحد لكل تلميحة</b>. الصح من أول تلميحة = <b>٥ نقاط</b>، الثانية ٤، لين آخر تلميحة بنقطة وحدة. على جهاز واحد: قولوا تخمينكم بصوت، والمضيف يضغط اسم اللي عرفها.',
    sides: { kind: 'players', min: 2, max: 25, def: 4, minOnline: 2 },
    unit: 'لغز',
    settings: [
      { id: 'rounds', label: 'عدد الألغاز', type: 'seg', opts: [[6, '٦'], [10, '١٠'], [15, '١٥']], def: 10 },
      { id: 'ct', label: 'وقت كل تلميحة (عن بعد)', type: 'seg', opts: [[10, '١٠ ث'], [15, '١٥ ث'], [20, '٢٠ ث']], def: 15 }
    ],
    async preload() { bank = bank || (await loadData('hints')).filter(x => x && x.length >= 5); },
    bankLeft() { return bank ? Fresh.left('hints', bank, x => x[1]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.hints = { qs: Fresh.take('hints', bank, st.rounds, x => x[1]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds || 10, ct: st.ct || 15, salt: Kit.salt() };
      newRound(S); return S;
    },
    pub(S) {
      if (S.ph !== 'play') return S;
      return { ...S, q: [S.q[0], null, ...S.q.slice(2, 3 + S.ci)], nq: nC(S), px: Kit.px(S, side => side in S.got ? mainAns(S.q[1]) : null) };
    },
    tick(S, now) { if (S.ph === 'play' && S.end && now > S.end) { nextClue(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      switch (a.k) {
        case 'gs': {
          if (S.local || S.ph !== 'play' || me == null || me in S.got || S.tr[me] === S.ci) return;
          const t = String(a.t || '').trim().slice(0, 40); if (!t) return;
          S.tr[me] = S.ci;
          if (isMatch(t, S.q[1])) { S.feed.unshift([me, null, S.ci]); award(S, me); }
          else S.feed.unshift([me, t]);
          S.feed = S.feed.slice(0, 6);
          break;
        }
        case 'got': if (S.local && host && S.ph === 'play' && S.sides[a.t]) award(S, a.t); break;
        case 'nx': if (host && S.ph === 'play') nextClue(S); break;
        case 'rv': if (host && S.ph === 'play') reveal(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'أذكى واحد!');
      const me = ctx.local ? null : App.mySide(), n = S.nq || nC(S), cl = S.q.slice(2, 3 + (S.ph === 'play' ? S.ci : n));
      out += `<div class="qcard" style="padding:12px"><div class="meta">اللغز ${toAr(S.round)} من ${toAr(S.rounds)} · الفئة</div><div class="q" style="font-size:28px">${esc(S.q[0])}</div></div>`;
      if (S.ph === 'play' && S.end) out += App.timer(S.end, S.ct * 1000);
      out += `<div class="col" style="gap:6px;margin-top:8px">${cl.map((c, i) => `<div class="panel row" style="padding:10px 14px;${S.ph === 'play' && i === S.ci ? 'border-color:#c3a6ff;border-width:3px' : 'opacity:.85'}"><span class="pill" style="background:#c3a6ff;color:#17131f">${toAr(n - i)}</span><span class="grow" style="font-size:19px">${esc(c)}</span></div>`).join('')}</div>`;
      if (S.ph === 'play') {
        const mine = ctx.local ? null : Kit.mine(S, side => side in S.got ? mainAns(S.q[1]) : null);
        if (!ctx.local && me != null) {
          if (me in S.got) out += `<div class="okbox" style="justify-content:center;margin-top:10px">✓ عرفتها: ${esc(mine || '')} (+${toAr(n - S.got[me])})</div>`;
          else if (S.tr[me] === S.ci) out += `<p class="center mut" style="margin-top:10px">خمّنت بهالتلميحة. استنى اللي بعدها ⏳</p>`;
          else out += `<form class="row" style="margin-top:10px" data-ui="gs"><input id="hna" class="grow" maxlength="40" autocomplete="off" placeholder="تخمينك (بـ ${toAr(n - S.ci)} نقاط)"><button class="btn g">خمّن</button></form>`;
        }
        if (S.feed.length) out += `<p class="center small" style="margin:8px 0 0">${S.feed.map(([s, t, ci]) => t == null ? `<b style="color:${S.sides[s].c}">✓ ${esc(S.sides[s].n)} عرفها (+${toAr(n - ci)})</b>` : `<span class="mut">${esc(S.sides[s].n)}: ${esc(t)} ✗</span>`).join(' · ')}</p>`;
        if (ctx.local && ctx.host) out += `<p class="center" style="font-weight:800;margin:10px 0 0">مين عرفها بهالتلميحة؟ (+${toAr(n - S.ci)})</p>` + Kit.who(S, S.sides.map((_, i) => i), { k: 'got' }, { off: Object.keys(S.got).map(Number) });
        if (ctx.host) out += `<div class="mid"><button class="btn ${ctx.local ? '' : 's w'}" data-act='{"k":"nx"}'>${S.ci < n - 1 ? 'التلميح التالي ←' : 'اكشف الجواب'}</button>${S.ci < n - 1 ? `<button class="btn s k" data-act='{"k":"rv"}'>اكشف الحين</button>` : ''}</div>`;
        return out;
      }
      const got = Object.entries(S.got).sort((a, b) => a[1] - b[1]);
      out += `<div class="qcard" style="margin-top:10px"><div class="meta">الجواب</div><div class="q" style="font-size:40px">${esc(mainAns(S.q[1]))}</div><div class="meta">${got.length ? got.map(([s, ci]) => `${esc(S.sides[s].n)} +${toAr(n - ci)}`).join(' · ') : 'محد عرفها 😅'}</div></div>`;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'اللغز التالي ←'}</button>`);
    },
    ui: { gs() { const t = App.take('hna'); if (t) App.act({ k: 'gs', t }); } }
  });
})();
