/* مين كتبها؟ — سؤال شخصي، الكل يجاوب بالسر، وبعدين تطلع الأجوبة وحدة وحدة وتخمّنون مين صاحبها */
(() => {
  let bank = null;
  const all = S => S.sides.map((_, i) => i);
  function newQ(S) {
    const P = App.bank.wrote;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('wrote', bank, 10, x => x)];
    S.q = P.qs[P.i++];
    Kit.col.begin(S, all(S), 'write');
    S.ans = null; S.ord = null; S.ai = 0; S.res = null;
  }
  function toVote(S) {
    S.ans = { ...S.cv }; S.ord = shuffle(Object.keys(S.ans).map(Number)); S.ai = 0;
    if (S.ord.length < 2) { S.ph = 'qend'; return; }
    startAns(S);
  }
  function startAns(S) { const a = S.ord[S.ai]; Kit.col.begin(S, all(S).filter(i => i !== a), 'vote'); S.res = null; }
  function tally(S) {
    const a = S.ord[S.ai], right = [], wrong = [];
    Object.entries(S.cv).forEach(([s, v]) => (v === a ? right : wrong).push(+s));
    right.forEach(s => S.sides[s].s++);
    S.sides[a].s += wrong.length;
    S.res = { right, wrong, votes: { ...S.cv } }; S.ph = 'res';
  }
  App.register({
    id: 'wrote', title: 'مين كتبها؟', color: '#9ad0ff', ai: false,
    desc: 'سؤال شخصي مثل «وش أغرب أكلة جربتها؟». الكل يجاوب بالسر، وبعدين تخمّنون مين كاتب كل جواب. تعرفون بعض زين؟',
    tags: ['٣ لاعبين وأكثر', 'سوالف'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="12" y="14" width="70" height="56" rx="8" fill="#fbf1dc"/><path d="M80 40l22-22 8 8-22 22-10 2z" fill="#ffc93c"/><circle cx="78" cy="84" r="16" fill="#9ad0ff"/></g><path d="M24 32h44M24 46h30" stroke="#0d0a12" stroke-width="5" stroke-linecap="round"/><text x="78" y="91" text-anchor="middle" font-size="20" font-weight="900" fill="#0d0a12">؟</text></svg>`,
    how: 'يطلع سؤال عنكم، وكل واحد يكتب جوابه <b>بالسر</b>. بعدين تطلع الأجوبة وحدة وحدة بدون أسماء، والكل (إلا صاحب الجواب) يخمّن مين كتبها. التخمين الصح = <b>نقطة</b>، وصاحب الجواب ياخذ <b>نقطة عن كل واحد ما عرفه</b>. اكتب جواب صادق، أو حاول تضيّعهم!',
    sides: { kind: 'players', min: 3, max: 10, def: 4, minOnline: 3 },
    unit: 'سؤال',
    settings: [{ id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[3, '٣'], [5, '٥'], [8, '٨']], def: 5 }],
    async preload() { bank = bank || (await loadData('wrote')).filter(Boolean); },
    bankLeft() { return bank ? Fresh.left('wrote', bank, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      App.bank.wrote = { qs: Fresh.take('wrote', bank, st.rounds, x => x), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds || 5, salt: Kit.salt() };
      newQ(S); return S;
    },
    pub(S) {
      if (S.ph === 'write') return { ...S, cv: Kit.col.mask(S) };
      if (S.ph === 'vote') return { ...S, cv: Kit.col.mask(S), ans: null, ord: null, cur: S.ans[S.ord[S.ai]], px: Kit.px(S, side => side === S.ord[S.ai] ? 1 : null), na: S.ord.length };
      return S;
    },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write') return;
          const t = String(a.t || '').trim().slice(0, 80); if (!t) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), t)) toVote(S);
          break;
        }
        case 'vote': {
          if (S.ph !== 'vote' || !Number.isInteger(a.t) || !S.sides[a.t]) return;
          const me = Kit.col.actor(S, pid);
          if (me == null || a.t === me) return;
          if (Kit.col.put(S, me, a.t)) tally(S);
          break;
        }
        case 'force': if (host) { if (S.ph === 'write' && Object.keys(S.cv).length) toVote(S); else if (S.ph === 'vote' && Object.keys(S.cv).length) tally(S); } break;
        case 'next': if (host && (S.ph === 'res' || S.ph === 'qend')) {
          if (S.ph === 'res' && S.ai < S.ord.length - 1) { S.ai++; startAns(S); }
          else if (S.round >= S.rounds) S.ph = 'over';
          else { S.round++; newQ(S); }
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'يعرف ربعه زين!');
      out += `<div class="qcard" style="padding:12px"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q" style="font-size:26px">${esc(S.q)}</div></div>`;
      if (S.ph === 'write') return out + Kit.col.view(S, ctx, () => `<form class="row" style="margin-top:12px" data-ui="put"><input id="wra" class="grow" maxlength="80" autocomplete="off" placeholder="جوابك (محد بيعرف إنه لك)"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>`, { gate: 'اكتب جوابك بالسر' });
      if (S.ph === 'qend') return out + `<p class="center mut">ما وصل إلا جواب واحد 🤷</p>` + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>التالي ←</button>`);
      const na = S.na || S.ord.length, text = S.cur ?? S.ans[S.ord[S.ai]];
      out += `<div class="qcard" style="margin-top:10px;background:#fffdf7"><div class="meta">الجواب ${toAr(S.ai + 1)} من ${toAr(na)}</div><div class="q" style="font-size:30px">«${esc(text)}»</div></div>`;
      if (S.ph === 'vote') {
        const mine = ctx.local ? false : Kit.mine(S, side => side === S.ord[S.ai] ? 1 : null);
        return out + Kit.col.view(S, ctx, side => `<p class="center" style="font-weight:800;margin:12px 0 0">${ctx.local ? esc(S.sides[side].n) + '، ' : ''}مين كتبها؟</p>` + Kit.who(S, all(S).filter(i => i !== side), { k: 'vote' }),
          { gate: 'خمّن بالسر مين كتبها', done: 'وصل تخمينك!', spect: mine ? 'هذا جوابك! 🤫 شوف مين بيعرفه' : 'الباقين يخمّنون…' });
      }
      const a = S.ord[S.ai], R = S.res;
      out += `<p class="center" style="font-size:22px;font-weight:800;margin:10px 0 0">كتبها <span style="color:${S.sides[a].c}">${esc(S.sides[a].n)}</span>!</p>`;
      out += `<div class="mid">${Object.entries(R.votes).map(([s, v]) => `<span class="pill" style="background:${+v === a ? '#25c2a6' : '#4a4057'};color:#fff">${esc(S.sides[s].n)} ← ${esc(S.sides[v].n)}</span>`).join('')}</div>`;
      out += `<p class="center small" style="margin:6px 0 0">${R.right.length ? 'عرفوه: ' + Kit.names(S, R.right) + ' (+١)' : 'محد عرفه!'}${R.wrong.length ? ` · ${esc(S.sides[a].n)} +${toAr(R.wrong.length)}` : ''}</p>`;
      const last = S.ai >= S.ord.length - 1 && S.round >= S.rounds;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${last ? 'النتيجة النهائية' : S.ai >= S.ord.length - 1 ? 'السؤال التالي ←' : 'الجواب التالي ←'}</button>`);
    },
    ui: { put() { const t = App.take('wra'); if (t) App.act({ k: 'put', t }); } }
  });
})();
