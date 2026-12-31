/* اكتفيت؟ — النرد ينرمي والمجموع يكبر. كل واحد يقرر: يكمّل، ولا يكتفي وياخذ المجموع. الدبل بعد أول رمية يحرق اللي باقين */
(() => {
  let seen = -1;
  const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const die = (n, hot) => `<div style="width:84px;height:84px;border-radius:18px;background:${hot ? '#ff5a4e' : '#fffdf7'};border:4px solid #0d0a12;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:10px;gap:2px;box-shadow:0 5px 0 #0d0a12">${Array.from({ length: 9 }, (_, i) => `<span style="display:block;border-radius:50%;margin:3px;background:${PIP[n]?.includes(i) ? (hot ? '#fff' : '#17131f') : 'transparent'}"></span>`).join('')}</div>`;
  function roll(S) {
    const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6);
    S.d = [a, b]; S.rolls++; S.rk++;
    if (S.rolls > 1 && a === b) { S.lost = [...S.in]; S.in = []; S.bust = true; S.ph = 'rend'; S.end = 0; S.add = 0; return; }
    S.add = S.rolls === 1 && a === b ? 2 * (a + b) : a + b;
    S.pot += S.add; S.ph = 'dec'; S.dec = {};
    S.end = S.local ? 0 : Date.now() + S.dt * 1000;
  }
  function newRound(S) { S.pot = 0; S.rolls = 0; S.in = S.sides.map((_, i) => i); S.bank = {}; S.lost = []; S.bust = false; S.dec = {}; roll(S); }
  function after(S) { if (!S.in.length) { S.ph = 'rend'; S.end = 0; } else roll(S); }
  App.register({
    id: 'dice', title: 'اكتفيت؟', color: '#f6a13a', ai: false,
    desc: 'النرد ينرمي والمجموع يكبر: تكمّل وتطمع، ولا تكتفي وتاخذ اللي جمعته؟ الدبل يحرق اللي طمعوا!',
    tags: ['٢ وأكثر', 'حظ وحماس'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="10" y="30" width="50" height="50" rx="10" fill="#fffdf7" transform="rotate(-12 35 55)"/><rect x="60" y="22" width="50" height="50" rx="10" fill="#ff5a4e" transform="rotate(10 85 47)"/></g><g fill="#0d0a12"><circle cx="26" cy="48" r="5"/><circle cx="44" cy="62" r="5"/></g><g fill="#fff"><circle cx="76" cy="36" r="5"/><circle cx="86" cy="48" r="5"/><circle cx="96" cy="60" r="5"/></g></svg>`,
    how: 'كل جولة: النرد ينرمي ورقمه ينضاف للمجموع. بعد كل رمية، كل واحد باقي يختار: <b>يكمّل</b>، أو <b>يكتفي</b> وياخذ المجموع الحالي نقاط له. لكن لو طلع <b>دبل</b> (نفس الرقم بالنردين) بعد أول رمية، كل اللي ما اكتفوا يطلعون بصفر! أول رمية آمنة، ولو طلعت دبل ينضاف ضعفها. اللي يجمع أكثر بعد كل الجولات يفوز.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'جولة',
    settings: [
      { id: 'rounds', label: 'عدد الجولات', type: 'seg', opts: [[3, '٣'], [5, '٥'], [7, '٧']], def: 5 },
      { id: 'dt', label: 'وقت القرار (عن بعد)', type: 'seg', opts: [[5, '٥ ث'], [8, '٨ ث'], [12, '١٢ ث']], def: 8 }
    ],
    async start(st, sides, pl, { online }) {
      const S = { sides, local: !online, round: 1, rounds: st.rounds || 5, dt: st.dt || 8, rk: 0 };
      newRound(S); return S;
    },
    pub(S) { return S; },
    tick(S, now) { if (S.ph === 'dec' && S.end && now > S.end) { after(S); return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid);
      switch (a.k) {
        case 'stop': {
          const i = S.local ? (host ? a.t : null) : me;
          if (S.ph !== 'dec' || !S.in.includes(i)) return;
          S.in = S.in.filter(x => x !== i); S.bank[i] = S.pot; S.sides[i].s += S.pot; delete S.dec[i];
          if (!S.in.length || (!S.local && S.in.every(x => S.dec[x]))) after(S);
          break;
        }
        case 'go': if (!S.local && S.ph === 'dec' && S.in.includes(me)) { S.dec[me] = 1; if (S.in.every(x => S.dec[x])) after(S); } break;
        case 'roll': if (host && S.ph === 'dec') after(S); break;
        case 'next': if (host && S.ph === 'rend') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      if (S.rk !== seen) { if (seen !== -1) Kit.sfx(S.bust && S.ph === 'rend' ? 'boom' : 'tick'); seen = S.rk; }
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'عرف متى يوقف!');
      const me = ctx.local ? null : App.mySide();
      const hot = S.bust && S.ph === 'rend';
      out += `<p class="center mut" style="margin:0">الجولة ${toAr(S.round)} من ${toAr(S.rounds)} · الرمية ${toAr(S.rolls)}${S.rolls === 1 ? ' (آمنة)' : ''}</p>`;
      out += `<div class="mid" style="gap:18px;margin:12px 0">${die(S.d[0], hot)}${die(S.d[1], hot)}</div>`;
      out += hot ? `<div class="qcard" style="background:#ff5a4e;color:#fff"><div class="q" style="font-size:30px;color:#fff">دبل! 🔥 احترقوا</div><div class="meta" style="color:#fff">${S.lost.length ? Kit.names(S, S.lost) + ' طلعوا بصفر' : 'محد كان باقي'}</div></div>`
        : `<div class="qcard" style="padding:12px"><div class="meta">المجموع</div><div class="q" style="font-size:52px;font-family:var(--t)">${toAr(S.pot)}</div><div class="meta">${S.ph === 'dec' ? `+${toAr(S.add)}${S.rolls === 1 && S.d[0] === S.d[1] ? ' (دبل أول رمية، انضاف ضعفه!)' : ''}` : 'خلصت الجولة'}</div></div>`;
      if (S.ph === 'dec' && S.end) out += App.timer(S.end, S.dt * 1000);
      out += `<div class="mid" style="margin-top:10px">${S.sides.map((s, i) => {
        const st = i in S.bank ? `✓ ${toAr(S.bank[i])}` : S.lost.includes(i) ? '🔥 ٠' : S.dec[i] ? '🎲 يكمّل' : '🎲';
        return `<span class="pill" style="background:${i in S.bank ? s.c : S.lost.includes(i) ? '#4a4057' : '#2d2639'};color:#fff;border:2px solid ${s.c}">${esc(s.n)} ${st}</span>`;
      }).join('')}</div>`;
      if (S.ph === 'dec') {
        if (ctx.local) {
          out += `<p class="center" style="font-weight:800;margin:12px 0 0">مين يبي يكتفي بـ ${toAr(S.pot)}؟</p>` + Kit.who(S, S.in, { k: 'stop' });
          out += `<div class="mid"><button class="btn g" style="font-size:22px;min-height:58px" data-act='{"k":"roll"}'>🎲 ارمِ للباقين</button></div>`;
        } else if (me != null && S.in.includes(me)) {
          out += `<div class="mid" style="margin-top:12px"><button class="btn g" style="font-size:22px;min-height:60px" data-act='{"k":"stop"}'>اكتفيت بـ ${toAr(S.pot)} ✋</button><button class="btn ${S.dec[me] ? '' : 'w'}" style="font-size:20px;min-height:60px" data-act='{"k":"go"}'>${S.dec[me] ? 'بكمّل ✓' : 'أكمّل 🎲'}</button></div>`;
        } else if (me != null) out += `<p class="center mut" style="margin-top:12px">${me in S.bank ? `اكتفيت بـ ${toAr(S.bank[me])}. تفرّج على الطمّاعين 😏` : 'تفرّج…'}</p>`;
        if (!ctx.local && ctx.host) out += `<div class="mid"><button class="btn s k" data-act='{"k":"roll"}'>ارمِ الحين</button></div>`;
        return out;
      }
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'الجولة التالية ←'}</button>`);
    }
  });
})();
