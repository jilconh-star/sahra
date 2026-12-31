/* فرز سريع — خانتين (مثل: بري ولا بحري؟) وكلمات تطلع ورا بعض. صنّف كل كلمة بأسرع ما تقدر قبل يخلص الوقت */
(() => {
  let bank = null;
  const cs = { key: '', r: '', last: null };
  function ordOf(S, side) {
    const r = Kit.rng(Kit.h32(S.salt + ':' + S.round + ':' + side)), a = S.items.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function newRound(S) {
    const P = App.bank.sort;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('sort', bank, 6, x => x[0] + '|' + x[1])];
    const [A, B, xa, xb] = P.qs[P.i++];
    const pa = shuffle(xa).slice(0, 8), pb = shuffle(xb).slice(0, 16 - pa.length);
    const flip = Math.random() < .5;
    S.cat = flip ? [B, A] : [A, B];
    S.items = shuffle([...pa.map(w => [w, flip ? 1 : 0]), ...pb.map(w => [w, flip ? 0 : 1])]);
    S.r = {}; S.fin = {}; S.res = null;
    if (S.local) { S.ph = 'lgate'; S.cur = 0; S.end = 0; }
    else { S.ph = 'ready'; S.end = Date.now() + 4000; }
  }
  function score(S) {
    const n = S.sides.length, pts = Array(n).fill(0), ok = Array(n).fill(0), bad = Array(n).fill(0), miss = {};
    S.sides.forEach((_, s) => {
      const r = S.r[s] || '', o = ordOf(S, s);
      for (let p = 0; p < r.length && p < o.length; p++) { const it = S.items[o[p]]; if (+r[p] === it[1]) ok[s]++; else { bad[s]++; miss[it[0]] = (miss[it[0]] || 0) + 1; } }
      pts[s] = ok[s] - bad[s];
    });
    let fast = null;
    if (n > 1) {
      const f = Object.entries(S.fin).filter(([s]) => !bad[s]).sort((a, b) => a[1] - b[1]);
      if (f.length) { fast = +f[0][0]; pts[fast] += 2; }
    }
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = { pts, ok, bad, fast, miss: Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 5) };
    S.ph = 'res'; S.end = 0;
  }
  function finLocal(S) { S.cur++; if (S.cur >= S.sides.length) score(S); else { S.ph = 'lgate'; S.end = 0; } }
  const nameOf = (S, it) => S.cat[it[1]];
  App.register({
    id: 'sort', title: 'فرز سريع', color: '#7ee0b5', ai: false,
    desc: 'خانتين مثل «بري ولا بحري؟» وكلمات تطلع ورا بعض. صنّف أسرع من الكل، بس الغلط ينقّص!',
    tags: ['٢ وأكثر', 'سرعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="8" y="58" width="48" height="40" rx="8" fill="#25c2a6"/><rect x="64" y="58" width="48" height="40" rx="8" fill="#ff9f43"/><rect x="34" y="8" width="52" height="32" rx="8" fill="#fbf1dc"/></g><path d="M48 44l-12 10M72 44l12 10" stroke="#0d0a12" stroke-width="5" stroke-linecap="round"/></svg>`,
    how: 'كل جولة لها خانتين، مثل «فاكهة ولا خضار؟». تطلع لك كلمة ورا كلمة على جوالك، واضغط خانتها بأسرع ما تقدر قبل يخلص الوقت. الصح <b>+١</b> والغلط <b>−١</b>، وأسرع واحد يخلص الكل بدون غلط ياخذ <b>+٢</b>. على جهاز واحد: كل واحد ياخذ دوره بالوقت.',
    sides: { kind: 'players', min: 1, max: 25, def: 4, minOnline: 2 },
    unit: 'جولة',
    settings: [
      { id: 'rounds', label: 'عدد الجولات', type: 'seg', opts: [[3, '٣'], [5, '٥'], [8, '٨']], def: 5 },
      { id: 'time', label: 'وقت الجولة', type: 'seg', opts: [[20, '٢٠ ث'], [30, '٣٠ ث'], [45, '٤٥ ث']], def: 30 }
    ],
    async preload() { bank = bank || (await loadData('sort')).filter(x => x && x[2]?.length >= 4 && x[3]?.length >= 4); },
    bankLeft() { return bank ? Fresh.left('sort', bank, x => x[0] + '|' + x[1]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.sort = { qs: Fresh.take('sort', bank, st.rounds, x => x[0] + '|' + x[1]), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds || 5, time: st.time || 30, salt: Kit.salt() };
      newRound(S); return S;
    },
    pub(S) { return S; },
    tick(S, now) {
      if (S.ph === 'ready' && now > S.end) { S.ph = 'run'; S.end = now + S.time * 1000; return true; }
      if (S.ph === 'run' && S.end) {
        if (S.local && now > S.end) { finLocal(S); return true; }
        if (!S.local && now > S.end + 1200) { score(S); return true; }
      }
      return false;
    },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      switch (a.k) {
        case 'pr': {
          if (S.local || S.ph !== 'run' || me == null || Date.now() > S.end + 1500) return;
          const r = String(a.r || '').replace(/[^01]/g, '').slice(0, S.items.length);
          if (r.length < (S.r[me] || '').length) return;
          S.r[me] = r;
          if (r.length >= S.items.length && !S.fin[me]) S.fin[me] = Date.now();
          if (S.sides.every((_, i) => (S.r[i] || '').length >= S.items.length)) score(S);
          break;
        }
        case 'go': if (S.local && host && S.ph === 'lgate') { S.ph = 'run'; S.end = Date.now() + S.time * 1000; S.t0 = Date.now(); } break;
        case 'tap': {
          if (!S.local || !host || S.ph !== 'run' || ![0, 1].includes(a.v)) return;
          const r = (S.r[S.cur] || '') + a.v; S.r[S.cur] = r;
          if (r.length >= S.items.length) { S.fin[S.cur] = Date.now() - S.t0; finLocal(S); }
          break;
        }
        case 'force': if (host && S.ph === 'run') { if (S.local) finLocal(S); else score(S); } break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.local && (S.ph === 'run' || S.ph === 'lgate') ? S.cur : undefined });
      if (S.ph === 'over') return out + Kit.over(S, 'أسرع واحد!');
      const head = `<div class="row" style="gap:8px;margin:0 0 8px"><div class="qcard grow" style="padding:10px;background:#25c2a6"><div class="q" style="font-size:22px">${esc(S.cat[0])}</div></div><b style="font-size:18px">ولا</b><div class="qcard grow" style="padding:10px;background:#ff9f43"><div class="q" style="font-size:22px">${esc(S.cat[1])}</div></div></div>`;
      out += `<p class="center mut" style="margin:0 0 6px">الجولة ${toAr(S.round)} من ${toAr(S.rounds)}</p>` + head;
      if (S.ph === 'ready') return out + `<div class="qcard"><div class="q">استعدوا… 👀</div></div>` + App.timer(S.end, 4000);
      if (S.ph === 'lgate') return out + `<div class="qcard"><div class="meta">دور</div><div class="q" style="font-size:36px;color:${S.sides[S.cur].c}">${esc(S.sides[S.cur].n)}</div><p style="margin:6px 0 12px">عندك ${toAr(S.time)} ثانية تصنّف ${toAr(S.items.length)} كلمة</p><button class="btn g" style="font-size:22px" data-act='{"k":"go"}'>ابدأ!</button></div>`;
      if (S.ph === 'run') {
        out += App.timer(S.end, S.time * 1000);
        const side = S.local ? S.cur : App.mySide();
        if (side == null) return out + `<p class="center mut">الكل يصنّف…</p>`;
        const key = S.salt + ':' + S.round + ':' + side;
        if (cs.key !== key) { cs.key = key; cs.r = S.local ? '' : (S.r[side] || ''); cs.last = null; }
        const r = S.local ? (S.r[side] || '') : cs.r, o = ordOf(S, side);
        if (S.local && r.length) { const it = S.items[o[r.length - 1]]; cs.last = [it[0], +r[r.length - 1] === it[1], it[1]]; }
        if (r.length >= S.items.length) out += `<div class="okbox" style="justify-content:center;margin-top:12px">✓ خلصت كل الكلمات! ننتظر الباقين</div>`;
        else {
          const it = S.items[o[r.length]];
          out += `<div class="qcard" style="margin-top:6px"><div class="meta">${toAr(r.length + 1)} من ${toAr(S.items.length)}</div><div class="q" style="font-size:44px;font-family:var(--t)">${esc(it[0])}</div></div>`;
          out += `<div class="row" style="gap:10px;margin-top:10px"><button type="button" class="btn grow" style="background:#25c2a6;color:#17131f;font-size:22px;min-height:76px" data-ui="srt" data-v="0">${esc(S.cat[0])}</button><button type="button" class="btn grow" style="background:#ff9f43;color:#17131f;font-size:22px;min-height:76px" data-ui="srt" data-v="1">${esc(S.cat[1])}</button></div>`;
        }
        if (cs.last) out += `<p class="center" style="margin:8px 0 0;font-weight:800;color:${cs.last[1] ? 'var(--teal)' : '#ff5a4e'}">${cs.last[1] ? '✓ صح' : `✗ «${esc(cs.last[0])}» تبع ${esc(S.cat[cs.last[2]])}`}</p>`;
        if (!S.local) { const left = S.sides.map((_, i) => i).filter(i => (S.r[i] || '').length < S.items.length); if (left.length && side != null) out += `<p class="center mut small" style="margin:8px 0 0">${S.sides.map((s, i) => `${esc(s.n)} ${toAr((S.r[i] || '').length)}`).join(' · ')}</p>`; }
        if (!S.local) out += Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"force"}'>إنهاء الجولة الحين</button>`);
        return out;
      }
      const R = S.res;
      out += `<div class="col" style="gap:6px;margin-top:8px">${S.sides.map((s, i) => [s, i]).sort((a, b) => R.pts[b[1]] - R.pts[a[1]]).map(([s, i]) => `<div class="panel row" style="padding:8px 14px"><b class="grow" style="color:${s.c}">${esc(s.n)}${R.fast === i ? ' ⚡' : ''}</b><span class="mut small">✓${toAr(R.ok[i])} ✗${toAr(R.bad[i])}</span><span class="pill" style="background:#2d2639;color:#fff">${R.pts[i] > 0 ? '+' : ''}${toAr(R.pts[i])}</span></div>`).join('')}</div>`;
      if (R.miss.length) out += `<p class="center small" style="margin:10px 0 0">اللي لخبطكم: ${R.miss.map(([w]) => { const it = S.items.find(x => x[0] === w); return `<b>${esc(w)}</b> (${esc(nameOf(S, it))})`; }).join('، ')}</p>`;
      if (R.fast != null) out += `<p class="center mut small" style="margin:4px 0 0">⚡ ${esc(S.sides[R.fast].n)} أسرع واحد خلّص بدون غلط (+٢)</p>`;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'الجولة التالية ←'}</button>`);
    },
    ui: {
      srt(el) {
        const S = App.S, v = +el.dataset.v;
        if (!S || S.ph !== 'run') return;
        if (S.local) { App.act({ k: 'tap', v }); return; }
        const side = App.mySide(); if (side == null) return;
        const o = ordOf(S, side); if (cs.r.length >= o.length) return;
        const it = S.items[o[cs.r.length]];
        cs.r += v; cs.last = [it[0], v === it[1], it[1]];
        Kit.sfx(v === it[1] ? 'ok' : 'bad');
        App.act({ k: 'pr', r: cs.r }); App.render();
      }
    }
  });
})();
