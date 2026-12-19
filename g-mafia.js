/* المافيا — مافيا مخفية بينكم، والموقع هو الراوي */
(() => {
  const R = [
    { n: 'مواطن', e: '🙂', c: '#25c2a6', d: 'ما عندك قدرة خاصة. ركّز بالنقاش واكشف المافيا، وصوّت عليهم بالنهار.' },
    { n: 'مافيا', e: '😈', c: '#ff5a4e', d: 'كل ليلة تختار مع زملائك واحد تطلّعونه. بالنهار مثّل إنك بريء ولا تنكشف.' },
    { n: 'الطبيب', e: '🩺', c: '#3fa9ff', d: 'كل ليلة تختار واحد تحميه (حتى نفسك)، ولو المافيا اختاروه ما يطلع. ما تحمي نفس الشخص ليلتين ورا بعض.' },
    { n: 'المحقق', e: '🔎', c: '#ffc93c', d: 'كل ليلة تحقق مع واحد وتعرف إذا هو مافيا ولا لا. استفد من المعلومة ولا تكشف نفسك بدري.' }
  ];
  const alive = S => S.alive.map((a, i) => a ? i : -1).filter(i => i >= 0);
  /* سر كل لاعب: دوره، وزملاءه لو مافيا، وتحقيقاته لو محقق */
  function priv(S, i) {
    const r = S.role[i], o = { r, my: S.nv?.[i] ?? null };
    if (r === 1) { o.m = S.role.map((x, j) => x === 1 ? j : -1).filter(j => j >= 0); o.mv = o.m.filter(j => S.nv?.[j] != null).map(j => [j, S.nv[j]]); }
    if (r === 2) o.lp = S.lastProt;
    if (r === 3) o.chk = S.chk;
    return o;
  }
  function deal(S) {
    const n = S.sides.length;
    let mc = S.cfg.mafia || (n <= 6 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : 4);
    mc = Math.max(1, Math.min(mc, Math.floor((n - 1) / 2)));
    const idx = shuffle([...Array(n).keys()]);
    S.role = Array(n).fill(0);
    let k = 0;
    for (; k < mc; k++) S.role[idx[k]] = 1;
    if (S.cfg.doc && n >= 4) S.role[idx[k++]] = 2;
    if (S.cfg.det && n >= 5) S.role[idx[k++]] = 3;
    Object.assign(S, { mc, alive: Array(n).fill(1), salt: Kit.salt(), night: 0, day: 0, chk: [], lastProt: -1, nv: {}, dv: {}, news: null, out: null, win: null, tally: null, skip: 0, end: 0, ph: 'roles', pi: 0, shown: false, ready: [] });
  }
  function toNight(S) { S.night++; S.ph = 'night'; S.nv = {}; S.order = alive(S); S.pi = 0; S.shown = false; S.end = 0; S.out = null; }
  function checkWin(S) {
    const al = alive(S), m = al.filter(i => S.role[i] === 1).length, c = al.length - m;
    const w = m === 0 ? 'c' : m >= c ? 'm' : null;
    if (!w) return false;
    S.win = w; S.ph = 'over'; S.end = 0;
    S.sides.forEach((s, i) => { if ((S.role[i] === 1) === (w === 'm')) s.s++; });
    return true;
  }
  function resolveNight(S) {
    const votes = {};
    alive(S).forEach(i => { if (S.role[i] === 1 && S.nv[i] != null) votes[S.nv[i]] = (votes[S.nv[i]] || 0) + 1; });
    const mx = Math.max(0, ...Object.values(votes));
    const top = Object.keys(votes).filter(k => votes[k] === mx).map(Number);
    const target = top.length ? pick(top) : null;
    const doc = alive(S).find(i => S.role[i] === 2);
    const prot = doc != null ? S.nv[doc] ?? null : null;
    S.lastProt = prot ?? -1;
    const saved = target != null && prot === target;
    if (target != null && !saved) S.alive[target] = 0;
    S.news = { t: target != null && !saved ? target : -1, saved: saved ? 1 : 0, n: S.night };
    S.nv = {}; S.ph = 'morning';
    checkWin(S);
  }
  function resolveVote(S, forced) {
    let t = forced;
    if (t === undefined) {
      const c = {}; let skip = 0;
      Object.values(S.dv).forEach(v => { if (v === -1) skip++; else c[v] = (c[v] || 0) + 1; });
      const mx = Math.max(0, ...Object.values(c));
      const top = Object.keys(c).filter(k => c[k] === mx).map(Number);
      t = top.length === 1 && mx > skip ? top[0] : -1;
      S.tally = c; S.skip = skip;
    }
    if (t >= 0) S.alive[t] = 0;
    S.out = t; S.news = null; S.ph = 'verdict'; S.end = 0;
    checkWin(S);
  }
  /* الدور المعروف للكل: اللي طلعوا (لو الإعداد يكشف) أو بآخر اللعبة */
  const known = (S, i) => S.ph === 'over' ? (S.role || [])[i] : !S.alive[i] && S.cfg.reveal ? (S.role ? S.role[i] : S.rv?.[i]) : null;
  function roster(S, me) {
    return `<div class="plist" style="justify-content:center;margin-bottom:12px">${S.sides.map((s, i) => {
      const r = known(S, i), dead = !S.alive[i];
      return `<span class="pl" style="${dead ? 'opacity:.6' : ''}"><span class="dot" style="background:${s.c}">${dead ? '💀' : esc(s.n.slice(0, 1))}</span><span style="${dead ? 'text-decoration:line-through' : ''}">${esc(s.n)}</span>${r != null ? ' ' + R[r].e : ''}${i === me ? ' (أنت)' : ''}</span>`;
    }).join('')}</div>`;
  }
  function card(S, P, i) {
    if (!P) return '<p class="center mut">ما وصلنا دورك… لحظات</p>';
    const r = R[P.r];
    let x = '';
    if (P.r === 1) x += `<p style="margin:10px 0 0;font-weight:800">${P.m.length > 1 ? 'المافيا: ' + P.m.map(j => esc(S.sides[j].n)).join(' و ') : 'أنت المافيا الوحيد!'}</p>`;
    if (P.r === 3 && P.chk?.length) x += `<p style="margin:10px 0 0;font-weight:800">تحقيقاتك: ${P.chk.map(([t, m]) => esc(S.sides[t].n) + (m ? ' 😈 مافيا' : ' 🙂 بريء')).join(' · ')}</p>`;
    return `<div class="qcard" style="background:${r.c}"><div class="meta" style="color:#17131f">${esc(S.sides[i].n)}، دورك:</div><div style="font-size:60px;line-height:1.15">${r.e}</div>
      <div class="q" style="font-family:var(--t);font-weight:400;font-size:46px">${r.n}</div><p style="margin:6px 0 0;font-weight:500">${r.d}</p>${x}</div>`;
  }
  function nightUI(S, i, P, local) {
    if (!P) return '<p class="center mut">لحظات…</p>';
    const al = alive(S), nm = j => esc(S.sides[j].n);
    const done = P.my != null;
    if (local && done) {
      const msg = P.r === 1 ? `😈 اخترتوا ${nm(P.my)}` : P.r === 2 ? `🩺 بتحمي ${nm(P.my)} الليلة` : P.r === 3 ? (P.chk.at(-1)?.[1] ? `🔎 ${nm(P.my)} … <span style="color:#a3263a">مافيا 😈</span>` : `🔎 ${nm(P.my)} … مو مافيا 🙂`) : '😴 تصبح على خير';
      return `<div class="qcard"><div class="q">${msg}</div><p>خبّ الشاشة ومرر الجوال للي بعدك</p><button class="btn" data-act='{"k":"pass"}'>تم، خبّه ومرر</button></div>`;
    }
    let h = '', list = al.filter(j => j !== i), opt = { on: P.my };
    if (P.r === 1) {
      h = '😈 مين تطلّعون الليلة؟';
      list = al.filter(j => !P.m.includes(j));
      opt.tag = j => { const by = P.mv.filter(([m, t]) => t === j && m !== i).map(([m]) => S.sides[m].n); return by.length ? ' · اختاره ' + by.map(esc).join(' و ') : ''; };
    } else if (P.r === 2) {
      h = '🩺 مين تحمي الليلة؟'; list = al; opt.off = [P.lp];
      if (P.lp >= 0 && S.alive[P.lp]) h += `<div class="mut small" style="font-weight:500">ما تقدر تحمي ${nm(P.lp)} ليلتين ورا بعض</div>`;
    } else if (P.r === 3) {
      if (done) { const last = P.chk.at(-1); return `<div class="qcard"><div class="q">🔎 ${nm(last[0])} … ${last[1] ? '<span style="color:#a3263a">مافيا 😈</span>' : 'مو مافيا 🙂'}</div><p class="mut">احفظ المعلومة وانتظر الصبح</p></div>`; }
      h = '🔎 مين تحقق معه الليلة؟';
    } else {
      h = '😴 أنت نايم';
      h += '<div class="mut small" style="font-weight:500">اضغط على أي اسم (ما له أي تأثير) عشان محد يعرف دورك من حركتك</div>';
    }
    let out = `<div class="qcard" style="background:#211b2b;color:var(--cream);border-color:#0d0a12"><div class="q">${h}</div></div>${Kit.who(S, list, { k: 'nact' }, opt)}`;
    if (!local && done) out += `<div class="okbox" style="justify-content:center">✓ ${P.r === 0 ? 'تم' : 'اخترت ' + nm(P.my) + '، تقدر تغيّر لين يخلص الليل'}</div>`;
    return out;
  }

  App.register({
    id: 'mafia', title: 'المافيا', color: '#c2304a', cls: 'pur', ai: false,
    desc: 'بينكم مافيا مخفية. بالليل يطلّعون واحد، وبالنهار تكشفونهم بالنقاش والتصويت.',
    tags: ['٤ لاعبين وأكثر', 'خداع وتحقيق'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><path d="M24 46h72l-7-28c-2-7-9-10-29-10s-27 3-29 10z" fill="#211b2b"/><rect x="10" y="42" width="100" height="12" rx="6" fill="#211b2b"/><circle cx="60" cy="76" r="28" fill="#fbf1dc"/><path d="M31 66h58v13c-10 5-19 0-29 0s-19 5-29 0z" fill="#ff5a4e"/></g><circle cx="47" cy="72" r="5" fill="#0d0a12"/><circle cx="73" cy="72" r="5" fill="#0d0a12"/><path d="M51 93q9 5 18 0" stroke="#0d0a12" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
    how: 'كل واحد ياخذ دور بالسر: <b>مافيا</b> 😈، <b>طبيب</b> 🩺، <b>محقق</b> 🔎، أو <b>مواطن</b> 🙂. بالليل المافيا يختارون واحد يطلّعونه، والطبيب يحمي واحد، والمحقق يكشف واحد. بالنهار تتناقشون وتصوّتون على اللي تشكّون فيه. المواطنين يفوزون لو طلّعوا كل المافيا، والمافيا يفوزون لو صار عددهم مثل الباقين. الموقع هو الراوي: ما تحتاجون أحد يدير اللعبة. بجهاز واحد تمررون الجوال بالليل وكل واحد يسوي دوره بالسر.',
    sides: { kind: 'players', min: 4, max: 14, def: 6, minOnline: 4 },
    settings: [
      { id: 'mafia', label: 'عدد المافيا', type: 'seg', opts: [[0, 'تلقائي'], [1, '١'], [2, '٢'], [3, '٣']], def: 0 },
      { id: 'doc', label: 'الطبيب', type: 'seg', opts: [[1, 'موجود'], [0, 'بدون']], def: 1 },
      { id: 'det', label: 'المحقق', type: 'seg', opts: [[1, 'موجود'], [0, 'بدون']], def: 1 },
      { id: 'reveal', label: 'لما أحد يطلع', type: 'seg', opts: [[1, 'ينكشف دوره'], [0, 'يبقى سر']], def: 1 },
      { id: 'talk', label: 'وقت النقاش بالنهار', type: 'seg', opts: [[120, 'دقيقتين'], [180, '٣ دقايق'], [300, '٥ دقايق'], [0, 'بدون وقت']], def: 180 }
    ],
    async start(st, sides, pl, { online }) {
      const S = { sides, local: !online, cfg: { mafia: st.mafia, doc: st.doc, det: st.det, reveal: st.reveal, talk: st.talk } };
      deal(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'over') return { ...S, nv: {}, px: null };
      const c = { ...S, role: null, nv: null, chk: null, lastProt: null, rv: {} };
      S.alive.forEach((a, i) => { if (!a && S.cfg.reveal) c.rv[i] = S.role[i]; });
      c.nd = Object.keys(S.nv || {}).length;
      c.px = Kit.px(S, i => priv(S, i));
      return c;
    },
    tick(S, now) { if (S.ph === 'day' && S.end && now > S.end) { S.ph = 'vote'; S.dv = {}; S.tally = null; S.end = 0; return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'pass': {
          if (!S.local || !host || !S.shown) return;
          if (S.ph === 'roles') { S.shown = false; S.pi++; if (S.pi >= S.sides.length) toNight(S); }
          else if (S.ph === 'night') { if (S.nv[S.order[S.pi]] == null) return; S.shown = false; S.pi++; if (S.pi >= S.order.length) resolveNight(S); }
          break;
        }
        case 'ready': {
          if (S.local || S.ph !== 'roles') return;
          const me = App.sideOf(S, pid);
          if (me != null && !S.ready.includes(me)) { S.ready.push(me); if (S.ready.length >= S.sides.length) toNight(S); }
          break;
        }
        case 'nact': {
          if (S.ph !== 'night') return;
          const me = S.local ? (host && S.shown ? S.order[S.pi] : null) : App.sideOf(S, pid);
          const t = a.t;
          if (me == null || !S.alive[me] || !Number.isInteger(t) || !S.sides[t] || !S.alive[t]) return;
          const r = S.role[me];
          if (S.local && S.nv[me] != null) return;
          if (r === 1 && S.role[t] === 1) return;
          if (r === 2 && t === S.lastProt) return;
          if ((r === 0 || r === 3) && t === me) return;
          if (r === 3) { if (S.nv[me] != null) return; S.chk.push([t, S.role[t] === 1 ? 1 : 0]); }
          S.nv[me] = t;
          if (!S.local && alive(S).every(i => S.nv[i] != null)) resolveNight(S);
          break;
        }
        case 'dvote': {
          if (S.ph !== 'vote' || S.local) return;
          const me = App.sideOf(S, pid), t = a.t;
          if (me == null || !S.alive[me]) return;
          if (t !== -1 && (!Number.isInteger(t) || !S.alive[t] || t === me)) return;
          S.dv[me] = t;
          if (alive(S).every(i => S.dv[i] != null)) resolveVote(S);
          break;
        }
        case 'out': if (host && S.local && S.ph === 'vote' && (a.t === -1 || (Number.isInteger(a.t) && S.alive[a.t]))) resolveVote(S, a.t); break;
        case 'go': {
          if (!host) return;
          if (S.ph === 'roles') toNight(S);
          else if (S.ph === 'night' && !S.local) resolveNight(S);
          else if (S.ph === 'morning') { S.ph = 'day'; S.day++; S.end = S.cfg.talk ? Date.now() + S.cfg.talk * 1000 : 0; }
          else if (S.ph === 'day') { S.ph = 'vote'; S.dv = {}; S.tally = null; S.end = 0; }
          else if (S.ph === 'vote' && !S.local) resolveVote(S);
          else if (S.ph === 'verdict') toNight(S);
          else if (S.ph === 'over') deal(S);
          break;
        }
      }
    },
    view(S, ctx) {
      const me = ctx.local ? null : App.mySide();
      const P = ctx.local ? null : Kit.mine(S, i => priv(S, i));
      const al = alive(S);
      let out = `<p class="center" style="font-weight:800;margin:0 0 8px">${S.ph === 'roles' ? 'توزيع الأدوار' : S.ph === 'night' ? '🌙 الليلة ' + toAr(S.night) : S.ph === 'over' ? 'انتهت اللعبة' : '☀️ النهار ' + toAr(Math.max(1, S.night))} · بينكم ${toAr(S.mc)} مافيا · باقي ${toAr(al.length)} لاعبين</p>`;
      out += roster(S, me);
      const mine = () => !ctx.local && me != null && P ? `<details class="panel" style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">ورني دوري</summary><div style="margin-top:10px">${card(S, P, me)}</div></details>` : '';
      if (S.ph === 'roles') {
        if (ctx.local) {
          out += S.shown ? card(S, priv(S, S.pi), S.pi) + `<div class="mid"><button class="btn" data-act='{"k":"pass"}'>شفته، خبّه ومرر</button></div>`
            : Kit.gate(S.sides[S.pi].n, 'بتشوف دورك بالسر. لا تخلي أحد يطل!');
          out += `<p class="center mut small">${toAr(S.pi)} من ${toAr(S.sides.length)} شافوا أدوارهم</p>`;
        } else {
          out += me != null ? card(S, P, me) : '<p class="center mut">أنت تتفرج هالجولة</p>';
          out += `<div class="mid">${me != null && !S.ready.includes(me) ? `<button class="btn g" data-act='{"k":"ready"}'>شفت دوري، جاهز</button>` : `<span class="mut">جاهز: ${toAr(S.ready.length)} من ${toAr(S.sides.length)}</span>`}</div>`;
          out += Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"go"}'>ابدأ الليل الحين</button>`);
        }
      } else if (S.ph === 'night') {
        if (ctx.local) {
          const cur = S.order[S.pi];
          out += S.shown ? nightUI(S, cur, priv(S, cur), true) : Kit.gate(S.sides[cur].n, `الليل: كل واحد ياخذ الجوال بدوره ويسوي دوره بالسر. الباقين غمّضوا 😴`);
          out += `<p class="center mut small">${toAr(S.pi)} من ${toAr(S.order.length)} خلّصوا</p>`;
        } else {
          if (me == null) out += '<p class="center mut">الكل نايم… أنت تتفرج</p>';
          else if (!S.alive[me]) out += '<div class="qcard"><div class="q">👻 طلعت من اللعبة</div><p>تفرّج بس لا تساعد أحد!</p></div>';
          else out += nightUI(S, me, P, false);
          const nd = S.nv ? Object.keys(S.nv).length : S.nd || 0;
          out += `<p class="center mut small">خلّص ${toAr(nd)} من ${toAr(al.length)}</p>`;
          out += Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"go"}'>خلّص الليل الحين</button>`);
        }
      } else if (S.ph === 'morning') {
        const N = S.news, r = N.t >= 0 ? known(S, N.t) : null;
        out += `<div class="qcard"><div class="meta">صباح الخير! هذا اللي صار الليلة ${toAr(N.n)}</div><div class="q">${N.t >= 0 ? `💀 طلع <b>${esc(S.sides[N.t].n)}</b>${r != null ? `، وكان ${R[r].e} ${R[r].n}` : ''}` : N.saved ? '🩺 المافيا هاجموا أحد، بس الطبيب أنقذه! محد طلع' : '🌙 الليلة مرت بهدوء، محد طلع'}</div></div>`;
        out += mine() + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"go"}'>ابدأ النقاش ☀️</button>`);
      } else if (S.ph === 'day') {
        out += `<div class="qcard"><div class="q">ناقشوا: مين المافيا؟</div>${S.end ? App.timer(S.end, S.cfg.talk * 1000) : ''}<p class="mut" style="margin:6px 0 0">كل واحد يدافع عن نفسه ويقول مين يشك فيه. اللي طلعوا ما يتكلمون!</p></div>`;
        out += mine() + Kit.hostBtn(ctx, `<button class="btn r" data-act='{"k":"go"}'>وقت التصويت ←</button>`);
      } else if (S.ph === 'vote') {
        if (ctx.local) {
          out += `<div class="qcard"><div class="q">صوّتوا!</div><p style="margin:6px 0 0">على العد ٣، ٢، ١ كل واحد يأشر على اللي يشك فيه، واضغطوا على اللي أخذ أكثر أصوات</p></div>`;
          out += Kit.who(S, al, { k: 'out' }) + `<div class="mid"><button class="btn s k" data-act='{"k":"out","t":-1}'>تعادل، محد يطلع</button></div>`;
        } else {
          const voted = Object.keys(S.dv).length;
          out += `<div class="qcard"><div class="q">مين تطلّعون؟</div><div class="meta">صوّت ${toAr(voted)} من ${toAr(al.length)} · التعادل ما يطلّع أحد</div></div>`;
          if (me != null && S.alive[me]) out += Kit.who(S, al.filter(j => j !== me), { k: 'dvote' }, { on: S.dv[me] }) + `<div class="mid"><button class="btn s ${S.dv[me] === -1 ? '' : 'k'}" data-act='{"k":"dvote","t":-1}'>ما أبي أطلّع أحد</button></div>`;
          out += mine() + Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"go"}'>اقفل التصويت</button>`);
        }
      } else if (S.ph === 'verdict' || S.ph === 'over') {
        if (S.out != null) {
          const r = S.out >= 0 ? known(S, S.out) : null;
          out += `<div class="qcard"><div class="q">${S.out >= 0 ? `طلّعتوا <b>${esc(S.sides[S.out].n)}</b>${r != null ? (r === 1 ? ' … وكان مافيا 😈 أحسنتوا!' : ` … وكان ${R[r].n} ${R[r].e} 😢`) : ''}` : 'محد طلع هالمرة'}</div>
            ${S.tally ? `<p class="mut" style="margin:6px 0 0">${Object.entries(S.dv).map(([v, t]) => esc(S.sides[v].n) + ' ← ' + (t === -1 ? 'محد' : esc(S.sides[t].n))).join(' · ')}</p>` : ''}</div>`;
        } else if (S.news) {
          const N = S.news;
          out += `<div class="qcard"><div class="q">${N.t >= 0 ? `💀 الليلة طلع <b>${esc(S.sides[N.t].n)}</b>` : 'محد طلع الليلة'}</div></div>`;
        }
        if (S.ph === 'verdict') out += mine() + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"go"}'>الليل 🌙 ←</button>`);
        else {
          out += `<div class="qcard" style="margin-top:14px;background:${S.win === 'm' ? '#ff5a4e' : '#25c2a6'}"><div class="q" style="font-size:34px">${S.win === 'm' ? '😈 فازت المافيا!' : '🎉 فاز المواطنين!'}</div>
            <div class="mid">${S.sides.map((s, i) => `<span class="pill" style="background:#fbf1dc;color:#17131f">${esc(s.n)}: ${R[S.role[i]].e} ${R[S.role[i]].n}${S.alive[i] ? '' : ' 💀'}</span>`).join('')}</div></div>`;
          out += `<p class="center" style="font-weight:800;margin:14px 0 6px">عدد مرات الفوز</p>` + App.scores(S, {});
          out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"go"}'>جولة جديدة بأدوار جديدة</button>`);
        }
      }
      return out;
    }
  });
})();
