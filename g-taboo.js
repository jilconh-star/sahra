/* قول بس لا تقول — وصّف الكلمة بدون الكلمات الممنوعة */
(() => {
  let bank = null;
  async function aiCards(n, topic) {
    const r = await App.ai(`للعبة "قول بس لا تقول" (Taboo) بالعربي: اكتب ${n} بطاقة${topic ? ' عن: ' + topic : ' متنوعة ومعروفة في الخليج'}.
كل بطاقة: الكلمة المطلوبة + ٤ كلمات ممنوعة هي أقرب الكلمات اللي ممكن تستخدم لوصفها.
رد بـ JSON فقط: [["مكيف","برد","حر","صيف","هواء"]]`);
    return (Array.isArray(r) ? r : []).filter(x => Array.isArray(x) && x.length >= 3).map(x => x.slice(0, 6).map(w => String(w).slice(0, 30)));
  }
  function nextCard(S) {
    const P = App.bank.taboo;
    if (P.i >= P.cards.length) P.cards = [...P.cards, ...Fresh.take('taboo', bank, 40, x => x[0])];
    S.card = P.cards[P.i++];
  }
  App.register({
    id: 'taboo', title: 'قول بس لا تقول', color: '#ff5a4e',
    desc: 'وصّف الكلمة لأصحابك بدون الكلمات الممنوعة، والوقت يجري.',
    tags: ['٢ وأكثر', 'مؤقت'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><path d="M8 12h62a8 8 0 0 1 8 8v30a8 8 0 0 1-8 8H34l-14 14V58h-4a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8z" fill="#fbf1dc"/><circle cx="82" cy="66" r="30" fill="#ff5fa2"/></g><g fill="#0d0a12"><circle cx="26" cy="35" r="5"/><circle cx="42" cy="35" r="5"/><circle cx="58" cy="35" r="5"/></g><rect x="64" y="60" width="36" height="12" rx="4" fill="#fbf1dc" stroke="#0d0a12" stroke-width="3"/></svg>`,
    how: 'كل دور فيه واحد يوصّف. تطلع له كلمة وتحتها كلمات ممنوع يقولها. يوصّف بأي طريقة والباقين يخمنون (بالصوت أو يكتبون بجوالاتهم). كل كلمة تنعرف: <b>+١</b> للي وصّف و<b>+١</b> للي عرفها. لو قال كلمة ممنوعة تنخصم منه نقطة. عندكم دقيقة لكل دور.',
    sides: { kind: 'players', min: 2, max: 8, def: 3, minOnline: 2 },
    unit: 'بطاقة',
    settings: [
      { id: 'laps', label: 'كم مرة كل واحد يوصّف', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين'], [3, '٣ مرات']], def: 2 },
      { id: 'time', label: 'وقت الدور', type: 'seg', opts: [[45, '٤٥ ث'], [60, 'دقيقة'], [90, 'دقيقة ونص']], def: 60 }
    ],
    async preload() { bank = bank || await loadData('taboo'); },
    bankLeft() { return bank ? Fresh.left('taboo', bank, x => x[0]) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      let cards = [];
      if (st.src === 'ai') { try { cards = await aiCards(40, st.topic); toast('تم تجهيز بطاقات جديدة ✦'); } catch (e) { App.aiErr(e); } }
      cards = [...cards, ...Fresh.take('taboo', bank, 40, x => x[0])];
      App.bank.taboo = { cards, i: 0 };
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps, time: st.time, ph: 'ready', got: [], log: [] };
      nextCard(S);
      return S;
    },
    tick(S, now) { if (S.ph === 'play' && now > S.end) { S.ph = 'sum'; S.end = 0; return true; } return false; },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      const isD = S.local ? host : (me === S.turn || host);
      switch (a.k) {
        case 'go': if (S.ph === 'ready' && isD) { S.ph = 'play'; S.end = Date.now() + S.time * 1000; S.got = []; } break;
        case 'guess': {
          if (S.ph !== 'play' || me == null || me === S.turn) return;
          const t = String(a.t || '').slice(0, 40);
          if (isMatch(t, S.card[0])) { this.hit(S, me); }
          else { S.log.unshift({ s: me, t }); S.log = S.log.slice(0, 5); }
          break;
        }
        case 'hit': if (S.ph === 'play' && isD) this.hit(S, a.s); break;
        case 'skip': if (S.ph === 'play' && isD) { S.got.push({ w: S.card[0], r: 0 }); nextCard(S); } break;
        case 'taboo': if (S.ph === 'play' && isD) { S.sides[S.turn].s -= 1; S.got.push({ w: S.card[0], r: -1 }); nextCard(S); } break;
        case 'next': if (host && S.ph === 'sum') {
          S.turn++;
          if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          S.ph = S.lap > S.laps ? 'over' : 'ready'; S.log = [];
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    hit(S, g) {
      S.sides[S.turn].s += 1;
      if (g != null && g !== S.turn && S.sides[g]) S.sides[g].s += 1;
      S.got.push({ w: S.card[0], r: 1, g });
      S.log = [];
      nextCard(S);
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      const me = App.mySide(), D = S.sides[S.turn];
      const amD = S.local || me === S.turn;
      if (S.ph === 'over') {
        const best = Math.max(...S.sides.map(s => s.s)), w = S.sides.filter(s => s.s === best);
        return out + `<div class="qcard"><div class="q" style="font-size:34px">🏆 ${w.map(s => esc(s.n)).join(' و ')} ${w.length > 1 ? 'تعادل!' : 'فاز!'}</div></div>`;
      }
      out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 10px">الدور ${toAr(S.lap)} من ${toAr(S.laps)} · اللي يوصّف: <span style="color:${D.c}">${esc(D.n)}</span></p>`;
      if (S.ph === 'ready') {
        out += `<div class="qcard"><div class="q">${S.local ? 'عطوا الجوال لـ ' + esc(D.n) + '، ومحد غيره يشوف الشاشة' : amD ? 'دورك توصّف! جاهز؟' : esc(D.n) + ' بيوصّف، جهزوا نفسكم'}</div></div>`;
        if (amD || ctx.host) out += `<div class="center" style="margin-top:14px"><button class="btn g" style="font-size:22px" data-act='{"k":"go"}'>ابدأ الوقت</button></div>`;
      } else if (S.ph === 'play') {
        out += App.timer(S.end, S.time * 1000);
        if (amD) {
          out += `<div class="qcard" style="padding:0;overflow:hidden"><div style="background:#ff5a4e;color:#fff;padding:18px;font-family:var(--t);font-size:46px">${esc(S.card[0])}</div>
            <div style="padding:14px">${S.card.slice(1).map(w => `<div style="font-size:22px;font-weight:800;color:#a3263a;padding:4px 0;border-bottom:2px dashed #e3d3b3">${esc(w)}</div>`).join('')}</div></div>
            <div class="row" style="justify-content:center;margin-top:14px">
              ${S.local ? `<button class="btn g" data-act='{"k":"hit"}'>✓ عرفوها</button>` : ''}
              <button class="btn s k" data-act='{"k":"skip"}'>تخطي</button><button class="btn s r" data-act='{"k":"taboo"}'>قلت ممنوعة (−١)</button></div>
            ${!S.local ? `<div class="row" style="justify-content:center;margin-top:10px">${S.sides.map((s, i) => i === S.turn ? '' : `<button class="btn s" style="background:${s.c};color:#fff" data-act='{"k":"hit","s":${i}}'>✓ ${esc(s.n)} عرفها</button>`).join('')}</div>` : ''}`;
          if (S.local) out += `<div class="row" style="justify-content:center;margin-top:10px">${S.sides.map((s, i) => i === S.turn ? '' : `<button class="btn s" style="background:${s.c};color:#fff" data-act='{"k":"hit","s":${i}}'>✓ ${esc(s.n)} عرفها</button>`).join('')}</div>`;
        } else {
          out += `<div class="qcard"><div class="q">${esc(D.n)} يوصّف… خمّنوا!</div><div class="meta">عرفتوا ${toAr(S.got.filter(g => g.r === 1).length)} كلمات</div></div>
            <form class="row" style="margin-top:14px" data-ui="guess"><input id="tbg" class="grow" autocomplete="off" maxlength="40" placeholder="اكتب تخمينك"><button class="btn g">خمّن</button></form>`;
        }
        if (S.log.length) out += `<div class="feed" style="margin-top:10px">${S.log.map(l => `<div><b style="color:${S.sides[l.s]?.c}">${esc(S.sides[l.s]?.n)}:</b> ${esc(l.t)} ✕</div>`).join('')}</div>`;
      } else if (S.ph === 'sum') {
        const ok = S.got.filter(g => g.r === 1).length;
        out += `<div class="qcard"><div class="q">خلص الوقت! ${esc(D.n)} وصّف ${toAr(ok)} ${ok === 1 ? 'كلمة' : 'كلمات'}</div>
          <div class="row" style="justify-content:center;margin-top:10px">${S.got.map(g => `<span class="pill" style="background:${g.r === 1 ? '#25c2a6' : g.r < 0 ? '#ff5a4e' : '#cfc3b0'};color:#17131f">${esc(g.w)}${g.r === 1 && g.g != null ? ' · ' + esc(S.sides[g.g]?.n) : ''}</span>`).join('')}</div></div>`;
        if (ctx.host) out += `<div class="center" style="margin-top:14px"><button class="btn" data-act='{"k":"next"}'>الدور التالي ←</button></div>`;
      }
      return out;
    },
    ui: { guess() { const t = (App.drafts.tbg || '').trim(); if (!t) return; App.drafts.tbg = ''; App.act({ k: 'guess', t }); } }
  });
})();
