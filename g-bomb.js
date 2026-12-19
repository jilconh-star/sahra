/* القنبلة — قل كلمة من الفئة ومرّر الجوال بسرعة قبل ما تنفجر معك */
(() => {
  let qs = null;
  const aliveIdx = S => S.lives.map((l, i) => l > 0 ? i : -1).filter(i => i >= 0);
  const nextAlive = (S, i) => { const n = S.sides.length; for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (S.lives[j] > 0) return j; } return i; };
  function nextPrompt(S) {
    const P = App.bank.bomb;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('bomb', qs, 20, x => x)];
    S.p = P.qs[P.i++];
  }
  const bombSvg = (on) => `<svg viewBox="0 0 120 120" style="width:min(46vw,190px);display:block;margin:6px auto" class="${on ? 'shake' : ''}" aria-hidden="true"><g stroke="#0d0a12" stroke-width="5"><circle cx="56" cy="70" r="40" fill="#2d2639"/><rect x="44" y="22" width="24" height="16" rx="4" fill="#4a4057"/></g><path d="M58 22c4-14 18-18 26-10" stroke="#c9a46a" stroke-width="5" fill="none" stroke-linecap="round"/>${on ? '<circle cx="86" cy="12" r="8" fill="#ffc93c"/><circle cx="86" cy="12" r="4" fill="#ff5a4e"/>' : ''}<circle cx="40" cy="56" r="8" fill="#fbf1dc" opacity=".35"/></svg>`;

  App.register({
    id: 'bomb', title: 'القنبلة', color: '#2b2236', cls: 'dark', ai: false,
    desc: 'قل كلمة من الفئة ومرّر الجوال بسرعة. القنبلة تنفجر بوقت ما أحد يعرفه!',
    tags: ['٢ وأكثر', 'حماس وسرعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><circle cx="54" cy="66" r="36" fill="#fbf1dc"/><rect x="42" y="22" width="24" height="14" rx="4" fill="#ffc93c"/></g><path d="M56 22c4-12 16-16 24-8" stroke="#ffc93c" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="84" cy="12" r="8" fill="#ff5a4e"/><text x="54" y="78" font-family="Lalezar" font-size="30" text-anchor="middle">!</text></svg>`,
    how: 'تطلع فئة مثل «ماركة سيارة» أو «كلمة فيها حرف الظاء». اللي معه القنبلة يقول كلمة من الفئة (ما تتكرر) ويضغط «مرّر» عشان تروح للي بعده. القنبلة تنفجر بوقت عشوائي محد يعرفه 💣 واللي تنفجر معه يخسر قلب. آخر واحد يبقى له قلوب هو الفايز. بجهاز واحد تمررون الجوال نفسه، وعن بعد كل واحد يضغط من جواله.',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'فئة',
    settings: [
      { id: 'lives', label: 'عدد القلوب لكل لاعب', type: 'seg', opts: [[1, '١'], [2, '٢'], [3, '٣']], def: 2 },
      { id: 'speed', label: 'وقت الانفجار', type: 'seg', opts: [[1, 'عادي (١٥ إلى ٤٥ ثانية)'], [2, 'سريع (٨ إلى ٢٢ ثانية)']], def: 1 }
    ],
    async preload() { qs = qs || await loadData('bomb'); },
    bankLeft() { return qs ? Fresh.left('bomb', qs, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.bomb = { qs: Fresh.take('bomb', qs, 20, x => x), i: 0 };
      const S = { sides, local: !online, lives: sides.map(() => st.lives), L: st.lives, speed: st.speed, turn: 0, ph: 'ready', p: '', bn: 0, loser: -1, passes: 0 };
      App._bn = 0;
      return S;
    },
    pub(S) { return { ...S, boomAt: null, lt: null }; },
    tick(S, now) {
      if (S.ph !== 'tick') return false;
      if (now >= S.boomAt) {
        S.lives[S.turn]--; S.loser = S.turn; S.bn++;
        if (aliveIdx(S).length <= 1) { S.ph = 'over'; const w = aliveIdx(S)[0]; if (w != null) S.sides[w].s++; }
        else S.ph = 'boom';
        return true;
      }
      if (now - (S.lt || 0) > 1000) { S.lt = now; Kit.sfx('tick'); }
      return false;
    },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      switch (a.k) {
        case 'go': {
          if (S.ph !== 'ready' || !(host || me === S.turn)) return;
          nextPrompt(S);
          const [lo, hi] = S.speed === 2 ? [8, 22] : [15, 45];
          S.boomAt = Date.now() + (lo + Math.random() * (hi - lo)) * 1000;
          S.ph = 'tick'; S.passes = 0;
          break;
        }
        case 'pass': if (S.ph === 'tick' && (S.local ? host : me === S.turn)) { S.turn = nextAlive(S, S.turn); S.passes++; } break;
        case 'next': if (host && S.ph === 'boom') { S.ph = 'ready'; if (S.lives[S.turn] <= 0) S.turn = nextAlive(S, S.turn); } break;
        case 'again': if (host && S.ph === 'over') { S.lives = S.sides.map(() => S.L); S.ph = 'ready'; S.turn = S.loser >= 0 ? S.loser : 0; } break;
      }
    },
    view(S, ctx) {
      if (S.bn !== App._bn) { App._bn = S.bn; if (S.bn) Kit.sfx('boom'); }
      const me = ctx.local ? null : App.mySide(), H = S.sides[S.turn];
      let out = `<div class="scores">${S.sides.map((s, i) => `<div class="sc ${S.turn === i && S.ph !== 'over' ? 'on' : ''}" style="background:${s.c};${S.lives[i] <= 0 ? 'opacity:.4' : ''}"><span>${esc(s.n)}</span><b style="font-size:18px">${S.lives[i] > 0 ? '❤️'.repeat(S.lives[i]) : '💀'}</b></div>`).join('')}</div>`;
      if (S.ph === 'over') {
        const w = aliveIdx(S)[0];
        out += `<div class="qcard"><div class="q" style="font-size:34px">${w != null ? `🏆 ${esc(S.sides[w].n)} نجا للآخر!` : 'انتهت!'}</div><div class="meta">مرات الفوز: ${S.sides.map(s => esc(s.n) + ' ' + toAr(s.s)).join(' · ')}</div></div>`;
        return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"again"}'>جولة جديدة</button>`);
      }
      if (S.ph === 'ready') {
        out += bombSvg(false) + `<div class="qcard"><div class="q">${esc(H.n)} يبدأ ${S.loser >= 0 ? '(اللي انفجرت معه آخر مرة)' : ''}</div><p style="margin:6px 0 0">أول ما تبدأ تطلع الفئة، وقل كلمة ومرّر بسرعة!</p></div>`;
        if (ctx.local || ctx.host || me === S.turn) out += `<div class="mid"><button class="btn r" style="font-size:22px;min-height:60px" data-act='{"k":"go"}'>💣 شغّل القنبلة</button></div>`;
        return out;
      }
      if (S.ph === 'boom') {
        const L = S.sides[S.loser];
        out += `<div class="qcard" style="background:#ff5a4e;color:#fff"><div style="font-size:70px;line-height:1">💥</div><div class="q">انفجرت مع ${esc(L.n)}!</div><p style="margin:6px 0 0">الفئة كانت: ${esc(S.p)} · ${S.passes === 0 ? 'ما مرّرتوها ولا مرة 😅' : S.passes === 1 ? 'مرّرتوها مرة وحدة' : S.passes === 2 ? 'مرّرتوها مرتين' : 'مرّرتوها ' + toAr(S.passes) + (S.passes <= 10 ? ' مرات' : ' مرة')}</p></div>`;
        return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>الجولة التالية ←</button>`);
      }
      const mine = ctx.local || me === S.turn, nx = S.sides[nextAlive(S, S.turn)];
      out += `<div class="qcard"><div class="meta">الفئة</div><div class="q" style="font-size:30px">${esc(S.p)}</div></div>`;
      out += bombSvg(true);
      out += `<p class="center" style="font-size:24px;font-weight:800;margin:4px 0">القنبلة مع <span style="color:${H.c}">${esc(H.n)}</span></p>`;
      if (mine) out += `<div class="mid"><button class="btn g" style="font-size:24px;min-height:72px;min-width:min(90%,340px)" data-act='{"k":"pass"}'>قلت كلمة! مرّر لـ ${esc(nx.n)} ←</button></div>`;
      else out += `<p class="center mut">${me != null && S.lives[me] > 0 ? 'جهّز كلمتك… ممكن تجيك بأي لحظة!' : 'تفرّج 😄'}</p>`;
      return out;
    }
  });
})();
