/* بلوف — اكتب جواب كذب يقنعهم، واكتشف الجواب الصحيح بين كذباتهم */
(() => {
  let bank = null;
  async function aiFacts(n, topic) {
    const r = await App.ai(`للعبة "بلوف" (مثل Fibbage): اكتب ${n} معلومات حقيقية غريبة ومدهشة${topic ? ' عن: ' + topic : ' متنوعة (تاريخ، حيوانات، علوم، دول، اختراعات، أكل، رياضة)'}.
كل معلومة جملة فيها فراغ ____ مكان كلمة أو كلمتين، والجواب الصحيح هو اللي ينحط بالفراغ. لازم تكون المعلومة صحيحة ١٠٠٪ وغريبة لدرجة إن الناس تقدر تألف أجوبة كذب مقنعة.
رد بـ JSON فقط: [["في اليابان فيه جزيرة كاملة سكانها من ____","الأرانب"]]`);
    return (Array.isArray(r) ? r : []).filter(x => Array.isArray(x) && String(x[0]).includes('_') && x[1]).map(x => [String(x[0]).slice(0, 300), String(x[1]).slice(0, 40)]);
  }
  function load(S) {
    const it = App.bank.bluff.qs[S.round - 1];
    S.q = it[0]; S.a = it[1];
    S.ph = 'write'; S.fakes = {}; S.opts = []; S.picks = {}; S.rv = 0; S.err = {};
    S.end = S.local ? 0 : Date.now() + S.tw * 1000;
  }
  function toPick(S) {
    const opts = [{ t: mainAns(S.a), tr: 1, by: [] }];
    for (const [sd, t] of Object.entries(S.fakes)) {
      const o = opts.find(x => norm(x.t) === norm(t));
      if (o && !o.tr) o.by.push(+sd); else if (!o) opts.push({ t, by: [+sd] });
    }
    // كذبات احتياط لو اللاعبين قليلين
    S.opts = shuffle(opts); S.ph = 'pick'; S.rv = 0;
    S.end = S.local ? 0 : Date.now() + 40000;
  }
  function score(S) {
    const pts = S.sides.map(() => 0);
    for (const [sd, oi] of Object.entries(S.picks)) {
      const o = S.opts[oi]; if (!o) continue;
      if (o.tr) pts[+sd] += 2; else o.by.forEach(b => { if (b !== +sd) pts[b] += 1; });
    }
    pts.forEach((p, i) => S.sides[i].s += p);
    S.pts = pts; S.ph = 'res'; S.end = 0;
  }
  const fill = (q, x) => esc(q).replace(/_{2,}/, `<u style="text-decoration-thickness:3px">${x ? esc(x) : '&nbsp;؟؟؟&nbsp;'}</u>`);

  App.register({
    id: 'bluff', title: 'بلوف', color: '#211b2b', cls: 'dark',
    desc: 'معلومة غريبة ناقصة كلمة. اكتب كذبة تقنعهم، وحاول تكتشف الجواب الصح.',
    tags: ['٣ لاعبين وأكثر', 'خداع'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><path d="M14 40q46-40 92 0q-46 34-92 0z" fill="#fbf1dc"/><circle cx="60" cy="38" r="13" fill="#7b5cff"/></g><circle cx="60" cy="38" r="5" fill="#0d0a12"/><path d="M30 76c10 14 50 14 60 0" stroke="#ffc93c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M96 14l8-8M100 26l10-2" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/></svg>`,
    how: 'تطلع معلومة حقيقية غريبة ناقصها كلمة. كل لاعب يكتب جواب كذب يحسه مقنع. بعدين تنعرض كل الأجوبة مع الجواب الصحيح، وكل واحد يختار اللي يحسه الصح. تاخذ <b>٢</b> لو اخترت الصح، و<b>١</b> عن كل واحد انخدع بكذبتك.',
    sides: { kind: 'players', min: 3, max: 8, def: 3, minOnline: 2 },
    unit: 'معلومة',
    settings: [
      { id: 'rounds', label: 'عدد الجولات', type: 'seg', opts: [[5, '٥'], [8, '٨'], [12, '١٢']], def: 5 },
      { id: 'tw', label: 'وقت كتابة الكذبة', type: 'seg', opts: [[45, '٤٥ ث'], [75, '٧٥ ث'], [120, 'دقيقتين']], def: 75 }
    ],
    async preload() { bank = bank || await loadData('bluff'); },
    bankLeft() { return bank ? Fresh.left('bluff', bank, x => x[0].slice(0, 50)) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      let qs = [];
      if (st.src === 'ai') { try { qs = await aiFacts(st.rounds, st.topic); toast('تم تجهيز معلومات جديدة ✦'); } catch (e) { App.aiErr(e); } }
      if (qs.length < st.rounds) qs = [...qs, ...Fresh.take('bluff', bank, st.rounds - qs.length, x => x[0].slice(0, 50))];
      App.bank.bluff = { qs };
      const S = { sides, local: !online, round: 1, rounds: qs.length, tw: st.tw };
      load(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'res') return S;
      const c = { ...S, a: '', fakes: Object.fromEntries(Object.keys(S.fakes).map(k => [k, 1])), picks: Object.fromEntries(Object.keys(S.picks).map(k => [k, 1])) };
      c.opts = S.opts.map(o => ({ t: o.t }));
      return c;
    },
    tick(S, now) {
      if (!S.end || now < S.end) return false;
      if (S.ph === 'write') toPick(S); else if (S.ph === 'pick') score(S);
      return true;
    },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? S.rv : App.sideOf(S, pid);
      if (S.local && !host) return;
      switch (a.k) {
        case 'fake': {
          if (S.ph !== 'write' || me == null) return;
          const t = String(a.t || '').trim().slice(0, 40); if (!t) return;
          if (isMatch(t, S.a)) { S.err[me] = 1; return; }
          S.fakes[me] = t; delete S.err[me];
          if (S.local) S.rv++;
          if (Object.keys(S.fakes).length >= S.sides.length || (S.local && S.rv >= S.sides.length)) toPick(S);
          break;
        }
        case 'pick': {
          if (S.ph !== 'pick' || me == null) return;
          const o = S.opts[a.i]; if (!o || o.by.includes(me)) return;
          S.picks[me] = a.i;
          if (S.local) S.rv++;
          if (Object.keys(S.picks).length >= S.sides.length) score(S);
          break;
        }
        case 'force': if (host) { if (S.ph === 'write') toPick(S); else if (S.ph === 'pick') score(S); } break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; load(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') {
        const best = Math.max(...S.sides.map(s => s.s)), w = S.sides.filter(s => s.s === best);
        return out + `<div class="qcard"><div class="q" style="font-size:34px">🏆 ${w.map(s => esc(s.n)).join(' و ')} ${w.length > 1 ? 'تعادل!' : 'أكبر بلوفّر!'}</div></div>`;
      }
      const me = S.local ? S.rv : App.mySide();
      out += `<div class="qcard"><div class="meta">المعلومة ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">${fill(S.q, S.ph === 'res' ? mainAns(S.a) : '')}</div>${S.end ? App.timer(S.end, (S.ph === 'write' ? S.tw : 40) * 1000) : ''}</div>`;
      if (S.ph === 'write') {
        const done = Object.keys(S.fakes).length;
        if (S.local) {
          const n = S.sides[S.rv]?.n;
          out += `<div class="panel col" style="margin-top:14px"><b style="font-size:20px">دور ${esc(n)}: اكتب كذبتك بدون ما أحد يشوف</b>
            <form class="row" data-ui="fake"><input id="blf" class="grow" type="text" autocomplete="off" maxlength="40" placeholder="جواب كذب مقنع"><button class="btn g">تم</button></form>
            ${S.err[S.rv] ? '<p style="color:var(--red);margin:0">جوابك هو الصحيح! اكتب كذبة ثانية 😄</p>' : ''}</div>`;
        } else if (me != null && !(me in S.fakes)) {
          out += `<form class="row" style="margin-top:14px" data-ui="fake"><input id="blf" class="grow" autocomplete="off" maxlength="40" placeholder="اكتب جواب كذب يقنعهم"><button class="btn g">أرسل</button></form>
            ${S.err[me] ? '<p style="color:var(--red)">جوابك هو الصحيح! اكتب كذبة ثانية 😄</p>' : ''}`;
        } else out += `<p class="center mut" style="margin-top:14px">ننتظر الباقين يكتبون كذباتهم…</p>`;
        out += `<p class="center mut">كتب ${toAr(done)} من ${toAr(S.sides.length)}</p>`;
      } else if (S.ph === 'pick') {
        const can = me != null && !(me in S.picks);
        if (S.local) out += `<p class="center" style="font-weight:800;font-size:20px;margin:14px 0 6px">دور ${esc(S.sides[S.rv]?.n || '')}: وش الجواب الصح؟</p>`;
        else out += `<p class="center" style="font-weight:800;font-size:20px;margin:14px 0 6px">${can ? 'وش الجواب الصح؟' : 'ننتظر الباقين يختارون…'}</p>`;
        out += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px">${S.opts.map((o, i) => {
          const mine = o.by ? o.by.includes(me) : (App.myFake && norm(o.t) === norm(App.myFake));
          return `<button class="btn ${mine ? 'k' : 'w'}" style="min-height:60px;font-size:19px" ${can && !mine ? `data-act='{"k":"pick","i":${i}}'` : 'disabled'}>${esc(o.t)}${mine ? ' (كذبتك)' : ''}</button>`;
        }).join('')}</div>`;
      } else if (S.ph === 'res') {
        out += `<div class="col" style="margin-top:14px">${S.opts.map((o, i) => {
          const who = Object.entries(S.picks).filter(([, v]) => v === i).map(([k]) => S.sides[+k]?.n).filter(Boolean);
          return `<div class="panel" style="border-color:${o.tr ? 'var(--teal)' : '#342c44'};${o.tr ? 'background:#173d36' : ''}"><div class="row"><b class="grow" style="font-size:20px">${esc(o.t)} ${o.tr ? '✓ الصحيح' : ''}</b>
            ${o.tr ? '' : `<span class="mut small">كذبة ${o.by.map(b => esc(S.sides[b]?.n)).join(' و ')}</span>`}</div>
            ${who.length ? `<div class="small" style="margin-top:4px">اختاره: ${who.map(esc).join('، ')}</div>` : ''}</div>`;
        }).join('')}</div>
          <div class="row" style="justify-content:center;margin-top:10px">${S.pts.map((p, i) => p ? `<span class="pill" style="background:${S.sides[i].c};color:#fff">${esc(S.sides[i].n)} +${toAr(p)}</span>` : '').join('')}</div>`;
      }
      if (ctx.host) out += `<div class="row" style="justify-content:center;margin-top:14px">${S.ph === 'res' ? `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'المعلومة التالية ←'}</button>` : !S.local ? `<button class="btn s k" data-act='{"k":"force"}'>كمّل بدون المتأخرين</button>` : ''}</div>`;
      return out;
    },
    ui: { fake() { const t = (App.drafts.blf || '').trim(); if (!t) return; App.drafts.blf = ''; App.myFake = t; App.act({ k: 'fake', t }); } }
  });
})();
