/* مثّلها — واحد يمثّل بدون ولا كلمة، وفريقه يخمّن قبل ما يخلص الوقت */
(() => {
  let bank = null, flat = null;
  async function load() {
    if (flat) return;
    bank = await loadData('act');
    flat = Object.entries(bank).flatMap(([c, ws]) => ws.map(w => [c, w]));
  }
  function nextCard(S) {
    const P = App.bank.act;
    if (P.i >= P.cs.length) P.cs = [...P.cs, ...Fresh.take('act', flat, 30, x => x[1])];
    S.card = P.cs[P.i++]; S.cat = S.card[0];
  }
  /* الكلمة يشوفها اللي يمثّل والفرق الثانية، وفريقه لا */
  const priv = S => (side, pid) => pid === S.actor || side !== S.turn ? S.card : null;
  /* اللي يمثّل أونلاين: لاعبين الفريق بالدور */
  function pickActor(S) {
    if (S.local) { S.actor = null; return; }
    const mem = Object.entries(S.pl || {}).filter(([, p]) => p.side === S.turn && p.on !== false).sort((a, b) => a[1].ci - b[1].ci).map(([id]) => id);
    S.actor = mem.length ? mem[(S.ai[S.turn] || 0) % mem.length] : 'H';
  }

  App.register({
    id: 'act', title: 'مثّلها', color: '#14967f', cls: 'pur', ai: false,
    desc: 'مثّل الكلمة لفريقك بدون ولا كلمة: أفلام، مهن، حيوانات، ومواقف تضحك.',
    tags: ['٤ لاعبين وأكثر', 'فرق وتمثيل'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><circle cx="60" cy="26" r="16" fill="#fbf1dc"/><path d="M60 42v34M60 76l-16 26M60 76l16 26M60 52L34 34M60 52l28-22" fill="none" stroke-linecap="round" stroke-width="6"/></g><path d="M88 12l10-6M94 24l12 0" stroke="#ffc93c" stroke-width="5" stroke-linecap="round"/><rect x="50" y="22" width="20" height="6" rx="3" fill="#ff5a4e"/></svg>`,
    how: 'تنقسمون فرق. كل دور واحد من الفريق ياخذ الجوال ويشوف كلمة (فيلم، مهنة، حيوان، موقف…) ويمثّلها <b>بدون ولا كلمة ولا صوت</b>، وفريقه يخمّن قبل ما يخلص الوقت. كل كلمة يعرفونها <b>+١</b> للفريق، وتقدر تتخطى الصعبة. الفرق الثانية تشوف الكلمة عشان تتأكد إنه ما غش 😄',
    sides: { kind: 'teams', min: 2, max: 4, def: 2 },
    unit: 'كلمة',
    settings: [
      { id: 'time', label: 'وقت الدور', type: 'seg', opts: [[60, 'دقيقة'], [90, 'دقيقة ونص'], [120, 'دقيقتين']], def: 60 },
      { id: 'laps', label: 'كم دور لكل فريق', type: 'seg', opts: [[2, '٢'], [3, '٣'], [4, '٤']], def: 3 }
    ],
    async preload() { await load(); },
    bankLeft() { return flat ? Fresh.left('act', flat, x => x[1]) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      App.bank.act = { cs: Fresh.take('act', flat, 40, x => x[1]), i: 0 };
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps, time: st.time, ph: 'ready', got: [], ai: {}, salt: Kit.salt(), end: 0 };
      S.pl = pl; pickActor(S);
      nextCard(S);
      return S;
    },
    pub(S) {
      if (S.ph !== 'play' && S.ph !== 'ready') return S;
      return { ...S, card: null, px: Kit.px(S, priv(S)) };
    },
    tick(S, now) { if (S.ph === 'play' && now > S.end) { S.ph = 'sum'; S.end = 0; return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', isA = S.local ? host : (pid === S.actor || host);
      switch (a.k) {
        case 'go': if (S.ph === 'ready' && isA) { if (!S.local && !S.actor) pickActor(S); S.ph = 'play'; S.end = Date.now() + S.time * 1000; S.got = []; } break;
        case 'hit': if (S.ph === 'play' && isA) { S.sides[S.turn].s++; S.got.push([S.card[1], 1]); nextCard(S); } break;
        case 'skip': if (S.ph === 'play' && isA) { S.got.push([S.card[1], 0]); nextCard(S); } break;
        case 'next': if (host && S.ph === 'sum') {
          S.ai[S.turn] = (S.ai[S.turn] || 0) + 1;
          S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          if (S.lap > S.laps) S.ph = 'over'; else { S.ph = 'ready'; pickActor(S); }
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.turn });
      if (S.ph === 'over') return out + Kit.over(S, 'نجوم التمثيل!');
      const T = S.sides[S.turn], me = ctx.local ? null : App.mySide();
      const amA = ctx.local || App.pid === S.actor;
      const an = S.local ? 'واحد منكم' : S.actor === App.pid ? 'أنت' : esc(S.pl?.[S.actor]?.n || 'المضيف');
      out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 10px">دور <span style="color:${T.c}">${esc(T.n)}</span> · ${toAr(S.lap)} من ${toAr(S.laps)} · يمثّل: ${an}</p>`;
      if (S.ph === 'ready') {
        out += `<div class="qcard"><div class="q">${ctx.local ? `عطوا الجوال لواحد من ${esc(T.n)} يمثّل، ومحد من فريقه يشوف الشاشة` : amA ? 'دورك تمثّل! 🎭 جاهز؟' : `${an} بيمثّل، و${esc(T.n)} يخمّنون`}</div><p style="margin:6px 0 0">ممنوع الكلام والأصوات والإشارة للحروف. التمثيل بس!</p></div>`;
        if (amA || ctx.host) out += `<div class="mid"><button class="btn g" style="font-size:22px" data-act='{"k":"go"}'>ابدأ الوقت</button></div>`;
        return out;
      }
      if (S.ph === 'play') {
        out += App.timer(S.end, S.time * 1000);
        const card = ctx.local ? S.card : Kit.mine(S, priv(S));
        if (card && (amA || me !== S.turn)) {
          out += `<div class="qcard" style="padding:0;overflow:hidden"><div style="background:#14967f;color:#fff;padding:8px;font-weight:800">${esc(card[0])}</div><div style="padding:22px;font-family:var(--t);font-size:44px;line-height:1.3">${esc(card[1])}</div></div>`;
          if (!amA) out += `<p class="center mut">${an} يمثّلها لفريقه… تأكدوا إنه ما يتكلم 👀</p>`;
        } else out += `<div class="qcard"><div class="meta">التصنيف: ${esc(S.cat)}</div><div class="q" style="font-size:34px">خمّنوا! 🎭</div><p style="margin:6px 0 0">قولوا تخميناتكم بصوت عالي</p></div>`;
        if (amA || ctx.host) out += `<div class="mid"><button class="btn g" style="font-size:20px;min-height:58px" data-act='{"k":"hit"}'>✓ عرفوها</button><button class="btn s k" data-act='{"k":"skip"}'>تخطي</button></div>`;
        out += `<p class="center mut small">عرفتوا ${toAr(S.got.filter(g => g[1]).length)} بهالدور</p>`;
        return out;
      }
      const ok = S.got.filter(g => g[1]).length;
      out += `<div class="qcard"><div class="q">خلص الوقت! ${esc(T.n)} عرفوا ${toAr(ok)}</div><div class="mid">${S.got.map(([w, r]) => `<span class="pill" style="background:${r ? '#25c2a6' : '#cfc3b0'};color:#17131f">${esc(w)}</span>`).join('')}</div></div>`;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>الدور التالي ←</button>`);
    }
  });
})();
