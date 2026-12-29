/* فك الإيموجي — إيموجيات تلمّح لشي (مثل، فيلم، أكلة، مكان)، وكل واحد يكتب تخمينه */
(() => {
  let bank = null;
  function newRound(S) {
    const P = App.bank.emoji;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('emoji', bank, 15, x => x[0])];
    const x = P.qs[P.i++];
    S.q = { e: x[0], a: x[1], c: x[2] || '' };
    Kit.col.begin(S, S.sides.map((_, i) => i), 'write');
    S.end = S.local || !S.time ? 0 : Date.now() + S.time * 1000; S.ok = null; S.hint = false;
  }
  function judge(S) {
    S.ok = {}; Object.entries(S.cv).forEach(([side, t]) => { S.ok[side] = isMatch(t, S.q.a) ? 1 : 0; });
    S.ph = 'res'; S.end = 0;
  }
  const first = a => mainAns(a).trim();
  App.register({
    id: 'emoji', title: 'فك الإيموجي', color: '#ffd84d', ai: false,
    desc: 'إيموجيات تلمّح لمثل شعبي أو فيلم أو أكلة أو مكان. مين يفكها قبل الثاني؟',
    tags: ['٢ وأكثر', 'ذكاء وضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><circle cx="34" cy="50" r="24" fill="#ffc93c"/><circle cx="86" cy="50" r="24" fill="#ff5a4e"/></g><g fill="#0d0a12"><circle cx="26" cy="45" r="3.5"/><circle cx="42" cy="45" r="3.5"/><circle cx="78" cy="44" r="3.5"/><circle cx="94" cy="44" r="3.5"/></g><path d="M24 58q10 10 20 0" stroke="#0d0a12" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M78 62q8-6 16 0" stroke="#0d0a12" stroke-width="4" fill="none" stroke-linecap="round"/><text x="60" y="104" text-anchor="middle" font-size="22" font-weight="900" fill="#fbf1dc" stroke="#0d0a12" stroke-width="1">؟</text></svg>`,
    how: 'تطلع مجموعة إيموجي ونوعها (مثل، فيلم، أكلة…). كل واحد يكتب وش يقصدون بالسر. اللي يجيبها صح ياخذ <b>نقطة</b>. المضيف يقدر يعطي تلميحة (أول حرف) أو يصحح لو أحد كتبها بطريقة ثانية.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'لغز',
    settings: [
      { id: 'rounds', label: 'عدد الألغاز', type: 'seg', opts: [[8, '٨'], [12, '١٢'], [20, '٢٠']], def: 12 },
      { id: 'time', label: 'الوقت', type: 'seg', opts: [[30, '٣٠ ث'], [60, 'دقيقة'], [0, 'بدون']], def: 60 }
    ],
    async preload() { bank = bank || (await loadData('emoji')).filter(x => Array.isArray(x) && x[0] && x[1]); },
    bankLeft() { return bank ? Fresh.left('emoji', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.emoji = { qs: Fresh.take('emoji', bank, st.rounds, x => x[0]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, time: st.time };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'write' ? { ...S, q: { ...S.q, a: S.hint ? first(S.q.a).slice(0, 1) : '' }, cv: Kit.col.mask(S) } : S; },
    tick(S, now) { if (S.ph === 'write' && S.end && now > S.end) { judge(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write') return;
          const t = String(a.t || '').trim().slice(0, 50); if (!t) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), t)) judge(S);
          break;
        }
        case 'hint': if (host && S.ph === 'write') S.hint = true; break;
        case 'force': if (host && S.ph === 'write') judge(S); break;
        case 'fix': if (host && S.ph === 'res' && S.ok && a.t in S.ok) S.ok[a.t] = S.ok[a.t] ? 0 : 1; break;
        case 'next': {
          if (!host || S.ph !== 'res') return;
          Object.entries(S.ok || {}).forEach(([s, v]) => { if (v) S.sides[+s].s++; });
          if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); }
          break;
        }
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'فكّاك الإيموجي!');
      out += `<div class="qcard"><div class="meta">اللغز ${toAr(S.round)} من ${toAr(S.rounds)}${S.q.c ? ' · ' + esc(S.q.c) : ''}</div><div class="q" style="font-size:54px;line-height:1.3;direction:ltr">${esc(S.q.e)}</div>
        ${S.ph === 'write' && S.hint ? `<div class="meta">تلميحة: يبدأ بحرف «${esc(ctx.host ? first(S.q.a).slice(0, 1) : S.q.a)}»</div>` : ''}</div>`;
      if (S.ph === 'write') {
        if (S.end) out += App.timer(S.end, S.time * 1000);
        out += Kit.col.view(S, ctx, () => `<form class="row" style="margin-top:12px" data-ui="put"><input id="emja" class="grow" maxlength="50" autocomplete="off" placeholder="وش يقصدون؟"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>`, { gate: 'اكتب تخمينك بالسر' });
        out += Kit.hostBtn(ctx, `${S.hint ? '' : `<button class="btn s w" data-act='{"k":"hint"}'>تلميحة 💡</button>`}<button class="btn s k" data-act='{"k":"force"}'>اكشف الجواب</button>`);
        return out;
      }
      out += `<div class="qcard" style="margin-top:12px"><div class="meta">الجواب</div><div class="q">${esc(first(S.q.a))}</div></div>`;
      out += `<div class="col" style="margin-top:10px;gap:8px">${Object.entries(S.cv).map(([s, t]) => {
        const ok = S.ok[s];
        return `<div class="panel row" ${ctx.host ? `data-act='{"k":"fix","t":${+s}}' role="button" tabindex="0" style="cursor:pointer;` : 'style="'}padding:10px 14px;${ok ? 'background:#173d36;border-color:var(--teal)' : ''}"><b style="color:${S.sides[s].c};width:100px">${esc(S.sides[s].n)}</b><span class="grow" style="font-size:18px">${esc(t)}</span><b>${ok ? '✓' : '✗'}</b></div>`;
      }).join('') || '<p class="center mut">محد كتب شي</p>'}</div>`;
      if (ctx.host) out += `<p class="mut small center" style="margin:6px 0 0">لو أحد جابها صح بس بكتابة ثانية، اضغط على جوابه وتنحسب له.</p>`;
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'اللغز التالي ←'}</button>`);
      return out;
    },
    ui: { put() { const t = App.take('emja'); if (t) App.act({ k: 'put', t }); } }
  });
})();
