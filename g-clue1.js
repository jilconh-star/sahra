/* تلميحة — كلكم فريق واحد: كل واحد يكتب كلمة وحدة تلمّح للكلمة السرية، والتلميحات المكررة تنحذف */
(() => {
  let words = null;
  async function load() {
    if (words) return;
    const [o, t] = await Promise.all([loadData('outsider'), loadData('taboo')]);
    words = [...new Set([...Object.values(o).flat(), ...t.map(x => x[0])])].filter(w => w.length <= 16);
  }
  function newRound(S) {
    const P = App.bank.clue1;
    if (P.i >= P.ws.length) P.ws = [...P.ws, ...Fresh.take('clue1', words, 15, x => x)];
    S.word = P.ws[P.i++];
    S.gu = (S.round - 1) % S.sides.length;
    Kit.col.begin(S, S.sides.map((_, i) => i).filter(i => i !== S.gu), 'write');
    S.cl = null; S.guess = ''; S.ok = null;
  }
  function check(S) {
    const e = Object.entries(S.cv).map(([k, v]) => [+k, v]), bad = new Set();
    for (let a = 0; a < e.length; a++) for (let b = a + 1; b < e.length; b++) if (similar(e[a][1], e[b][1])) { bad.add(e[a][0]); bad.add(e[b][0]); }
    e.forEach(([k, v]) => { if (isMatch(v, S.word)) bad.add(k); });
    S.cl = e.map(([k, v]) => ({ s: k, t: v, x: bad.has(k) ? 1 : 0 }));
    S.ph = 'guess'; S.shown = false;
  }
  function judge(S, t) { S.guess = t; S.ok = t && isMatch(t, S.word) ? 1 : 0; if (S.ok) S.team++; S.ph = 'res'; }
  const wordCard = w => `<div class="qcard"><div class="meta">الكلمة السرية</div><div class="q" style="font-family:var(--t);font-weight:400;font-size:44px">${esc(w)}</div></div>`;

  App.register({
    id: 'clue1', title: 'تلميحة', color: '#8fd3ff', ai: false,
    desc: 'واحد يخمّن والباقين يلمّحون بكلمة وحدة. انتبهوا: التلميحات المكررة تنحذف!',
    tags: ['٣ لاعبين وأكثر', 'تعاون'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="8" y="14" width="46" height="34" rx="8" fill="#fbf1dc"/><rect x="66" y="14" width="46" height="34" rx="8" fill="#fbf1dc"/><rect x="8" y="58" width="46" height="34" rx="8" fill="#ff5a4e"/><rect x="66" y="58" width="46" height="34" rx="8" fill="#ffc93c"/></g><path d="M16 66l30 18M46 66L16 84" stroke="#fff" stroke-width="5" stroke-linecap="round"/><g fill="#0d0a12"><rect x="18" y="28" width="26" height="6" rx="3"/><rect x="76" y="28" width="26" height="6" rx="3"/><rect x="76" y="72" width="26" height="6" rx="3"/></g></svg>`,
    how: 'كل جولة واحد يخمّن، والباقين يشوفون كلمة سرية (مثل «جمل»). كل واحد يكتب <b>كلمة وحدة</b> تلمّح لها بدون ما يشوف تلميحات غيره. قبل ما يشوفها المخمّن، أي تلميحين متشابهين ينحذفون الاثنين! يعني فكّر بتلميح مختلف عن اللي ممكن يكتبه غيرك. المخمّن عنده محاولة وحدة. اللعبة تعاونية: تجمعون الكلمات اللي عرفتوها مع بعض.',
    sides: { kind: 'players', min: 3, max: 10, def: 4, minOnline: 3 },
    unit: 'كلمة',
    settings: [{ id: 'rounds', label: 'عدد الكلمات', type: 'seg', opts: [[6, '٦'], [10, '١٠'], [13, '١٣']], def: 10 }],
    async preload() { await load(); },
    bankLeft() { return words ? Fresh.left('clue1', words, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      App.bank.clue1 = { ws: Fresh.take('clue1', words, st.rounds, x => x), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds, team: 0, salt: Kit.salt() };
      newRound(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'res' || S.ph === 'over') return S;
      const c = { ...S, word: null, cv: Kit.col.mask(S), px: Kit.px(S, i => i === S.gu ? null : S.word) };
      if (S.cl) { c.cl = S.cl.filter(x => !x.x).map(x => ({ s: x.s, t: x.t })); c.nx = S.cl.filter(x => x.x).length; }
      return c;
    },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      const isG = S.local ? host : me === S.gu;
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write') return;
          const t = String(a.t || '').trim().slice(0, 24);
          if (!t || /\s/.test(t) || isMatch(t, S.word)) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), t)) check(S);
          break;
        }
        case 'force': if (host && S.ph === 'write' && Object.keys(S.cv).length) check(S); break;
        case 'guess': if (isG && S.ph === 'guess') judge(S, String(a.t || '').trim().slice(0, 40)); break;
        case 'fix': if (host && S.ph === 'res' && !S.ok) { S.ok = 1; S.team++; } break;
        case 'next': if (host && S.ph === 'res') { if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); } } break;
      }
    },
    view(S, ctx) {
      const team = `<div class="row" style="justify-content:center;margin-bottom:12px"><span class="pill" style="background:#8fd3ff;color:#17131f;font-size:16px">عرفتوا ${toAr(S.team)} من ${toAr(S.ph === 'over' ? S.rounds : S.round - (S.ph === 'res' ? 0 : 1))}</span></div>`;
      if (S.ph === 'over') {
        const r = S.team / S.rounds;
        return team + `<div class="qcard"><div class="q" style="font-size:32px">${r >= .8 ? '🏆 عقل واحد!' : r >= .5 ? '👏 حلو! تفاهمكم ممتاز' : '😅 تحتاجون تدريب'}</div><div class="meta">عرفتوا ${toAr(S.team)} كلمات من ${toAr(S.rounds)}</div></div>`;
      }
      const G = S.sides[S.gu], me = ctx.local ? null : App.mySide();
      let out = team + `<p class="center" style="font-weight:800;font-size:19px;margin:0 0 10px">الكلمة ${toAr(S.round)} من ${toAr(S.rounds)} · اللي يخمّن: <span style="color:${G.c}">${esc(G.n)}</span></p>`;
      if (S.ph === 'write') {
        if (!ctx.local && me === S.gu) out += `<div class="qcard"><div class="q">أنت اللي بتخمّن هالمرة! 🙈</div><p>اصحابك يكتبون تلميحات…</p></div>`;
        out += Kit.col.view(S, ctx, i => {
          const w = ctx.local ? S.word : Kit.mine(S, () => S.word);
          return `${wordCard(w || '…')}<form class="row" style="margin-top:12px" data-ui="put"><input id="c1c" class="grow" maxlength="24" autocomplete="off" placeholder="تلميح من كلمة وحدة"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>
            <p class="mut small center" style="margin:6px 0 0">${ctx.local ? `${esc(G.n)} لا يشوف! ` : ''}فكّر بتلميح مختلف، لأن التلميحات المكررة تنحذف</p>`;
        }, { gate: `اكتب تلميحك بالسر. ${esc(G.n)} لا يطل!`, spect: 'الباقين يكتبون تلميحاتهم…' });
        return out;
      }
      if (S.ph === 'guess') {
        if (ctx.local && !S.shown) return out + Kit.gate(G.n, 'شوف التلميحات وخمّن الكلمة', `أنا ${esc(G.n)}، ورني التلميحات`);
        const good = S.cl.filter(x => !x.x), nx = S.nx ?? S.cl.filter(x => x.x).length;
        out += `<div class="qcard"><div class="meta">التلميحات${nx ? ` · انحذف ${toAr(nx)} لأنها مكررة` : ''}</div><div class="mid">${good.length ? good.map(x => `<span class="pill" style="background:${S.sides[x.s].c};color:#fff;font-size:20px;padding:6px 16px">${esc(x.t)}</span>`).join('') : '<b>ولا تلميح! كلها انحذفت 😬</b>'}</div></div>`;
        const isG = ctx.local || me === S.gu;
        out += isG ? `<form class="row" style="margin-top:12px" data-ui="guess"><input id="c1g" class="grow" maxlength="40" autocomplete="off" placeholder="وش الكلمة؟"><button class="btn g">خمّن</button></form><div class="mid"><button class="btn s k" data-act='{"k":"guess","t":""}'>ما أعرف، تخطّى</button></div>`
          : `<p class="center mut" style="margin-top:12px">ننتظر ${esc(G.n)} يخمّن…</p>`;
        return out;
      }
      out += wordCard(S.word);
      out += `<div class="qcard" style="margin-top:12px;background:${S.ok ? '#25c2a6' : '#ff5a4e'};color:#fff"><div class="q">${S.ok ? '✓ صح! عرفها ' : S.guess ? '✕ غلط، خمّن ' : '✕ ما خمّن '}${S.guess ? '«' + esc(S.guess) + '»' : ''}</div></div>`;
      out += `<div class="mid">${S.cl.map(x => `<span class="pill" style="background:${x.x ? '#4a4057' : S.sides[x.s].c};color:#fff;${x.x ? 'text-decoration:line-through' : ''}">${esc(S.sides[x.s].n)}: ${esc(x.t)}</span>`).join('')}</div>`;
      out += Kit.hostBtn(ctx, `${!S.ok && S.guess ? `<button class="btn s k" data-act='{"k":"fix"}'>جوابه صح، احسبها</button>` : ''}<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة' : 'الكلمة التالية ←'}</button>`);
      return out;
    },
    ui: {
      put() {
        const el = document.getElementById('c1c'), t = (el?.value || App.drafts.c1c || '').trim();
        if (!t) return;
        if (/\s/.test(t)) { toast('التلميح لازم يكون كلمة وحدة بس'); return; }
        const S = App.S, w = S.word || Kit.mine(S, () => S.word);
        if (w && isMatch(t, w)) { toast('لا تكتب الكلمة نفسها 😄'); return; }
        App.take('c1c'); App.act({ k: 'put', t });
      },
      guess() { const t = App.take('c1g'); if (t) App.act({ k: 'guess', t }); }
    }
  });
})();
