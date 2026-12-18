/* حروف — لوحة خلايا سداسية، فريقين: الأحمر يوصل يمين⇄يسار، الأخضر يوصل فوق⇄تحت */
(() => {
  const LET = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('');
  const show = L => L === 'ا' ? 'أ' : L;
  const N = 5;
  const nb = (r, c) => (r % 2 === 0
    ? [[r - 1, c - 1], [r - 1, c], [r, c - 1], [r, c + 1], [r + 1, c - 1], [r + 1, c]]
    : [[r - 1, c], [r - 1, c + 1], [r, c - 1], [r, c + 1], [r + 1, c], [r + 1, c + 1]])
    .filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N);
  function winner(own) {
    for (const s of [0, 1]) {
      const start = [], seen = new Set();
      for (let k = 0; k < N; k++) { const [r, c] = s === 0 ? [k, 0] : [0, k]; if (own[r * N + c] === s) start.push([r, c]); }
      const st = [...start]; start.forEach(([r, c]) => seen.add(r * N + c));
      while (st.length) {
        const [r, c] = st.pop();
        if ((s === 0 && c === N - 1) || (s === 1 && r === N - 1)) return s;
        for (const [a, b] of nb(r, c)) { const i = a * N + b; if (!seen.has(i) && own[i] === s) { seen.add(i); st.push([a, b]); } }
      }
    }
    return -1;
  }
  let bank = null;
  const extra = {}; // أسئلة مولدة بالذكاء: حرف -> [[س،ج]]
  function nextQ(L) {
    if (extra[L]?.length) return extra[L].shift();
    const list = bank?.[L] || [];
    if (!list.length) return null;
    return Fresh.take('huroof:' + L, list, 1, x => x[0].slice(0, 50))[0];
  }
  function setQ(S, i) {
    const L = S.L[i], q = nextQ(L);
    S.cur = { i, q: q ? q[0] : 'ما عندنا سؤال لهالحرف، المقدم يسأل سؤال من عنده يبدأ بحرف ' + show(L), a: q ? q[1] : '', rev: false, out: [], bz: null, ans: '', end: 0 };
    S.ph = 'q';
  }
  async function aiFill(letters, topic, per = 2) {
    const prompt = `أنت معد أسئلة لعبة "حروف" العربية. لكل حرف من هذه الحروف: ${letters.map(show).join('، ')}
اكتب ${per} أسئلة قصيرة واضحة، جواب كل سؤال كلمة أو اسم يبدأ بنفس الحرف (الهمزة تعتبر ألف).
${topic ? 'خل الأسئلة قدر الإمكان عن موضوع: ' + topic + '، ولو صعب ارجع لثقافة عامة.' : 'نوّع بين ثقافة عامة، جغرافيا، رياضة، أكل، حيوانات، علوم، تاريخ، أفلام ومسلسلات خليجية.'}
الأجوبة لازم تكون صحيحة ومعروفة. الصياغة باللهجة الفصحى البسيطة. لا تكرر.
رد بـ JSON فقط بهذا الشكل: {"ب":[["عاصمة لبنان؟","بيروت"]],"ت":[["...","..."]]}`;
    const r = await App.ai(prompt);
    let n = 0;
    for (const [k, v] of Object.entries(r || {})) {
      const L = k === 'أ' || k === 'إ' || k === 'آ' ? 'ا' : k;
      if (!Array.isArray(v)) continue;
      const ok = v.filter(x => Array.isArray(x) && x[0] && x[1]).map(x => [String(x[0]).slice(0, 300), String(x[1]).slice(0, 80)]);
      extra[L] = [...(extra[L] || []), ...ok]; n += ok.length;
    }
    return n;
  }
  function newBoard(S) {
    S.L = shuffle(LET).slice(0, N * N);
    S.own = Array(N * N).fill(-1);
    S.ph = 'pick'; S.cur = null; S.win = -1;
  }

  App.register({
    id: 'huroof', title: 'حروف', color: '#25c2a6',
    desc: 'اختاروا حرف وجاوبوا سؤاله قبل خصمكم. أول فريق يوصل طرفين اللوحة يفوز.',
    tags: ['فريقين', 'زر سرعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><polygon points="35,8 58,21 58,47 35,60 12,47 12,21" fill="#fbf1dc"/><polygon points="81,8 104,21 104,47 81,60 58,47 58,21" fill="#ff5a4e"/><polygon points="58,47 81,60 81,86 58,99 35,86 35,60" fill="#ffc93c"/></g><text x="35" y="44" font-family="Lalezar" font-size="26" text-anchor="middle">ح</text><text x="81" y="44" font-family="Lalezar" font-size="26" text-anchor="middle" fill="#fff">ر</text><text x="58" y="83" font-family="Lalezar" font-size="26" text-anchor="middle">ف</text></svg>`,
    how: 'لوحة فيها ٢٥ حرف. الفريق اللي عليه الدور يختار حرف، ويطلع سؤال جوابه يبدأ بهالحرف. أول واحد يضغط الزر ويجاوب صح ياخذ الخلية لفريقه. <b>الأحمر</b> يحاول يوصل من اليمين لليسار، و<b>الأخضر</b> من فوق لتحت. لو فيه مقدم، يشوف الجواب ويحكم.',
    sides: { kind: 'teams', fixed: 2 },
    unit: 'سؤال',
    settings: [
      { id: 'pres', online: true, label: 'المضيف', type: 'seg', opts: [[true, 'مقدم يشوف الأجوبة'], [false, 'يلعب معهم']], def: true },
      { id: 'best', label: 'الفوز', type: 'seg', opts: [[1, 'لوحة وحدة'], [2, 'الأفضل من ٣'], [3, 'الأفضل من ٥']], def: 2 }
    ],
    async preload() { bank = bank || await loadData('huroof'); },
    bankLeft() { return bank ? LET.reduce((n, L) => n + Fresh.left('huroof:' + L, bank[L] || [], x => x[0].slice(0, 50)), 0) : null; },
    async start(st, sides) {
      await this.preload();
      const S = { pres: st.pres, best: st.best, wins: [0, 0], turn: rnd(2), log: [] };
      newBoard(S);
      if (st.src === 'ai') {
        try { await aiFill(S.L, st.topic, 2); toast('تم تجهيز أسئلة جديدة ✦'); } catch (e) { App.aiErr(e); }
      }
      return S;
    },
    pub(S) {
      if (!S.cur || S.cur.rev) return S;
      return { ...S, cur: { ...S.cur, a: '' } };
    },
    tick(S, now) {
      if (S.ph === 'ans' && S.cur.end && now > S.cur.end) { // انتهى وقت الإجابة = غلط
        this.wrong(S); return true;
      }
      return false;
    },
    wrong(S) {
      const side = App.sideOf(S, S.cur.bz);
      if (side != null && !S.cur.out.includes(side)) S.cur.out.push(side);
      S.cur.bz = null; S.cur.ans = ''; S.cur.end = 0;
      S.ph = S.cur.out.length >= 2 ? 'none' : 'q';
    },
    award(S, side) {
      const i = S.cur.i;
      S.own[i] = side; S.cur.rev = true; S.turn = side;
      S.log.unshift((S.sides[side].n) + ' أخذ حرف ' + show(S.L[i])); S.log = S.log.slice(0, 4);
      const w = winner(S.own);
      if (w >= 0) { S.wins[w]++; S.win = w; S.ph = S.wins[w] >= S.best ? 'over' : 'won'; }
      else S.ph = 'done';
    },
    act(S, pid, a, ctx) {
      const host = pid === 'H', side = App.sideOf(S, pid);
      switch (a.k) {
        case 'cell': {
          if (!['pick', 'done'].includes(S.ph) || S.own[a.i] !== -1) return;
          if (!host && side !== S.turn) return;
          setQ(S, a.i); break;
        }
        case 'buzz': {
          if (S.ph !== 'q' || side == null || S.cur.out.includes(side)) return;
          if (host && S.pres) return;
          S.cur.bz = pid; S.ph = 'ans'; S.cur.end = Date.now() + 15000; S.cur.ans = ''; break;
        }
        case 'say': { // إجابة مكتوبة من اللي ضغط
          if (S.ph !== 'ans' || S.cur.bz !== pid) return;
          S.cur.ans = String(a.t || '').slice(0, 60);
          if (S.cur.a && isMatch(S.cur.ans, S.cur.a)) this.award(S, side);
          else if (!S.pres) this.wrong(S);
          else S.cur.end = 0; // ينتظر حكم المقدم
          break;
        }
        case 'ok': if (host && S.cur && ['q', 'ans', 'none'].includes(S.ph)) this.award(S, a.s ?? side); break;
        case 'no': if (host && S.ph === 'ans') this.wrong(S); break;
        case 'rev': if (host && S.cur) { S.cur.rev = true; if (S.ph !== 'done') S.ph = 'none'; } break;
        case 'skip': if (host && S.cur) setQ(S, S.cur.i); break;
        case 'back': if (host) { S.ph = 'pick'; S.cur = null; } break;
        case 'next': if (host && (S.ph === 'done' || S.ph === 'none')) { S.ph = 'pick'; S.cur = null; } break;
        case 'board': if (host && (S.ph === 'won' || S.ph === 'over')) { if (S.ph === 'over') S.wins = [0, 0]; newBoard(S); } break;
        case 'turn': if (host) S.turn = 1 - S.turn; break;
      }
    },
    view(S, ctx) {
      const R = 34, w = Math.sqrt(3) * R, pad = 22;
      const W = w * N + w / 2 + pad * 2, H = R * 1.5 * (N - 1) + R * 2 + pad * 2;
      const cells = [];
      const myTurn = ctx.host || App.mySide() === S.turn;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const i = r * N + c, cx = pad + w / 2 + c * w + (r % 2 ? w / 2 : 0), cy = pad + R + r * R * 1.5;
        const pts = [0, 1, 2, 3, 4, 5].map(k => { const an = Math.PI / 180 * (60 * k - 30); return (cx + R * Math.cos(an)).toFixed(1) + ',' + (cy + R * Math.sin(an)).toFixed(1); }).join(' ');
        const o = S.own[i], sel = S.cur && S.cur.i === i && !['done', 'won', 'over'].includes(S.ph);
        const fill = o >= 0 ? S.sides[o].c : sel ? '#ffc93c' : '#fbf1dc';
        const can = o === -1 && ['pick', 'done'].includes(S.ph) && myTurn;
        cells.push(`<g ${can ? `data-act='{"k":"cell","i":${i}}' style="cursor:pointer"` : ''}><polygon points="${pts}" fill="${fill}" stroke="#0d0a12" stroke-width="4"/>
          <text x="${cx}" y="${cy + 11}" text-anchor="middle" font-family="Lalezar" font-size="30" fill="${o >= 0 ? '#fff' : '#17131f'}">${show(S.L[i])}</text></g>`);
      }
      const red = S.sides[0].c, grn = S.sides[1].c;
      const board = `<svg viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" style="width:100%;max-width:560px;display:block;margin:0 auto" role="img" aria-label="لوحة الحروف">
        <rect x="0" y="0" width="${W}" height="${H}" rx="22" fill="${grn}" stroke="#0d0a12" stroke-width="4"/>
        <polygon points="0,${pad + 6} ${pad + 8},${pad + 18} ${pad + 8},${H - pad - 18} 0,${H - pad - 6}" fill="${red}"/>
        <polygon points="${W},${pad + 6} ${W - pad - 8},${pad + 18} ${W - pad - 8},${H - pad - 18} ${W},${H - pad - 6}" fill="${red}"/>
        <rect x="${pad - 6}" y="${pad - 6}" width="${W - 2 * pad + 12}" height="${H - 2 * pad + 12}" rx="14" fill="#17131f"/>
        ${cells.join('')}</svg>`;
      const turnName = S.sides[S.turn].n;
      let panel = '';
      const cur = S.cur;
      const showA = cur && (cur.rev || (ctx.host && S.pres && !ctx.local));
      if (S.ph === 'pick') {
        panel = `<div class="qcard"><div class="q">${myTurn ? 'اختاروا حرف من اللوحة' : 'ننتظر ' + esc(turnName) + ' يختار حرف'}</div><div class="meta" style="margin-top:8px">الدور على: ${esc(turnName)}</div></div>`;
      } else if (cur && ['q', 'ans', 'none', 'done'].includes(S.ph)) {
        const L = show(S.L[cur.i]);
        panel = `<div class="qcard"><div class="meta">حرف «${L}»</div><div class="q">${esc(cur.q)}</div>
          ${showA && cur.a ? `<div class="a">${esc(mainAns(cur.a))}</div>` : ''}
          ${S.ph === 'ans' ? `<p style="margin:10px 0 0;font-weight:800">⚡ ${esc(App.nameOf(S, cur.bz))} (${esc(S.sides[App.sideOf(S, cur.bz)]?.n || '')}) ضغط أول!${cur.ans ? ' جوابه: «' + esc(cur.ans) + '»' : ''}</p>${cur.end ? App.timer(cur.end, 15000) : ''}` : ''}
          ${cur.out.length ? `<p class="small" style="margin:8px 0 0;color:#a3263a">طلع: ${cur.out.map(s => esc(S.sides[s].n)).join('، ')}</p>` : ''}
          ${S.ph === 'none' && !cur.rev ? '<p style="font-weight:800">ما أحد جاوب صح</p>' : ''}</div>`;
      } else if (S.ph === 'won' || S.ph === 'over') {
        panel = `<div class="qcard" style="background:${S.sides[S.win].c}"><div class="q" style="font-size:34px">🏆 ${esc(S.sides[S.win].n)} ${S.ph === 'over' ? 'فاز باللعبة!' : 'كسب اللوحة!'}</div></div>`;
      }
      // أزرار
      let ctl = '';
      const me = App.mySide();
      if (ctx.online && !(ctx.host && S.pres) && S.ph === 'q' && me != null && !cur.out.includes(me)) {
        ctl += `<button class="buzz" data-act='{"k":"buzz"}'>اضغط!</button>`;
      }
      if (ctx.online && S.ph === 'ans' && cur.bz === ctx.pid && !cur.ans) {
        ctl += `<form class="row" data-ui="say"><input id="hsay" class="grow" placeholder="اكتب جوابك بسرعة" autocomplete="off" maxlength="60"><button class="btn g">أرسل</button></form><p class="mut small">أو قوله بصوتك والمقدم يحكم.</p>`;
      }
      if (ctx.host) {
        const b = [];
        if (['q', 'ans', 'none'].includes(S.ph)) {
          S.sides.forEach((s, i) => b.push(`<button class="btn s" style="background:${s.c};color:#fff" data-act='{"k":"ok","s":${i}}'>✓ صح لـ ${esc(s.n)}</button>`));
          if (S.ph === 'ans') b.push(`<button class="btn s r" data-act='{"k":"no"}'>✗ غلط</button>`);
          if (!cur.rev && (ctx.local || !S.pres)) b.push(`<button class="btn s w" data-act='{"k":"rev"}'>اكشف الجواب</button>`);
          b.push(`<button class="btn s k" data-act='{"k":"skip"}'>سؤال ثاني</button>`);
          if (App.sample) b.push(`<button class="btn s p" data-ui="aiq">✦ سؤال جديد بالذكاء</button>`);
          b.push(`<button class="btn s k" data-act='{"k":"back"}'>غير الحرف</button>`);
        }
        if (S.ph === 'none' || S.ph === 'done') b.push(`<button class="btn g" data-act='{"k":"next"}'>كمّل ←</button>`);
        if (S.ph === 'pick') b.push(`<button class="btn s k" data-act='{"k":"turn"}'>بدّل الدور</button>`);
        if (S.ph === 'won' || S.ph === 'over') b.push(`<button class="btn" data-act='{"k":"board"}'>${S.ph === 'over' ? 'لعبة جديدة' : 'اللوحة التالية'}</button>`);
        ctl += `<div class="row" style="justify-content:center;margin-top:12px">${b.join('')}</div>`;
      }
      const sc = `<div class="scores">${S.sides.map((s, i) => `<div class="sc ${S.turn === i && S.ph === 'pick' ? 'on' : ''}" style="background:${s.c};color:#fff"><span>${esc(s.n)} <small>${i === 0 ? '⇆' : '⇅'}</small></span><b>${toAr(S.wins[i])}</b></div>`).join('')}</div>`;
      return `${sc}<div class="grid2" style="align-items:start"><div>${board}<p class="mut small center">الأحمر يوصل يمين ⇆ يسار · الأخضر يوصل فوق ⇅ تحت · الفوز بـ ${toAr(S.best)} ${S.best > 1 ? 'لوحات' : 'لوحة'}</p></div>
        <div class="col">${panel}${ctl}${S.log.length ? `<div class="feed">${S.log.map(l => `<div>${esc(l)}</div>`).join('')}</div>` : ''}</div></div>`;
    },
    ui: {
      say(f) { const t = (App.drafts.hsay || '').trim(); if (!t) return; App.drafts.hsay = ''; App.act({ k: 'say', t }); },
      async aiq(el) {
        const S = App.S, L = S.L[S.cur.i];
        el.disabled = true; el.innerHTML = '<span class="spin"></span>';
        try { await aiFill([L], '', 3); App.act({ k: 'skip' }); } catch (e) { App.aiErr(e); el.disabled = false; el.textContent = '✦ سؤال جديد بالذكاء'; }
      }
    }
  });
})();
