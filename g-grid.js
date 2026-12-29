/* الشبكة — قائد كل فريق يشوف أي كلمات لفريقه، ويعطي تلميحة بكلمة ورقم، وفريقه يختار */
(() => {
  let words = null;
  const N = 20, NEU = 2, BOMB = 3;
  async function load() {
    if (words) return;
    const [o, t] = await Promise.all([loadData('outsider'), loadData('taboo')]);
    words = [...new Set([...Object.values(o).flat(), ...t.map(x => x[0])])].filter(w => w && w.length <= 10 && !w.includes(' '));
  }
  function deal(S) {
    const ws = Fresh.take('grid', words, N, x => x);
    const st = S.first;
    const key = [...Array(7).fill(st), ...Array(6).fill(1 - st), ...Array(6).fill(NEU), BOMB];
    S.w = ws; S.k = shuffle(key); S.r = Array(N).fill(-1);
    S.turn = st; S.ph = 'clue'; S.clue = null; S.gl = 0; S.win = -1; S.why = ''; S.peek = false; S.log = [];
    S.cap = [0, 1].map(side => {
      if (S.local) return null;
      const mem = Object.entries(S.pl || {}).filter(([, p]) => p.side === side && p.on !== false).sort((a, b) => a[1].ci - b[1].ci).map(([id]) => id);
      return mem.length ? mem[(S.gn || 0) % mem.length] : null;
    });
  }
  const left = (S, side) => S.k.filter((v, i) => v === side && S.r[i] < 0).length;
  const priv = S => (side, pid) => pid === S.cap[side] ? S.k : null;
  function endTurn(S) { S.turn = 1 - S.turn; S.ph = 'clue'; S.clue = null; S.gl = 0; }
  function finish(S, w, why) { S.win = w; S.why = why; S.ph = 'over'; S.sides[w].s++; S.r = S.k.slice(); }
  App.register({
    id: 'grid', title: 'الشبكة', color: '#ff6b6b', ai: false,
    desc: 'فريقين وشبكة كلمات. القائد يعطي تلميحة بكلمة وحدة ورقم، وفريقه يختار كلماته… وانتبهوا من القنبلة!',
    tags: ['٤ لاعبين وأكثر', 'فرق وذكاء'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="8" y="10" width="30" height="24" rx="5" fill="#ff5a4e"/><rect x="45" y="10" width="30" height="24" rx="5" fill="#fbf1dc"/><rect x="82" y="10" width="30" height="24" rx="5" fill="#3db8ff"/><rect x="8" y="43" width="30" height="24" rx="5" fill="#fbf1dc"/><rect x="45" y="43" width="30" height="24" rx="5" fill="#2d2639"/><rect x="82" y="43" width="30" height="24" rx="5" fill="#ff5a4e"/><rect x="8" y="76" width="30" height="24" rx="5" fill="#3db8ff"/><rect x="45" y="76" width="30" height="24" rx="5" fill="#ff5a4e"/><rect x="82" y="76" width="30" height="24" rx="5" fill="#fbf1dc"/></g><text x="60" y="61" text-anchor="middle" font-size="16">💣</text></svg>`,
    how: 'فريقين، ولكل فريق <b>قائد</b>. على الشاشة ٢٠ كلمة: ٧ للفريق اللي يبدأ، ٦ للثاني، ٦ محايدة، و<b>قنبلة وحدة</b>. القادة بس يعرفون لون كل كلمة. القائد يعطي فريقه تلميحة بكلمة وحدة ورقم (مثل «بحر ٢» يعني فيه كلمتين لها علاقة بالبحر). الفريق يختار الكلمات وحدة وحدة: لو طلعت لهم يكملون، ولو طلعت محايدة أو للخصم ينتهي دورهم، ولو طلعت <b>القنبلة يخسرون</b> على طول! أول فريق يكشف كل كلماته يفوز.',
    sides: { kind: 'teams', min: 2, max: 2, def: 2 },
    unit: 'جولة',
    async preload() { await load(); },
    bankLeft() { return words ? Fresh.left('grid', words, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      const S = { sides, local: !online, salt: Kit.salt(), first: 0, gn: 0 };
      S.pl = pl; deal(S);
      return S;
    },
    pub(S) { return S.ph === 'over' ? S : { ...S, k: S.k.map((v, i) => S.r[i] >= 0 ? v : -1), px: Kit.px(S, priv(S)) }; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      const isCap = S.local ? host : (pid === S.cap[S.turn] || (host && !S.cap[S.turn]));
      const isTeam = S.local ? host : (host || (me === S.turn && pid !== S.cap[S.turn]));
      switch (a.k) {
        case 'peek': if (S.local && host) S.peek = !S.peek; break;
        case 'clue': {
          if (S.ph !== 'clue' || !(isCap || host)) return;
          const t = String(a.t || '').trim().slice(0, 24), n = Math.max(0, Math.min(9, +a.n || 0));
          S.clue = { t, n }; S.gl = n ? n + 1 : 99; S.ph = 'guess'; S.peek = false;
          break;
        }
        case 'pick': {
          if (S.ph !== 'guess' || !isTeam || !Number.isInteger(a.i) || S.r[a.i] == null || S.r[a.i] >= 0) return;
          const v = S.k[a.i]; S.r[a.i] = v; S.gl--;
          S.log.unshift([S.turn, S.w[a.i], v]); S.log = S.log.slice(0, 6);
          if (v === BOMB) { finish(S, 1 - S.turn, `${S.sides[S.turn].n} كشفوا القنبلة 💣`); return; }
          if (left(S, 0) === 0) { finish(S, 0, `${S.sides[0].n} كشفوا كل كلماتهم`); return; }
          if (left(S, 1) === 0) { finish(S, 1, `${S.sides[1].n} كشفوا كل كلماتهم`); return; }
          if (v !== S.turn || S.gl <= 0) endTurn(S);
          break;
        }
        case 'pass': if (S.ph === 'guess' && (isTeam || host)) endTurn(S); break;
        case 'again': if (host && S.ph === 'over') { S.first = 1 - S.first; S.gn = (S.gn || 0) + 1; deal(S); } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.ph === 'over' ? undefined : S.turn });
      const T = S.sides[S.turn], me = ctx.local ? null : App.mySide();
      const key = S.ph === 'over' ? S.k : ctx.local ? (S.peek ? S.k : null) : Kit.mine(S, priv(S));
      const amCap = !ctx.local && (App.pid === S.cap[0] || App.pid === S.cap[1]);
      const capName = side => S.cap[side] ? esc(S.pl?.[S.cap[side]]?.n || 'المضيف') : 'المضيف';
      if (S.ph === 'over') out += `<div class="qcard"><div class="q" style="font-size:30px">🏆 فاز ${esc(S.sides[S.win].n)}!</div><div class="meta">${esc(S.why)}</div></div>`;
      else {
        out += `<div class="row" style="gap:8px;justify-content:center;margin-bottom:8px">${[0, 1].map(s => `<span class="pill" style="background:${S.sides[s].c};color:#fff;font-size:16px">${esc(S.sides[s].n)}: باقي ${toAr(left(S, s))}</span>`).join('')}</div>`;
        if (!ctx.local) out += `<p class="center mut small" style="margin:0 0 6px">القادة: ${[0, 1].map(s => `<b style="color:${S.sides[s].c}">${capName(s)}</b>`).join(' و ')}${amCap ? ' · <b>أنت قائد، لا تكشف الألوان!</b>' : ''}</p>`;
        if (S.ph === 'clue') {
          out += `<div class="qcard" style="padding:12px"><div class="q" style="font-size:22px">دور <span style="color:${T.c}">${esc(T.n)}</span>: ${ctx.local ? 'القائد يعطي تلميحة' : `ننتظر تلميحة ${capName(S.turn)}`}</div></div>`;
          const canClue = ctx.local ? ctx.host : (App.pid === S.cap[S.turn] || (ctx.host && !S.cap[S.turn]));
          if (canClue) out += `<form class="row" style="margin-top:8px" data-ui="clue"><input id="grc" class="grow" maxlength="24" autocomplete="off" placeholder="التلميحة (كلمة وحدة)"><select id="grn" style="font-size:18px;border-radius:12px;padding:8px">${[1, 2, 3, 4, 5, 6, 7, 0].map(n => `<option value="${n}">${n ? toAr(n) : '∞'}</option>`).join('')}</select><button class="btn g">أرسل</button></form>
            ${ctx.local ? '' : '<p class="mut small center" style="margin:4px 0 0">أو قلها بصوت واضغط أرسل فاضي</p>'}`;
          if (ctx.local) out += `<div class="mid"><button class="btn s ${S.peek ? 'r' : 'w'}" data-act='{"k":"peek"}'>${S.peek ? 'اخفِ الألوان 🙈' : 'القادة بس: ورّني الألوان 👀'}</button></div>`;
        } else if (S.ph === 'guess') {
          out += `<div class="qcard" style="padding:12px"><div class="meta">تلميحة ${esc(T.n)}</div><div class="q" style="font-size:30px">${S.clue.t ? esc(S.clue.t) : '🗣️'} ${S.clue.n ? toAr(S.clue.n) : '∞'}</div><div class="meta">باقي لكم ${S.gl >= 99 ? 'اختيارات مفتوحة' : toAr(S.gl) + ' اختيار'}</div></div>`;
        }
      }
      const canPick = S.ph === 'guess' && (ctx.local ? ctx.host : (ctx.host || (me === S.turn && App.pid !== S.cap[S.turn])));
      const col = v => v === BOMB ? '#17131f' : v === NEU ? '#cfc3b0' : S.sides[v].c;
      out += `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px">${S.w.map((w, i) => {
        const r = S.r[i], kv = key ? key[i] : -1, shown = r >= 0;
        const bg = shown ? col(r) : '#fbf1dc', fg = shown && r !== NEU ? '#fff' : '#17131f';
        const ring = !shown && kv >= 0 ? `box-shadow:inset 0 0 0 4px ${col(kv)};` : '';
        return `<button type="button" class="btn" style="background:${bg};color:${fg};${ring}min-height:56px;padding:4px;font-size:${w.length > 6 ? 14 : 17}px;white-space:normal;line-height:1.2;opacity:${shown ? .92 : 1}" ${canPick && !shown ? `data-act='{"k":"pick","i":${i}}'` : 'disabled'}>${r === BOMB || (!shown && kv === BOMB) ? '💣 ' : ''}${esc(w)}</button>`;
      }).join('')}</div>`;
      if (S.ph === 'guess' && (canPick || ctx.host)) out += `<div class="mid"><button class="btn s k" data-act='{"k":"pass"}'>خلّصنا، الدور للخصم</button></div>`;
      if (S.log.length && S.ph !== 'over') out += `<p class="center mut small" style="margin:8px 0 0">${S.log.map(([s, w, v]) => `${esc(S.sides[s].n)} اختاروا «${esc(w)}» ${v === s ? '✓' : v === BOMB ? '💣' : '✗'}`).join(' · ')}</p>`;
      if (S.ph === 'over') out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"again"}'>جولة جديدة بكلمات جديدة</button>`);
      return out;
    },
    ui: { clue() { const t = App.take('grc'), n = +(document.getElementById('grn')?.value || 0); App.act({ k: 'clue', t, n }); } }
  });
})();
