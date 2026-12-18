/* اسم جماد حيوان نبات — حرف عشوائي وفئات، الأسرع والأذكى يفوز */
(() => {
  const POOL = ['اسم ولد', 'اسم بنت', 'حيوان', 'نبات', 'جماد', 'بلد', 'مدينة', 'أكلة', 'مهنة', 'ماركة', 'لاعب كرة', 'مسلسل أو فيلم', 'شي بالمطبخ', 'لون', 'جزء من الجسم', 'رياضة', 'فاكهة أو خضار', 'شي بالمدرسة', 'مشروب', 'شي بالبيت', 'حشرة', 'طير', 'نادي', 'شخصية كرتونية', 'شي بالسيارة', 'ملبس', 'شي بالبحر', 'تطبيق أو موقع', 'شي تشتريه من البقالة', 'مغني أو فنان'];
  const BASIC = ['اسم ولد', 'اسم بنت', 'حيوان', 'نبات', 'جماد', 'بلد'];
  const LET = 'ابتجحخدرزسشصطعغفقكلمنهوي'.split('');
  const show = L => L === 'ا' ? 'أ' : L;
  const starts = (w, L) => { const n = core(w); return n.length > 1 && n[0] === L; };
  function newRound(S) {
    const used = S.usedL || [];
    let pool = LET.filter(l => !used.includes(l)); if (!pool.length) pool = LET;
    S.L = pick(pool); S.usedL = [...used, S.L].slice(-20);
    S.cats = S.mix === 'basic' ? BASIC : shuffle(POOL).slice(0, 6);
    S.ans = {}; S.bad = {}; S.ph = 'play'; S.stop = '';
    S.end = S.time ? Date.now() + S.time * 1000 : 0;
  }
  function calc(S) {
    const pts = S.sides.map(() => 0);
    S.cats.forEach((_, c) => {
      const vals = S.sides.map((_, i) => { const v = (S.ans[i] || [])[c] || ''; return v && !S.bad[i + '_' + c] && starts(v, S.L) ? core(v) : ''; });
      vals.forEach((v, i) => { if (!v) return; const dup = vals.filter(x => x === v).length > 1; const alone = vals.filter(Boolean).length === 1; pts[i] += alone ? 15 : dup ? 5 : 10; });
    });
    return pts;
  }

  App.register({
    POOL, LET, startsWith: starts,
    id: 'letters', title: 'اسم جماد', color: '#ff5fa2',
    desc: 'حرف عشوائي وست فئات. عبّها قبل الكل واضغط ستوب!',
    tags: ['٢ وأكثر', 'سرعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><rect x="14" y="8" width="72" height="92" rx="10" fill="#fbf1dc"/><circle cx="88" cy="74" r="24" fill="#ffc93c"/></g><g stroke="#0d0a12" stroke-width="4" stroke-linecap="round"><path d="M28 30h44M28 48h44M28 66h26"/></g><text x="88" y="84" font-family="Lalezar" font-size="30" text-anchor="middle">م</text></svg>`,
    how: 'يطلع حرف عشوائي وست فئات (اسم، حيوان، نبات، جماد، بلد، وفئات ثانية تتغير كل جولة). اكتب كلمة تبدأ بالحرف لكل فئة. أول واحد يخلص يضغط <b>ستوب</b> ويبقى للباقين ١٠ ثواني. الجواب اللي محد كتبه غيرك <b>١٥</b>، المختلف <b>١٠</b>، المكرر <b>٥</b>.',
    sides: { kind: 'players', min: 2, max: 8, def: 3, minOnline: 2 },
    unit: 'جولة', ai: false,
    settings: [
      { id: 'mix', label: 'الفئات', type: 'seg', opts: [['mix', 'تتغير كل جولة'], ['basic', 'الكلاسيكية']], def: 'mix' },
      { id: 'time', label: 'وقت الجولة', type: 'seg', opts: [[60, 'دقيقة'], [90, 'دقيقة ونص'], [120, 'دقيقتين']], def: 90 }
    ],
    async start(st, sides, pl, { online }) {
      const S = { sides, local: !online, round: 1, mix: st.mix, time: st.time, usedL: LS.get('letters:used', []) };
      newRound(S); LS.set('letters:used', S.usedL);
      return S;
    },
    pub(S) { return S.ph === 'play' ? { ...S, ans: Object.fromEntries(Object.keys(S.ans).map(k => [k, 1])) } : S; },
    tick(S, now) { if (S.ph === 'play' && S.end && now > S.end) { S.ph = 'grace'; S.end = now + 1500; return true; } if (S.ph === 'grace' && now > S.end) { S.ph = 'review'; S.end = 0; return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      switch (a.k) {
        case 'ans': if (['play', 'grace'].includes(S.ph) && me != null && Array.isArray(a.v)) S.ans[me] = a.v.slice(0, 6).map(x => String(x || '').slice(0, 24)); break;
        case 'stop': if (S.ph === 'play') { const t = Date.now() + 10000; if (!S.end || S.end > t) S.end = t; S.stop = S.local ? 'ستوب!' : App.nameOf(S, pid); } break;
        case 'bad': if (host && S.ph === 'review') { const k = a.i + '_' + a.c; if (S.bad[k]) delete S.bad[k]; else S.bad[k] = 1; } break;
        case 'review': if (host && S.ph === 'play') { S.ph = 'review'; S.end = 0; } break;
        case 'score': if (host && S.ph === 'review') { const p = S.local ? S.sides.map(() => 0) : calc(S); p.forEach((x, i) => S.sides[i].s += x); S.last = p; S.ph = 'scored'; } break;
        case 'next': if (host && (S.ph === 'scored' || S.ph === 'review')) { S.round++; newRound(S); LS.set('letters:used', S.usedL); } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      if (App.ltR !== S.round) { App.ltR = S.round; for (let i = 0; i < 6; i++) delete App.drafts['lt' + i]; }
      let out = App.scores(S, { adj: ctx.host, step: 5 });
      const me = App.mySide();
      out += `<div class="row" style="gap:16px;align-items:center;margin-bottom:12px"><div style="width:96px;height:96px;border-radius:24px;background:#ff5fa2;border:4px solid #0d0a12;box-shadow:0 6px 0 #0d0a12;display:grid;place-items:center;font-family:var(--t);font-size:64px;color:#17131f;line-height:1">${show(S.L)}</div>
        <div class="grow"><div class="mut">الجولة ${toAr(S.round)} · الحرف</div><div style="font-family:var(--t);font-size:30px">كل الأجوبة تبدأ بحرف «${show(S.L)}»</div>${S.stop ? `<b style="color:var(--red)">${esc(S.stop)} ضغط ستوب! باقي ثواني</b>` : ''}</div></div>`;
      if (S.end && S.ph === 'play') out += App.timer(S.end, S.stop ? 10000 : S.time * 1000);
      if (S.ph === 'play' || S.ph === 'grace') {
        if (S.local) {
          out += `<div class="panel"><p style="margin-top:0">كل واحد يكتب بورقة أو بجواله:</p><div class="seg">${S.cats.map(c => `<button type="button" disabled style="opacity:1;color:var(--cream)">${esc(c)}</button>`).join('')}</div></div>`;
        } else if (me != null) {
          out += `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px">${S.cats.map((c, i) => `<div><label for="lt${i}">${esc(c)}</label><input id="lt${i}" data-in="typ" autocomplete="off" maxlength="24" placeholder="${show(S.L)}…" ${S.ph === 'grace' ? 'disabled' : ''}></div>`).join('')}</div>`;
        }
        if (S.ph === 'play') out += `<div class="center" style="margin-top:14px"><button class="btn r" style="font-size:24px;min-height:60px" data-act='{"k":"stop"}' ${S.stop ? 'disabled' : ''}>ستوب! خلصت</button></div>`;
        if (!S.local) out += `<p class="center mut">${Object.keys(S.ans).length ? 'وصلت أجوبة ' + toAr(Object.keys(S.ans).length) + ' لاعبين' : ''}</p>`;
        if (ctx.host && S.ph === 'play') out += `<div class="center"><button class="btn s k" data-act='{"k":"review"}'>${S.local ? 'خلص الوقت، صحّحوا' : 'اقفل الجولة'}</button></div>`;
      } else {
        if (S.local) {
          out += `<div class="panel"><p style="margin:0">صحّحوا الأوراق بينكم: جواب ما كتبه غيرك ١٥، مختلف ١٠، مكرر ٥. وعدّلوا النقاط بأزرار + و − فوق.</p></div>`;
        } else {
          const pts = S.ph === 'scored' ? S.last : calc(S);
          out += `<div class="scroll panel" style="padding:8px"><table style="width:100%;border-collapse:collapse;min-width:${120 + S.sides.length * 120}px"><thead><tr><th style="text-align:start;padding:8px">الفئة</th>${S.sides.map(s => `<th style="padding:8px;color:${s.c}">${esc(s.n)}</th>`).join('')}</tr></thead><tbody>
            ${S.cats.map((c, ci) => `<tr style="border-top:2px solid #342c44"><td style="padding:8px;font-weight:800">${esc(c)}</td>${S.sides.map((s, i) => {
              const v = (S.ans[i] || [])[ci] || '', bad = S.bad[i + '_' + ci] || (v && !starts(v, S.L));
              return `<td style="padding:6px;text-align:center"><button class="btn s ${!v ? 'k' : bad ? 'r' : 'w'}" style="min-width:90px" ${ctx.host && v && S.ph === 'review' ? `data-act='{"k":"bad","i":${i},"c":${ci}}'` : 'disabled'}>${v ? esc(v) : '—'}${bad && v ? ' ✕' : ''}</button></td>`;
            }).join('')}</tr>`).join('')}
            <tr style="border-top:3px solid #fbf1dc"><td style="padding:8px;font-weight:800">النقاط</td>${pts.map(p => `<td class="center" style="font-family:var(--t);font-size:24px">${toAr(p)}</td>`).join('')}</tr></tbody></table></div>
            ${ctx.host && S.ph === 'review' ? '<p class="mut small center">اضغط على أي جواب غلط عشان تلغيه (أو ترجعه).</p>' : ''}`;
        }
        if (ctx.host) out += `<div class="row" style="justify-content:center;margin-top:14px">${S.ph === 'review' && !S.local ? `<button class="btn g" data-act='{"k":"score"}'>اعتمد النقاط</button>` : ''}<button class="btn" data-act='{"k":"next"}'>${S.ph === 'review' && !S.local ? 'تخطى' : 'الجولة التالية ←'}</button></div>`;
      }
      return out;
    },
    ui: {
      typ() {
        clearTimeout(this._t);
        this._t = setTimeout(() => App.act({ k: 'ans', v: [0, 1, 2, 3, 4, 5].map(i => (App.drafts['lt' + i] || '').trim()) }), 500);
      }
    }
  });
})();
