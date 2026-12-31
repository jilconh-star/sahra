/* الرباعيات — ١٦ كلمة مخلوطة فيها ٤ مجموعات. اختر ٤ كلمات يجمعها شي واحد. عن بعد: سباق كل واحد بجواله. بجهاز واحد: بالدور */
(() => {
  let bank = null;
  const MAXM = 4;
  function makePuzzle() {
    const pool = [...Fresh.take('quads', bank, 12, x => x[1]), ...shuffle(bank)];
    for (let tries = 0; tries < 60; tries++) {
      const pick = [], types = new Set();
      for (const g of tries ? shuffle(pool) : pool) {
        if (types.has(g[0]) || pick.some(p => p.n === g[1])) continue;
        const ws = shuffle(g[2]).slice(0, 4);
        if (ws.length < 4) continue;
        if (pick.some(p => ws.some(w => p.all.includes(w)) || p.ws.some(w => g[2].includes(w)))) continue;
        pick.push({ n: g[1], ws, all: g[2] }); types.add(g[0]);
        if (pick.length === 4) return pick;
      }
    }
    return null;
  }
  function newRound(S) {
    const P = makePuzzle();
    const tiles = shuffle(P.flatMap((g, gi) => g.ws.map(w => [w, gi])));
    S.tiles = tiles.map(t => t[0]); S.sol = tiles.map(t => t[1]); S.gn = P.map(g => g.n);
    S.pg = {}; S.sides.forEach((_, i) => S.pg[i] = { f: [], m: 0, near: 0 });
    S.lf = []; S.lm = 0; S.turn = S.local ? S.start % S.sides.length : 0; S.near = 0; S.fin = []; S.res = null;
    S.ph = 'play'; S.end = S.local ? 0 : Date.now() + S.time * 1000;
  }
  function solveCheck(S, w) {
    if (!Array.isArray(w) || w.length !== 4 || new Set(w).size !== 4 || w.some(i => !Number.isInteger(i) || i < 0 || i >= 16)) return null;
    const g = w.map(i => S.sol[i]), cnt = {};
    g.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
    const best = Math.max(...Object.values(cnt));
    return { ok: best === 4, g: g[0], near: best === 3 };
  }
  const autoLast = f => { if (f.length === 3) f.push([0, 1, 2, 3].find(x => !f.includes(x))); };
  function endRound(S) {
    if (S.ph !== 'play') return;
    if (!S.local) { const bonus = [3, 2, 1]; S.fin.forEach((s, k) => { if (k < 3) S.sides[s].s += bonus[k]; }); }
    S.ph = 'res'; S.end = 0;
  }
  App.register({
    id: 'quads', title: 'الرباعيات', color: '#ffb3c7', ai: false,
    desc: '١٦ كلمة مخلوطة، وفيها ٤ مجموعات كل وحدة ٤ كلمات يجمعها شي واحد. لقيتها كلها قبل الباقين؟',
    tags: ['٢ وأكثر', 'ذكاء وكلمات'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="3">${[0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => `<rect x="${12 + c * 25}" y="${8 + r * 24}" width="21" height="20" rx="5" fill="${r === 0 ? '#ffc93c' : r === 1 && c < 2 ? '#25c2a6' : '#fbf1dc'}"/>`).join('')).join('')}</g></svg>`,
    how: 'تطلع ١٦ كلمة مخلوطة، ومخبي فيها <b>٤ مجموعات</b> (مثلاً: «عواصم عربية» أو «أشياء بالمطبخ»). اختر ٤ كلمات تحس يجمعها شي واحد واضغط «تأكيد». عن بعد: كل واحد يحل بجواله، كل مجموعة = <b>نقطة</b>، وأول ٣ يخلصون ياخذون <b>+٣، +٢، +١</b>. لك ٤ غلطات بس! بجهاز واحد: بالدور، اللي يلقى مجموعة ياخذ نقطة ويكمّل، واللي يغلط يروح الدور لغيره.',
    sides: { kind: 'players', min: 1, max: 20, def: 3, minOnline: 2 },
    unit: 'لغز',
    settings: [
      { id: 'rounds', label: 'عدد الألغاز', type: 'seg', opts: [[1, '١'], [3, '٣'], [5, '٥']], def: 3 },
      { id: 'time', label: 'وقت اللغز (عن بعد)', type: 'seg', opts: [[120, 'دقيقتين'], [180, '٣ دقائق'], [300, '٥ دقائق']], def: 180 }
    ],
    async preload() { bank = bank || (await loadData('quads')).filter(x => x && x[2]?.length >= 4); },
    bankLeft() { return bank ? Fresh.left('quads', bank, x => x[1]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      const S = { sides, local: !online, round: 1, rounds: st.rounds || 3, time: st.time || 180, start: 0, salt: Kit.salt() };
      newRound(S); return S;
    },
    pub(S) {
      if (S.ph !== 'play' || S.local) return S;
      return { ...S, sol: null, gn: null, px: Kit.px(S, side => S.pg[side].f.map(g => [S.gn[g], S.sol.map((x, i) => x === g ? i : -1).filter(i => i >= 0)])) };
    },
    tick(S, now) { if (S.ph === 'play' && S.end && now > S.end) { endRound(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      switch (a.k) {
        case 'try': {
          if (S.ph !== 'play') return;
          const r = solveCheck(S, a.w); if (!r) return;
          if (S.local) {
            if (!host || a.w.some(i => S.lf.includes(S.sol[i]))) return;
            if (r.ok) { S.lf.push(r.g); S.sides[S.turn].s++; S.near = 0; autoLast(S.lf); if (S.lf.length >= 4) endRound(S); }
            else { S.lm++; S.near = r.near ? 1 : 0; S.turn = (S.turn + 1) % S.sides.length; }
            return;
          }
          const P = S.pg[me]; if (!P || P.f.length >= 4 || P.m >= MAXM || a.w.some(i => P.f.includes(S.sol[i]))) return;
          if (r.ok) { P.f.push(r.g); S.sides[me].s++; P.near = 0; if (P.f.length === 3) { autoLast(P.f); S.sides[me].s++; } if (P.f.length >= 4) S.fin.push(me); }
          else { P.m++; P.near = r.near ? 1 : 0; }
          if (S.sides.every((_, i) => S.pg[i].f.length >= 4 || S.pg[i].m >= MAXM)) endRound(S);
          break;
        }
        case 'pass': if (S.local && host && S.ph === 'play') { S.turn = (S.turn + 1) % S.sides.length; S.near = 0; } break;
        case 'end': if (host && S.ph === 'play') endRound(S); break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; S.start++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.local && S.ph === 'play' ? S.turn : undefined });
      if (S.ph === 'over') return out + Kit.over(S, 'أذكى واحد!');
      const COL = ['#ffc93c', '#25c2a6', '#3db8ff', '#c3a6ff'];
      out += `<p class="center mut" style="margin:0 0 6px">اللغز ${toAr(S.round)} من ${toAr(S.rounds)}</p>`;
      if (S.ph === 'play' && S.end) out += App.timer(S.end, S.time * 1000);
      const me = ctx.local ? null : App.mySide(), rk = S.salt + S.round;
      if (App._qk !== rk) { App._qk = rk; App._qs = []; }
      let found = [], mist = 0, near = 0, done = false;
      if (S.ph === 'res') found = [0, 1, 2, 3].map(g => [S.gn[g], S.sol.map((x, i) => x === g ? i : -1).filter(i => i >= 0)]);
      else if (ctx.local) { found = S.lf.map(g => [S.gn[g], S.sol.map((x, i) => x === g ? i : -1).filter(i => i >= 0)]); mist = S.lm; near = S.near; }
      else if (me != null) { found = (ctx.host ? S.pg[me].f.map(g => [S.gn[g], S.sol.map((x, i) => x === g ? i : -1).filter(i => i >= 0)]) : Kit.mine(S, () => null)) || []; const P = S.pg[me]; mist = P.m; near = P.near; done = P.f.length >= 4 || P.m >= MAXM; }
      const used = new Set(found.flatMap(f => f[1]));
      if (S.local && S.ph === 'play') out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 8px">دور <span style="color:${S.sides[S.turn].c}">${esc(S.sides[S.turn].n)}</span></p>`;
      out += found.map(([n, ids], k) => `<div class="panel" style="background:${COL[k % 4]};color:#17131f;padding:8px 12px;margin-bottom:6px;text-align:center"><b style="font-size:18px">${esc(n)}</b><div style="font-size:15px">${ids.map(i => esc(S.tiles[i])).join('، ')}</div></div>`).join('');
      if (S.ph === 'play' && !done && (ctx.local ? ctx.host : me != null)) {
        const sel = App._qs || [];
        const rest = S.tiles.map((w, i) => i).filter(i => !used.has(i));
        out += `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${rest.map(i => `<button type="button" class="btn ${sel.includes(i) ? '' : 'w'}" style="min-height:62px;padding:4px;font-size:${S.tiles[i].length > 7 ? 14 : 17}px;white-space:normal;line-height:1.2;${sel.includes(i) ? 'background:#5b4b8a;color:#fff' : ''}" data-ui="qsel" data-i="${i}">${esc(S.tiles[i])}</button>`).join('')}</div>`;
        out += `<div class="row" style="justify-content:center;gap:10px;margin-top:10px"><span class="mut">الغلطات: ${'●'.repeat(Math.max(0, MAXM - mist))}${'○'.repeat(Math.min(MAXM, mist))}</span></div>`;
        if (near) out += `<p class="center" style="margin:4px 0 0;font-weight:800;color:#ffc93c">قريب! ٣ من ٤ صح 👀</p>`;
        out += `<div class="mid"><button class="btn g" ${sel.length === 4 ? '' : 'disabled'} data-ui="qtry">تأكيد (${toAr(sel.length)}/٤)</button><button class="btn s w" data-ui="qclr">مسح الاختيار</button>${ctx.local ? `<button class="btn s k" data-act='{"k":"pass"}'>مرّر الدور</button>` : ''}</div>`;
      } else if (S.ph === 'play' && done) out += `<div class="okbox" style="justify-content:center;margin-top:10px">${S.pg[me].f.length >= 4 ? '✓ خلّصتها كلها! 🎉' : 'خلصت غلطاتك 😅'} ننتظر الباقين</div>`;
      if (S.ph === 'play' && !ctx.local) out += `<p class="center mut small" style="margin:8px 0 0">${S.sides.map((s, i) => `${esc(s.n)} ${toAr(S.pg[i].f.length)}/٤${S.pg[i].m >= MAXM ? ' ✗' : ''}`).join(' · ')}</p>`;
      if (S.ph === 'play') return out + Kit.hostBtn(ctx, `<button class="btn s k" data-act='{"k":"end"}'>إنهاء اللغز وكشف الحل</button>`);
      if (!S.local && S.fin.length) out += `<p class="center small" style="margin:8px 0 0">أسرع اللي خلصوا: ${S.fin.slice(0, 3).map((s, k) => `${esc(S.sides[s].n)} +${toAr(3 - k)}`).join(' · ')}</p>`;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'اللغز التالي ←'}</button>`);
    },
    ui: {
      qsel(el) { const i = +el.dataset.i, s = App._qs || []; App._qs = s.includes(i) ? s.filter(x => x !== i) : s.length < 4 ? [...s, i] : s; App.render(); },
      qclr() { App._qs = []; App.render(); },
      qtry() { const w = App._qs || []; if (w.length !== 4) return; App._qs = []; App.act({ k: 'try', w }); App.render(); }
    }
  });
})();
