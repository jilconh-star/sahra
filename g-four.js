/* أربعة بصف — لوحة ٧×٦، كل طرف ينزّل قطعته بعمود، وأول واحد يصفّ أربع (أفقي، عمودي أو مائل) ياخذ الجولة */
(() => {
  const W = 7, H = 6;
  function line(b, ch) {
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? null : b[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (b[y * W + x] !== ch) continue;
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const cells = [0, 1, 2, 3].map(k => [x + dx * k, y + dy * k]);
        if (cells.every(([cx, cy]) => at(cx, cy) === ch)) return cells.map(([cx, cy]) => cy * W + cx);
      }
    }
    return null;
  }
  function fresh(S) { S.b = '.'.repeat(W * H); S.last = -1; S.w = null; S.win = null; S.ph = 'play'; S.turn = S.first; }
  App.register({
    id: 'four', title: 'أربعة بصف', color: '#ffd166', ai: false,
    desc: 'لاعبين أو فريقين: نزّلوا قطعكم بالدور، وأول واحد يصفّ أربع ورا بعض يفوز. سهلة وتحمّس!',
    tags: ['لاعبين أو فريقين', 'تفكير'],
    icon: `<svg viewBox="0 0 120 110"><rect x="12" y="10" width="96" height="88" rx="12" fill="#2f5bd8" stroke="#0d0a12" stroke-width="4"/><g stroke="#0d0a12" stroke-width="3">${[0, 1, 2].map(r => [0, 1, 2, 3].map(c => `<circle cx="${30 + c * 20}" cy="${34 + r * 24}" r="8" fill="${(r === 2 && c < 3) || (r === 1 && c === 1) ? '#ff5a4e' : (r === 2 && c === 3) || (r === 1 && c === 2) ? '#ffc93c' : '#fffdf7'}"/>`).join('')).join('')}</g></svg>`,
    how: 'لوحة فيها ٧ أعمدة. بالدور، كل طرف يختار عمود وتنزل قطعته لتحت. أول واحد يصفّ <b>أربع قطع ورا بعض</b> (أفقي أو عمودي أو مائل) ياخذ الجولة. تنلعب بين شخصين، أو فريقين يتشاورون.',
    sides: { kind: 'teams', min: 2, max: 2, def: 2 },
    unit: 'جولة',
    settings: [{ id: 'to', label: 'اللي يوصل أول', type: 'seg', opts: [[1, 'جولة'], [2, 'جولتين'], [3, '٣ جولات'], [5, '٥ جولات']], def: 3 }],
    async start(st, sides, pl, { online }) { const S = { sides, local: !online, first: 0, to: st.to || 3 }; fresh(S); return S; },
    pub(S) { return S; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      const can = S.local ? host : me === S.turn;
      switch (a.k) {
        case 'drop': {
          if (S.ph !== 'play' || !can || !Number.isInteger(a.c) || a.c < 0 || a.c >= W) return;
          let y = H - 1; while (y >= 0 && S.b[y * W + a.c] !== '.') y--;
          if (y < 0) return;
          const i = y * W + a.c, ch = 'AB'[S.turn];
          S.b = S.b.slice(0, i) + ch + S.b.slice(i + 1); S.last = i;
          const w = line(S.b, ch);
          if (w) { S.w = w; S.win = S.turn; S.sides[S.turn].s++; S.ph = S.sides[S.turn].s >= S.to ? 'over' : 'won'; }
          else if (!S.b.includes('.')) { S.win = -1; S.ph = 'won'; }
          else S.turn = 1 - S.turn;
          break;
        }
        case 'again': if (host && S.ph === 'won') { S.first = 1 - S.first; fresh(S); } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.ph === 'play' ? S.turn : undefined });
      const me = ctx.local ? null : App.mySide(), T = S.sides[S.turn];
      const my = ctx.local ? ctx.host : me === S.turn;
      const C = [S.sides[0].c, S.sides[1].c];
      if (S.ph === 'play') out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 8px">${my && !ctx.local ? `<span style="color:${T.c}">دورك!</span> اختر عمود` : `دور <span style="color:${T.c}">${esc(T.n)}</span>`} <span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${T.c};border:2px solid #0d0a12;vertical-align:middle"></span></p>`;
      else if (S.win === -1) out += `<p class="center" style="font-weight:800;font-size:22px;margin:0 0 8px">تعادل! اللوحة امتلت 🤝</p>`;
      else out += `<p class="center" style="font-weight:800;font-size:22px;margin:0 0 8px">🎉 <span style="color:${S.sides[S.win].c}">${esc(S.sides[S.win].n)}</span> صفّ أربعة!</p>`;
      out += `<div style="display:flex;gap:6px;justify-content:center;background:#2f5bd8;padding:10px;border-radius:18px;border:3px solid #0d0a12;max-width:460px;margin:0 auto;direction:ltr">${Array.from({ length: W }, (_, x) => {
        const full = S.b[x] !== '.', on = S.ph === 'play' && my && !full;
        return `<button type="button" ${on ? `data-act='{"k":"drop","c":${x}}'` : 'disabled'} aria-label="عمود ${x + 1}" style="flex:1;display:flex;flex-direction:column;gap:6px;background:none;border:0;padding:0;cursor:${on ? 'pointer' : 'default'}">${Array.from({ length: H }, (_, y) => {
          const i = y * W + x, v = S.b[i], wn = S.w?.includes(i);
          return `<span style="display:block;width:100%;aspect-ratio:1;border-radius:50%;background:${v === '.' ? '#fffdf7' : C['AB'.indexOf(v)]};border:3px solid ${wn ? '#ffc93c' : '#0d0a12'};${i === S.last ? 'box-shadow:inset 0 0 0 4px rgba(255,255,255,.55);' : ''}${wn ? 'transform:scale(1.1);' : ''}"></span>`;
        }).join('')}</button>`;
      }).join('')}</div>`;
      if (S.ph === 'over') return out + Kit.over(S, 'فاز بالتحدي!');
      if (S.ph === 'won') out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"again"}'>جولة ثانية ←</button>`);
      else out += `<p class="center mut small" style="margin:10px 0 0">اللي يوصل ${toAr(S.to)} ${S.to === 1 ? 'جولة' : 'جولات'} أول يفوز</p>`;
      return out;
    }
  });
})();
