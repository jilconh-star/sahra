/* مين أنا؟ — الجوال على جبينك (أو عن بعد ما تشوف الكلمة)، والباقين يجاوبون أسئلتك بإيه أو لا */
(() => {
  let flat = null;
  async function load() {
    if (flat) return;
    const [w, a] = await Promise.all([loadData('who'), loadData('act')]);
    const all = { ...w };
    ['حيوانات', 'مهن', 'أشياء', 'أماكن'].forEach(c => { if (a[c]) all[c] = [...new Set([...(all[c] || []), ...a[c]])]; });
    flat = Object.entries(all).flatMap(([c, ws]) => ws.map(x => [c, x]));
  }
  function nextCard(S) {
    const P = App.bank.who;
    if (P.i >= P.cs.length) P.cs = [...P.cs, ...Fresh.take('who', flat, 30, x => x[1])];
    S.card = P.cs[P.i++];
  }
  const priv = S => (side) => side !== S.turn ? S.card : null;
  App.register({
    id: 'who', title: 'مين أنا؟', color: '#ff9f43', ai: false,
    desc: 'تحط الجوال على جبينك والكل يشوف الكلمة إلا أنت. اسألهم «إيه أو لا» لين تعرف مين أنت!',
    tags: ['٣ لاعبين وأكثر', 'أسئلة وضحك'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><circle cx="60" cy="66" r="30" fill="#fbf1dc"/><rect x="36" y="6" width="48" height="34" rx="8" fill="#ffc93c"/></g><text x="60" y="32" text-anchor="middle" font-size="22" font-weight="900" fill="#0d0a12">؟</text><g fill="#0d0a12"><circle cx="50" cy="64" r="4"/><circle cx="70" cy="64" r="4"/></g><path d="M50 80q10 6 20 0" stroke="#0d0a12" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
    how: 'بالدور: واحد يصير «المخمّن». على جهاز واحد يحط الجوال على جبينه والشاشة للباقين. وعن بعد، الكل يشوف الكلمة بجواله إلا المخمّن. المخمّن يسأل أسئلة جوابها <b>إيه أو لا</b> (مثل «أنا حيوان؟»، «أعيش بالبحر؟») لين يعرف. كل كلمة يعرفها قبل ما يخلص الوقت = <b>نقطة</b>، ويقدر يتخطى.',
    sides: { kind: 'players', min: 3, max: 12, def: 4, minOnline: 3 },
    unit: 'كلمة',
    settings: [
      { id: 'time', label: 'وقت كل دور', type: 'seg', opts: [[60, 'دقيقة'], [90, 'دقيقة ونص'], [120, 'دقيقتين']], def: 90 },
      { id: 'laps', label: 'كم مرة يخمّن كل لاعب', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين'], [3, '٣ مرات']], def: 1 }
    ],
    async preload() { await load(); },
    bankLeft() { return flat ? Fresh.left('who', flat, x => x[1]) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      App.bank.who = { cs: Fresh.take('who', flat, 40, x => x[1]), i: 0 };
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps, time: st.time, ph: 'ready', got: [], salt: Kit.salt(), end: 0 };
      nextCard(S);
      return S;
    },
    pub(S) { return S.ph === 'play' || S.ph === 'ready' ? { ...S, card: null, px: Kit.px(S, priv(S)) } : S; },
    tick(S, now) { if (S.ph === 'play' && now > S.end) { S.ph = 'sum'; S.end = 0; return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = S.local ? null : App.sideOf(S, pid), can = S.local ? host : (host || me != null);
      switch (a.k) {
        case 'go': if (S.ph === 'ready' && can) { S.ph = 'play'; S.end = Date.now() + S.time * 1000; S.got = []; } break;
        case 'hit': if (S.ph === 'play' && can) { S.sides[S.turn].s++; S.got.push([S.card[1], 1]); nextCard(S); } break;
        case 'skip': if (S.ph === 'play' && can) { S.got.push([S.card[1], 0]); nextCard(S); } break;
        case 'next': if (host && S.ph === 'sum') {
          S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          if (S.lap > S.laps) S.ph = 'over'; else { S.ph = 'ready'; nextCard(S); }
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.turn });
      if (S.ph === 'over') return out + Kit.over(S, 'يعرف نفسه زين!');
      const T = S.sides[S.turn], me = ctx.local ? null : App.mySide(), amG = !ctx.local && me === S.turn;
      out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 10px">المخمّن: <span style="color:${T.c}">${esc(T.n)}</span>${S.laps > 1 ? ` · ${toAr(S.lap)} من ${toAr(S.laps)}` : ''}</p>`;
      if (S.ph === 'ready') {
        out += `<div class="qcard"><div class="q">${ctx.local ? `${esc(T.n)}، خذ الجوال وحطه على جبينك والشاشة للباقين 📱` : amG ? 'دورك تخمّن! الكل بيشوف الكلمة إلا أنت 🙈' : `${esc(T.n)} بيخمّن. جاوبوا أسئلته بإيه أو لا بس`}</div><p style="margin:6px 0 0">الأسئلة لازم جوابها «إيه» أو «لا». ممنوع تقولون الكلمة!</p></div>`;
        out += `<div class="mid"><button class="btn g" style="font-size:22px" data-act='{"k":"go"}'>ابدأ الوقت</button></div>`;
        return out;
      }
      if (S.ph === 'play') {
        out += App.timer(S.end, S.time * 1000);
        const card = ctx.local ? S.card : Kit.mine(S, priv(S));
        if (card && !amG) out += `<div class="qcard" style="padding:0;overflow:hidden"><div style="background:#ff9f43;color:#17131f;padding:8px;font-weight:800">${esc(card[0])}</div><div style="padding:24px;font-family:var(--t);font-size:48px;line-height:1.3">${esc(card[1])}</div></div>${ctx.local ? '' : `<p class="center mut">لا تقولها لـ ${esc(T.n)}! جاوبوا بإيه أو لا 🤫</p>`}`;
        else out += `<div class="qcard"><div class="q" style="font-size:34px">مين أنت؟ 🤔</div><p style="margin:6px 0 0">اسأل الباقين أسئلة جوابها إيه أو لا</p></div>`;
        out += `<div class="mid"><button class="btn g" style="font-size:20px;min-height:58px" data-act='{"k":"hit"}'>✓ عرفها</button><button class="btn s k" data-act='{"k":"skip"}'>تخطي</button></div>`;
        out += `<p class="center mut small">عرف ${toAr(S.got.filter(g => g[1]).length)} بهالدور</p>`;
        return out;
      }
      const ok = S.got.filter(g => g[1]).length;
      out += `<div class="qcard"><div class="q">خلص الوقت! ${esc(T.n)} عرف ${toAr(ok)}</div><div class="mid">${S.got.map(([w, r]) => `<span class="pill" style="background:${r ? '#25c2a6' : '#cfc3b0'};color:#17131f">${esc(w)}</span>`).join('')}</div></div>`;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>الدور التالي ←</button>`);
    }
  });
})();
