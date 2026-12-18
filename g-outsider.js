/* برا السالفة — الكل يعرف الكلمة إلا واحد */
(() => {
  let bank = null;
  const ok = x => x && x.length;
  async function aiCat(topic) {
    const r = await App.ai(`للعبة "برا السالفة": اكتب فئة${topic ? ' عن: ' + topic : ' ممتعة وغير متوقعة'} فيها ٣٠ كلمة معروفة لأغلب الناس في الخليج، كلمات قصيرة (كلمة أو كلمتين) ومتقاربة بحيث يصعب كشفها.
رد بـ JSON فقط: {"c":"اسم الفئة","w":["كلمة","كلمة"]}`);
    if (!r?.c || !Array.isArray(r.w)) throw { code: 'invalid_json' };
    return { c: String(r.c).slice(0, 30), w: r.w.map(x => String(x).slice(0, 30)).filter(Boolean).slice(0, 40) };
  }
  function newRound(S) {
    const cats = App.bank.out.cats;
    const cat = S.catSel && S.catSel !== '*' && cats[S.catSel] ? S.catSel : pick(Object.keys(cats));
    const words = cats[cat];
    const word = Fresh.take('out:' + cat, words, 1, x => x)[0];
    S.cat = cat; S.word = word;
    S.opts = shuffle([word, ...shuffle(words.filter(w => w !== word)).slice(0, 7)]);
    S.out = rnd(S.sides.length);
    S.ph = 'reveal'; S.rv = 0; S.shown = false; S.ready = []; S.votes = {}; S.acc = -1; S.guess = -1; S.res = null;
    const ord = shuffle(S.sides.map((_, i) => i));
    S.order = ord.map((p, i) => [p, ord[(i + 1) % ord.length]]);
  }
  function score(S) {
    const caught = S.acc === S.out;
    const got = S.guess >= 0 && S.opts[S.guess] === S.word;
    const pts = S.sides.map(() => 0);
    if (S.local) { if (caught) S.sides.forEach((_, i) => { if (i !== S.out) pts[i] += 1; }); }
    else Object.entries(S.votes).forEach(([v, t]) => { if (+v !== S.out && t === S.out) pts[+v] += 1; });
    if (!caught) pts[S.out] += 2;
    if (got) pts[S.out] += 1;
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { caught, got, pts };
    S.ph = 'res';
  }

  App.register({
    id: 'outsider', title: 'برا السالفة', color: '#ff8a3d',
    desc: 'الكل يعرف السالفة إلا واحد. اكشفوه قبل يعرفها هو.',
    tags: ['٣ لاعبين وأكثر', 'تصويت'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><path d="M8 14h70a8 8 0 0 1 8 8v34a8 8 0 0 1-8 8H36l-16 14v-14H16a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill="#fbf1dc"/><rect x="70" y="50" width="40" height="36" rx="8" fill="#ff5a4e"/><path d="M80 86l-6 14 16-14" fill="#ff5a4e"/></g><g fill="#0d0a12"><circle cx="30" cy="39" r="5"/><circle cx="47" cy="39" r="5"/><circle cx="64" cy="39" r="5"/></g><text x="90" y="78" font-family="Lalezar" font-size="28" text-anchor="middle" fill="#fff">؟</text></svg>`,
    how: 'كل لاعب يشوف كلمة سرية من نفس الفئة، إلا واحد يطلع له «أنت برا السالفة» ويعرف الفئة بس. تسألون بعض أسئلة عن الكلمة بدون ما تفضحونها، واللي برا السالفة يحاول يمشّي حاله. بعدين تصوتون مين برا السالفة. لو كشفتوه، عنده فرصة يخمن الكلمة ويسرق نقطة.',
    sides: { kind: 'players', min: 3, max: 8, def: 3, minOnline: 3 },
    unit: 'كلمة',
    settings: [
      { id: 'cat', label: 'الفئة', type: 'seg', opts: () => [], def: '*' }
    ],
    async preload() {
      bank = bank || await loadData('outsider');
      this.settings[0].opts = [['*', 'عشوائي'], ...Object.keys(bank).map(c => [c, c])];
    },
    bankLeft() { return bank ? Object.entries(bank).reduce((n, [c, w]) => n + Fresh.left('out:' + c, w, x => x), 0) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      const cats = { ...bank };
      let catSel = st.cat;
      if (st.src === 'ai') {
        try { const c = await aiCat(st.topic); cats[c.c] = c.w; catSel = c.c; toast('فئة جديدة: ' + c.c + ' ✦'); } catch (e) { App.aiErr(e); }
      }
      App.bank.out = { cats };
      const S = { sides, catSel, local: !online, round: 1 };
      newRound(S);
      return S;
    },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      switch (a.k) {
        case 'show': if (S.local && host) S.shown = true; break;
        case 'hide': if (S.local && host) { S.shown = false; S.rv++; if (S.rv >= S.sides.length) S.ph = 'ask'; } break;
        case 'ready': if (!S.local && me != null && !S.ready.includes(me)) { S.ready.push(me); if (S.ready.length >= S.sides.length) S.ph = 'ask'; } break;
        case 'toVote': if (host && S.ph === 'ask') S.ph = 'vote'; break;
        case 'toAsk': if (host && S.ph === 'reveal') S.ph = 'ask'; break;
        case 'vote': {
          if (S.ph !== 'vote') return;
          if (S.local) { if (host) { S.acc = a.t; S.ph = 'guess'; } return; }
          if (me == null || a.t === me || !S.sides[a.t]) return;
          S.votes[me] = a.t;
          if (Object.keys(S.votes).length >= S.sides.length) this.tally(S);
          break;
        }
        case 'tally': if (host && S.ph === 'vote') this.tally(S); break;
        case 'guess': if (S.ph === 'guess' && (S.local ? host : me === S.out)) { S.guess = a.i; score(S); } break;
        case 'skipG': if (host && S.ph === 'guess') score(S); break;
        case 'next': if (host && S.ph === 'res') { S.round++; newRound(S); } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    tally(S) {
      const c = {}; Object.values(S.votes).forEach(t => c[t] = (c[t] || 0) + 1);
      const max = Math.max(0, ...Object.values(c));
      const top = Object.keys(c).filter(k => c[k] === max).map(Number);
      S.acc = top.length === 1 ? top[0] : -1; // تعادل = ما انكشف
      S.tallyC = c;
      S.ph = 'guess';
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      const me = App.mySide();
      const card = i => i === S.out
        ? `<div class="qcard" style="background:#ff5a4e;color:#fff"><div class="q" style="font-size:34px">أنت برا السالفة!</div><div class="meta" style="color:#fff">الفئة: ${esc(S.cat)} · حاول تعرف الكلمة من أسئلتهم</div></div>`
        : `<div class="qcard"><div class="meta">الفئة: ${esc(S.cat)}</div><div class="q" style="font-size:40px;font-family:var(--t);font-weight:400">${esc(S.word)}</div><div class="meta">لا تفضحها! واحد منكم ما يعرفها</div></div>`;
      out += `<p class="center mut" style="margin:0 0 10px">الجولة ${toAr(S.round)} · الفئة: <b style="color:var(--cream)">${esc(S.cat)}</b></p>`;
      if (S.ph === 'reveal') {
        if (S.local) {
          const n = S.sides[S.rv].n;
          out += S.shown ? `${card(S.rv)}<div class="center" style="margin-top:14px"><button class="btn" data-act='{"k":"hide"}'>شفتها، خبّها ومرر الجوال</button></div>`
            : `<div class="qcard"><div class="meta">مرروا الجوال لـ</div><div class="q" style="font-size:38px;font-family:var(--t);font-weight:400">${esc(n)}</div><p>محد يطل على الشاشة!</p><button class="btn g" data-act='{"k":"show"}'>أنا ${esc(n)}، ورني</button></div>`;
        } else {
          out += me != null ? card(me) : '<p class="center">أنت تتفرج هالجولة</p>';
          out += `<div class="center" style="margin-top:14px">${me != null && !S.ready.includes(me) ? `<button class="btn g" data-act='{"k":"ready"}'>جاهز</button>` : `<p class="mut">جاهز: ${toAr(S.ready.length)} من ${toAr(S.sides.length)}</p>`}
            ${ctx.host ? `<button class="btn s k" data-act='{"k":"toAsk"}'>ابدأ الأسئلة</button>` : ''}</div>`;
        }
      } else if (S.ph === 'ask') {
        if (!S.local && me != null) out += `<details class="panel" style="margin-bottom:12px"><summary style="cursor:pointer;font-weight:800">ورني بطاقتي</summary><div style="margin-top:10px">${card(me)}</div></details>`;
        out += `<div class="panel col"><h3 style="font-size:26px">دور الأسئلة</h3><p class="mut" style="margin:0">كل واحد يسأل اللي بعده سؤال عن الكلمة. لا تكون واضح مرة عشان اللي برا السالفة ما يعرفها، ولا غامض مرة عشان ما تنشك فيك.</p>
          <div class="feed" style="max-height:none">${S.order.map(([a, b]) => `<div><b style="color:${S.sides[a].c}">${esc(S.sides[a].n)}</b> يسأل <b style="color:${S.sides[b].c}">${esc(S.sides[b].n)}</b></div>`).join('')}</div>
          <p class="mut small" style="margin:0">أفكار أسئلة: وين تلقاها؟ تحبها؟ كم سعرها؟ تستخدمها كل يوم؟ لونها؟ لها ريحة؟</p></div>`;
        if (ctx.host) out += `<div class="center" style="margin-top:14px"><button class="btn r" data-act='{"k":"toVote"}'>وقت التصويت!</button></div>`;
      } else if (S.ph === 'vote') {
        if (S.local) {
          out += `<div class="qcard"><div class="q">صوتوا بصوت عالي: مين برا السالفة؟</div><div class="meta">اضغطوا على اللي أخذ أكثر أصوات</div></div>
            <div class="seg" style="justify-content:center;margin-top:14px">${S.sides.map((s, i) => `<button type="button" style="font-size:19px" data-act='{"k":"vote","t":${i}}'>${esc(s.n)}</button>`).join('')}</div>`;
        } else {
          const mv = S.votes[me];
          out += `<div class="qcard"><div class="q">مين برا السالفة؟</div><div class="meta">صوّت: ${toAr(Object.keys(S.votes).length)} من ${toAr(S.sides.length)}</div></div>`;
          if (me != null) out += `<div class="seg" style="justify-content:center;margin-top:14px">${S.sides.map((s, i) => i === me ? '' : `<button type="button" class="${mv === i ? 'on' : ''}" style="font-size:19px" data-act='{"k":"vote","t":${i}}'>${esc(s.n)}</button>`).join('')}</div>`;
          if (ctx.host) out += `<div class="center" style="margin-top:14px"><button class="btn s k" data-act='{"k":"tally"}'>اقفل التصويت</button></div>`;
        }
      } else if (S.ph === 'guess') {
        const caught = S.acc === S.out;
        out += `<div class="qcard" style="background:${caught ? '#25c2a6' : '#ff5a4e'};color:#fff"><div class="q">${S.acc < 0 ? 'تعادل بالأصوات! ما انكشف أحد' : 'اخترتوا ' + esc(S.sides[S.acc].n) + (caught ? ' … وصدقتوا! هو برا السالفة' : ' … غلط!')}</div>
          <div class="meta" style="color:#fff">اللي برا السالفة: ${esc(S.sides[S.out].n)}. الحين يخمن الكلمة عشان نقطة زيادة</div></div>`;
        const canG = S.local ? ctx.host : me === S.out;
        out += `<div class="seg" style="justify-content:center;margin-top:14px">${S.opts.map((w, i) => `<button type="button" style="font-size:19px" ${canG ? `data-act='{"k":"guess","i":${i}}'` : 'disabled'}>${esc(w)}</button>`).join('')}</div>`;
        if (!canG) out += `<p class="center mut">ننتظر ${esc(S.sides[S.out].n)} يخمن…</p>`;
        if (ctx.host && !S.local) out += `<div class="center" style="margin-top:10px"><button class="btn s k" data-act='{"k":"skipG"}'>تخطى</button></div>`;
      } else if (S.ph === 'res') {
        const r = S.res;
        out += `<div class="qcard"><div class="meta">الكلمة كانت</div><div class="q" style="font-family:var(--t);font-size:42px;font-weight:400">${esc(S.word)}</div>
          <p style="font-weight:800">${esc(S.sides[S.out].n)} كان برا السالفة · ${r.caught ? 'انكشف' : 'ما انكشف (+٢)'} · ${S.guess < 0 ? 'ما خمّن' : r.got ? 'خمّن الكلمة صح (+١)' : 'خمّن «' + esc(S.opts[S.guess]) + '» غلط'}</p>
          <div class="row" style="justify-content:center">${r.pts.map((p, i) => p ? `<span class="pill" style="background:${S.sides[i].c};color:#fff">${esc(S.sides[i].n)} +${toAr(p)}</span>` : '').join('')}</div></div>`;
        if (ctx.host) out += `<div class="center" style="margin-top:14px"><button class="btn" data-act='{"k":"next"}'>جولة جديدة ←</button></div>`;
      }
      return out;
    }
  });
})();
