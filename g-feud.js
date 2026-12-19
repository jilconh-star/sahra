/* جوابك جوابهم — خمّن أكثر الأجوبة شيوعاً */
(() => {
  let bank = null;
  const P = () => App.bank.feud || (App.bank.feud = { qs: [], i: 0, full: [] });
  async function aiQs(n, topic) {
    const r = await App.ai(`أنت معد لعبة "جوابك جوابهم" (مثل فاميلي فيود) لجمهور سعودي وخليجي.
اكتب ${n} أسئلة استبيان${topic ? ' عن موضوع: ' + topic : ' متنوعة (حياة يومية، أكل، سفر، عادات، مدرسة، أعراس، رمضان، سيارات)'}.
لكل سؤال من ٦ إلى ٨ أجوبة هي الأكثر شيوعاً لو سألت ١٠٠ شخص، مرتبة من الأكثر للأقل، ومجموع النقاط تقريباً ١٠٠.
اكتب لكل جواب مرادفات أو صيغ ثانية مفصولة بـ | (مثل "جوال|جوالي|موبايل|تلفون").
الأسئلة تبدأ بصيغة مثل: "شي…"، "أكثر شي…"، "اذكر…".
رد بـ JSON فقط: [["شي تاخذه معك للبر؟",[["حطب|خشب",30],["فحم",20],["خيمة|بيت شعر",15],["ماء|موية",12],["أكل|ذبيحة",10],["قهوة|دلة",8]]]]`);
    return (Array.isArray(r) ? r : []).filter(x => Array.isArray(x) && x[0] && Array.isArray(x[1]) && x[1].length >= 3)
      .map(x => [String(x[0]).slice(0, 200), x[1].slice(0, 8).map(a => [String(a[0]).slice(0, 120), Math.max(1, Math.round(+a[1] || 5))])]);
  }
  function loadRound(S) {
    const p = P();
    const item = p.qs[p.i++];
    p.full = item[1];
    S.q = item[0];
    S.ans = item[1].map(a => ({ t: '', p: a[1], r: -1 }));
    S.ph = 'play'; S.feed = []; S.x = S.sides.map(() => 0);
    S.mul = S.round === S.rounds ? 2 : 1;
    S.end = S.time ? Date.now() + S.time * 1000 : 0;
  }
  function reveal(S, k, side) {
    const a = S.ans[k]; if (a.r !== -1 && a.r !== -2) return false;
    if (a.r !== -1) return false;
    a.t = mainAns(P().full[k][0]); a.r = side ?? -2;
    if (side != null && side >= 0) S.sides[side].s += a.p * S.mul;
    if (S.ans.every(x => x.r !== -1)) { S.ph = 'end'; S.end = 0; }
    return true;
  }
  function revealAll(S) {
    S.ans.forEach((a, k) => { if (a.r === -1) { a.t = mainAns(P().full[k][0]); a.r = -2; } });
    S.ph = 'end'; S.end = 0;
  }

  App.register({
    id: 'feud', title: 'جوابك جوابهم', color: '#7b5cff', cls: 'pur',
    desc: 'سألنا الناس وجمعنا أجوبتهم. كل ما كان جوابك أشهر، نقاطك أكثر.',
    tags: ['٢ وأكثر', 'كتابة سريعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><rect x="10" y="8" width="100" height="22" rx="7" fill="#ffc93c"/><rect x="10" y="36" width="100" height="22" rx="7" fill="#fbf1dc"/><rect x="10" y="64" width="100" height="22" rx="7" fill="#fbf1dc"/></g><g font-family="Lalezar" font-size="16"><text x="100" y="25" text-anchor="end">١</text><text x="100" y="53" text-anchor="end">٢</text><text x="100" y="81" text-anchor="end">٣</text><text x="22" y="25">٣٨</text></g><circle cx="94" cy="92" r="14" fill="#ff5a4e" stroke="#0d0a12" stroke-width="4"/><text x="94" y="99" font-family="Lalezar" font-size="18" text-anchor="middle" fill="#fff">✕</text></svg>`,
    how: 'يطلع سؤال مثل «شي تاخذه معك للبر؟» ووراه أشهر أجوبة الناس مخفية. اكتبوا أجوبتكم بأسرع وقت: كل جواب صحيح ينكشف وتاخذ نقاطه، وكل ما كان الجواب أشهر نقاطه أكثر. أول واحد يكتشف الجواب ياخذه. الجولة الأخيرة نقاطها دبل.',
    sides: { kind: 'players', min: 2, max: 8, def: 3, minOnline: 2 },
    unit: 'سؤال',
    settings: [
      { id: 'rounds', label: 'عدد الجولات', type: 'seg', opts: [[5, '٥'], [8, '٨'], [12, '١٢']], def: 5 },
      { id: 'time', label: 'وقت كل جولة', type: 'seg', opts: [[45, '٤٥ ث'], [60, 'دقيقة'], [90, 'دقيقة ونص'], [0, 'بدون']], def: 60 }
    ],
    async preload() { bank = bank || await loadData('feud'); },
    bankLeft() { return bank ? Fresh.left('feud', bank, x => x[0].slice(0, 50)) : null; },
    async start(st, sides) {
      await this.preload();
      let qs = [];
      if (st.src === 'ai') {
        try { qs = await aiQs(st.rounds, st.topic); toast('تم تجهيز أسئلة جديدة ✦'); } catch (e) { App.aiErr(e); }
      }
      if (qs.length < st.rounds) qs = [...qs, ...Fresh.take('feud', bank, st.rounds - qs.length, x => x[0].slice(0, 50))];
      App.bank.feud = { qs: qs.map(q => [q[0], [...q[1]].sort((a, b) => b[1] - a[1])]), i: 0, full: [] };
      const S = { round: 1, rounds: Math.min(st.rounds, qs.length), time: st.time, sel: 0 };
      S.sides = sides;
      loadRound(S);
      return S;
    },
    tick(S, now) { if (S.ph === 'play' && S.end && now > S.end) { revealAll(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'say': {
          if (S.ph !== 'play') return;
          const t = String(a.t || '').trim().slice(0, 40); if (!t) return;
          // جهاز واحد: كل جواب ينرسل مع اسم صاحبه. أونلاين: الجواب لصاحب الجوال نفسه
          const side = App.mode === 'local' ? (host && Number.isInteger(a.s) ? a.s : null) : App.sideOf(S, pid);
          if (side == null || !S.sides[side]) return;
          const full = P().full;
          const k = full.findIndex(x => isMatch(t, x[0]));
          const who = S.sides[side]?.n || '';
          if (k >= 0 && S.ans[k].r === -1) { reveal(S, k, side); S.feed.unshift({ s: side, t: '✓ ' + who + ': ' + mainAns(full[k][0]) + ' +' + S.ans[k].p * S.mul }); }
          else if (k >= 0) S.feed.unshift({ s: side, t: who + ': «' + t + '» انكشف من قبل' });
          else { S.x[side] = (S.x[side] || 0) + 1; S.feed.unshift({ s: side, t: '✕ ' + who + ': ' + t }); }
          S.feed = S.feed.slice(0, 6);
          break;
        }
        case 'sel': if (host) S.sel = a.v; break;
        case 'tile': {
          if (!host || S.ph !== 'play' || !S.ans[a.i]) return;
          const s = Number.isInteger(a.s) && S.sides[a.s] ? a.s : null;
          if (reveal(S, a.i, s)) S.feed.unshift({ s: s ?? -1, t: s != null ? '✓ ' + S.sides[s].n + ': ' + S.ans[a.i].t + ' +' + S.ans[a.i].p * S.mul : 'انكشف: ' + S.ans[a.i].t });
          S.feed = S.feed.slice(0, 6);
          break;
        }
        case 'all': if (host) revealAll(S); break;
        case 'next': if (host && S.ph === 'end') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; loadRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 5 });
      if (S.ph === 'over') {
        const best = Math.max(...S.sides.map(s => s.s)), w = S.sides.filter(s => s.s === best);
        return out + `<div class="qcard"><div class="q" style="font-size:34px">🏆 ${w.map(s => esc(s.n)).join(' و ')} ${w.length > 1 ? 'تعادل!' : 'فاز!'}</div><div class="meta">ابدأ لعبة جديدة من «إنهاء» وتجيك أسئلة ما شفتها.</div></div>`;
      }
      out += `<div class="qcard"><div class="meta">الجولة ${toAr(S.round)} من ${toAr(S.rounds)}${S.mul > 1 ? ' · نقاط دبل!' : ''}</div><div class="q">${esc(S.q)}</div>${S.end ? App.timer(S.end, S.time * 1000) : ''}</div>`;
      out += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:10px;margin-top:14px">${S.ans.map((a, k) => {
        const on = a.r !== -1, col = a.r >= 0 ? S.sides[a.r].c : on ? '#8a7f9b' : '#fbf1dc';
        const click = ctx.host && S.ph === 'play' && !on ? `data-ui="tile" data-i="${k}" role="button" tabindex="0"` : '';
        return `<div ${click} style="${click ? 'cursor:pointer;' : ''}display:flex;align-items:center;gap:10px;border:3px solid #0d0a12;border-radius:16px;padding:10px 14px;background:${on ? col : '#2d2639'};color:${on ? '#fff' : 'var(--cream)'};min-height:56px;box-shadow:0 4px 0 #0d0a12">
          <span class="dot" style="background:#ffc93c">${toAr(k + 1)}</span><b class="grow" style="font-size:19px">${on ? esc(a.t) : '<span class="mut">؟ ؟ ؟</span>'}</b><b style="font-family:var(--t);font-size:24px">${on ? toAr(a.p) : ''}</b></div>`;
      }).join('')}</div>`;
      if (S.ph === 'play') {
        if (ctx.local) {
          out += `<div class="panel col" style="margin-top:14px">
            <form class="row" data-ui="say"><input id="fdsay" class="grow" placeholder="اكتب الجواب، وبعدها اضغط اسم اللي قاله" autocomplete="off" maxlength="40"></form>
            <div class="row">${S.sides.map((s, i) => `<button type="button" class="btn s" data-keep style="background:${s.c};color:#fff" data-ui="sayAs" data-s="${i}">${esc(s.n)}${S.x[i] ? ' ' + '✕'.repeat(Math.min(3, S.x[i])) : ''}</button>`).join('')}</div>
            <p class="mut small" style="margin:0">كل جواب ينحسب للي تضغط اسمه. لو الجواب صح بس بصيغة ثانية، اضغط على خانته واختر لمين تنحسب.</p></div>`;
        } else {
          if (ctx.host) out += '<p class="mut small center" style="margin:8px 0 0">المضيف: لو أحد كتب جواب صح بصيغة ما انقبلت، اضغط على خانته واختر لمين تنحسب.</p>';
          const me = App.mySide();
          out += me != null ? `<form class="row" style="margin-top:14px" data-ui="say"><input id="fdsay" class="grow" placeholder="اكتب جواب وأرسل، تقدر تكتب كثير" autocomplete="off" maxlength="40" enterkeyhint="send"><button class="btn g" data-keep>أرسل</button></form>`
            : '<p class="center mut" style="margin-top:14px">أنت تتفرج هالجولة</p>';
        }
      }
      if (S.feed?.length) {
        const me = ctx.local ? null : App.mySide();
        out += `<div class="feed" style="margin-top:12px">${S.feed.map(f => `<div style="border-inline-start:5px solid ${S.sides[f.s]?.c || '#8a7f9b'}${f.s === me ? ';outline:2px solid ' + S.sides[f.s].c : ''}">${esc(f.t)}${f.s === me ? ' <b class="small">(أنت)</b>' : ''}</div>`).join('')}</div>`;
      }
      if (ctx.host) out += `<div class="row" style="justify-content:center;margin-top:14px">${S.ph === 'play' ? `<button class="btn s w" data-act='{"k":"all"}'>اكشف كل الأجوبة</button>` : `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`}</div>`;
      return out;
    },
    ui: {
      say() {
        if (App.mode === 'local') { toast('اضغط على اسم اللي قال الجواب'); return; }
        const t = App.take('fdsay', true); if (t) App.act({ k: 'say', t });
      },
      sayAs(el) { const t = App.take('fdsay', true); if (!t) { toast('اكتب الجواب أول'); return; } App.act({ k: 'say', t, s: +el.dataset.s }); },
      async tile(el) {
        const S = App.S, k = +el.dataset.i;
        const i = await choose('الجواب رقم ' + toAr(k + 1) + ': لمين تنحسب نقاطه؟', [...S.sides.map(s => [s.n, s.c]), ['اكشفه بدون نقاط', null]]);
        if (i >= 0 && App.S === S) App.act({ k: 'tile', i: k, s: i < S.sides.length ? i : -1 });
      }
    }
  });
})();
