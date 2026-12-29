/* كم تتوقع؟ — سؤال جوابه رقم، وأقرب واحد للرقم الصح ياخذ النقاط */
(() => {
  let bank = null;
  const num = t => { const s = String(t).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫,]/g, '.').replace(/[^\d.\-]/g, ''); const v = parseFloat(s); return Number.isFinite(v) ? v : null; };
  const fmt = v => toAr(Number.isInteger(v) ? v.toLocaleString('en-US') : v);
  function newRound(S) {
    const P = App.bank.guess;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('guess', bank, 15, x => x[0])];
    const x = P.qs[P.i++];
    S.q = { q: x[0], a: +x[1], u: x[2] || '' };
    Kit.col.begin(S, S.sides.map((_, i) => i), 'write');
    S.res = null;
  }
  function score(S) {
    const rows = Object.entries(S.cv).map(([s, v]) => ({ s: +s, v, d: Math.abs(v - S.q.a) })).sort((a, b) => a.d - b.d);
    const pts = S.sides.map(() => 0);
    if (rows.length) {
      const best = rows[0].d;
      rows.filter(r => r.d === best).forEach(r => pts[r.s] = best === 0 ? 3 : 2);
      const rest = rows.filter(r => r.d > best);
      if (S.sides.length >= 4 && rest.length) rest.filter(r => r.d === rest[0].d).forEach(r => pts[r.s] = 1);
    }
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { rows, pts }; S.ph = 'res';
  }
  App.register({
    id: 'guess', title: 'كم تتوقع؟', color: '#9be3c4', ai: false,
    desc: 'كم طول برج خليفة؟ كم بيضة تبيض الدجاجة بالسنة؟ اللي يقرّب أكثر يفوز.',
    tags: ['٢ وأكثر', 'تحدي وتخمين'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="14" y="20" width="92" height="56" rx="12" fill="#fbf1dc"/><path d="M40 76l-6 22 22-22" fill="#fbf1dc"/></g><text x="60" y="60" text-anchor="middle" font-size="30" font-weight="900" fill="#0d0a12">١٢٣؟</text></svg>`,
    how: 'يطلع سؤال جوابه رقم. كل واحد يكتب توقعه بالسر. اللي يكون <b>أقرب</b> للرقم الصح ياخذ <b>نقطتين</b>، ولو جابه بالضبط ياخذ <b>٣</b>. ولو أنتم ٤ وأكثر، ثاني أقرب ياخذ نقطة.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'سؤال',
    settings: [{ id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[6, '٦'], [10, '١٠'], [15, '١٥']], def: 10 }],
    async preload() { bank = bank || (await loadData('guess')).filter(x => Array.isArray(x) && x[0] && Number.isFinite(+x[1])); },
    bankLeft() { return bank ? Fresh.left('guess', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.guess = { qs: Fresh.take('guess', bank, st.rounds, x => x[0]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'write' ? { ...S, q: { ...S.q, a: null }, cv: Kit.col.mask(S) } : S; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': { if (S.ph !== 'write') return; const v = num(a.t); if (v == null) return; if (Kit.col.put(S, Kit.col.actor(S, pid), v)) score(S); break; }
        case 'force': if (host && S.ph === 'write' && Object.keys(S.cv).length) score(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'أدق واحد فيكم!');
      out += `<div class="qcard"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">${esc(S.q.q)}</div>${S.q.u ? `<div class="meta">الجواب بـ: ${esc(S.q.u)}</div>` : ''}</div>`;
      if (S.ph === 'write') {
        return out + Kit.col.view(S, ctx, () => `<form class="row" style="margin-top:12px" data-ui="put"><input id="gsa" class="grow" inputmode="decimal" maxlength="16" autocomplete="off" placeholder="اكتب رقم"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>`, { gate: 'اكتب توقعك بالسر' });
      }
      const r = S.res;
      out += `<div class="qcard" style="margin-top:12px"><div class="meta">الجواب الصح</div><div class="q" style="font-size:40px">${fmt(S.q.a)} ${esc(S.q.u)}</div></div>`;
      out += `<div class="col" style="margin-top:10px;gap:8px">${r.rows.map(x => `<div class="panel row" style="padding:10px 14px;${r.pts[x.s] ? 'background:#173d36;border-color:var(--teal)' : ''}"><b style="color:${S.sides[x.s].c};width:100px">${esc(S.sides[x.s].n)}</b><b class="grow" style="font-size:20px">${fmt(x.v)}</b><span class="mut small">${x.d === 0 ? 'بالضبط! 🎯' : 'فرق ' + fmt(+x.d.toFixed(2))}</span></div>`).join('')}</div>`;
      out += Kit.pills(S, r.pts);
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`);
      return out;
    },
    ui: { put() { const t = App.take('gsa'); if (t) App.act({ k: 'put', t }); } }
  });
})();
