/* سين جيم — لوحة فئات ونقاط ٢٠٠/٤٠٠/٦٠٠ مع وسائل مساعدة */
(() => {
  const VALS = [200, 200, 400, 400, 600, 600];
  const LF = { dbl: 'دبل', hole: 'الحفرة', two: 'جوابين' };
  const LFD = { dbl: 'النقاط ضعف لو جاوبتوا صح', hole: 'لو جاوبتوا صح تنخصم النقاط من الخصم', two: 'لكم محاولتين بدل وحدة' };
  let bank = null;
  const B = () => App.bank.sj || (App.bank.sj = { qs: [] });
  function fromBank(cat, lvl, n) {
    const list = cat.q.filter(x => x[0] === lvl);
    return Fresh.take('sj:' + cat.c + ':' + lvl, list, n, x => x[1].slice(0, 50));
  }
  const leftOf = c => [1, 2, 3].reduce((n, l) => n + Fresh.left('sj:' + c.c + ':' + l, c.q.filter(x => x[0] === l), x => x[1].slice(0, 50)), 0);
  async function aiCats(names, topic, count) {
    const ask = names.length ? `هذي الفئات: ${names.join('، ')}` : `اختر ${count} فئات متنوعة وممتعة${topic ? ' عن موضوع: ' + topic : ''}`;
    const r = await App.ai(`أنت معد أسئلة لعبة "سين جيم" العربية (مثل جيوباردي). ${ask}.
لكل فئة اكتب ٦ أسئلة: سؤالين سهلة (مستوى 1)، سؤالين متوسطة (مستوى 2)، سؤالين صعبة (مستوى 3).
الأسئلة قصيرة وواضحة وجوابها قصير ومحدد وصحيح ١٠٠٪. لا تكرر أسئلة مشهورة جداً. اكتب بالعربي.
رد بـ JSON فقط: [{"c":"اسم الفئة","q":[[1,"السؤال","الجواب"],[1,"...","..."],[2,"...","..."],[2,"...","..."],[3,"...","..."],[3,"...","..."]]}]`);
    return (Array.isArray(r) ? r : []).filter(c => c && c.c && Array.isArray(c.q)).map(c => ({ c: String(c.c).slice(0, 30), q: c.q.filter(x => Array.isArray(x) && x[1] && x[2]).map(x => [+x[0] || 1, String(x[1]).slice(0, 300), String(x[2]).slice(0, 80)]) }));
  }
  function build(cats) {
    // يرجع أسئلة اللوحة: لكل فئة ٦ أسئلة حسب القيم
    return cats.map(cat => {
      const out = [];
      for (const lvl of [1, 2, 3]) {
        let qs = cat.ai ? cat.q.filter(x => x[0] === lvl).slice(0, 2) : fromBank(cat, lvl, 2);
        if (qs.length < 2) { // نعوض من مستوى قريب
          const more = cat.q.filter(x => !qs.includes(x) && !out.some(o => o.q === x[1]));
          qs = [...qs, ...shuffle(more)].slice(0, 2);
        }
        qs.forEach(x => out.push({ q: x[1], a: x[2] }));
      }
      while (out.length < 6) out.push({ q: 'سؤال حر من المقدم عن «' + cat.c + '»', a: '' });
      return out;
    });
  }

  App.register({
    id: 'seenjeem', title: 'سين جيم', color: '#ffc93c',
    desc: 'ست فئات ونقاط من ٢٠٠ لين ٦٠٠. اختاروا سؤالكم واستخدموا وسائل المساعدة صح.',
    tags: ['فريقين أو أكثر', 'وسائل مساعدة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><rect x="8" y="10" width="48" height="40" rx="10" fill="#fbf1dc"/><rect x="62" y="10" width="48" height="40" rx="10" fill="#ff5a4e"/><rect x="8" y="58" width="48" height="40" rx="10" fill="#7b5cff"/><rect x="62" y="58" width="48" height="40" rx="10" fill="#25c2a6"/></g><g font-family="Lalezar" font-size="17" text-anchor="middle"><text x="32" y="37">٢٠٠</text><text x="86" y="37" fill="#fff">٤٠٠</text><text x="32" y="85" fill="#fff">٦٠٠</text><text x="86" y="85">س؟</text></g></svg>`,
    how: 'لوحة فيها ٦ فئات، كل فئة فيها أسئلة بـ ٢٠٠ و٤٠٠ و٦٠٠ نقطة. الفريق اللي عليه الدور يختار سؤال ويجاوب قبل ما يخلص الوقت. لو غلط، الفريق الثاني يقدر يسرق الجواب. لكل فريق ٣ وسائل مساعدة مرة وحدة: <b>دبل</b> (ضعف النقاط)، <b>الحفرة</b> (تنخصم من الخصم)، <b>جوابين</b>.',
    sides: { kind: 'teams', min: 2, max: 4 },
    unit: 'سؤال',
    topicHint: 'اكتب فئات تبيها بفواصل: أنمي، الهلال، سيارات… أو موضوع عام',
    settings: [
      { id: 'cats', label: 'الفئات (اختر لين ٦، والباقي عشوائي)', type: 'multi', opts: () => (bank || []).map(c => [c.c, c.c]), def: [], note: 'فاضي = ٦ فئات عشوائية' },
      { id: 'pres', online: true, label: 'المضيف', type: 'seg', opts: [[true, 'مقدم يشوف الأجوبة'], [false, 'يلعب معهم']], def: true },
      { id: 'time', label: 'وقت الإجابة', type: 'seg', opts: [[30, '٣٠ ثانية'], [60, 'دقيقة'], [0, 'بدون وقت']], def: 60 }
    ],
    async preload() { bank = bank || await loadData('seenjeem'); },
    bankLeft() { return bank ? bank.reduce((n, c) => n + leftOf(c), 0) : null; },
    async start(st, sides) {
      await this.preload();
      let chosen = st.cats.slice(0, 6).map(n => bank.find(c => c.c === n)).filter(Boolean);
      let aiList = [];
      if (st.src === 'ai') {
        const t = st.topic || '';
        const names = t.split(/[،,]/).map(x => x.trim()).filter(Boolean);
        const multi = names.length > 1;
        const want = 6 - chosen.length;
        if (want > 0) {
          try {
            aiList = await aiCats(multi ? names.slice(0, want) : [], multi ? '' : t, multi ? 0 : want);
            aiList.forEach(c => c.ai = true);
            toast('تم تجهيز فئات جديدة ✦');
          } catch (e) { App.aiErr(e); }
        }
      }
      chosen = [...chosen, ...aiList].slice(0, 6);
      if (chosen.length < 6) {
        // الأقل لعباً أول
        // عشوائي، ونقدّم الفئات اللي باقي فيها أسئلة ما انلعبت
        const rest = shuffle(bank.filter(c => !chosen.includes(c))).map(c => [c, leftOf(c) >= 6 ? 1 : 0]);
        rest.sort((a, b) => b[1] - a[1]);
        chosen = [...chosen, ...rest.slice(0, 6 - chosen.length).map(x => x[0])];
      }
      const qs = build(chosen);
      App.bank.sj = { qs };
      return {
        cats: chosen.map(c => ({ n: c.c, u: [0, 0, 0, 0, 0, 0] })),
        turn: 0, time: st.time, pres: st.pres, ph: 'board', cur: null,
        lf: sides.map(() => ({ dbl: 1, hole: 1, two: 1 })), log: []
      };
    },
    pub(S) { return S.cur && !S.cur.rev ? { ...S, cur: { ...S.cur, a: '' } } : S; },
    tick(S, now) {
      if (S.cur?.end && now > S.cur.end && (S.ph === 'q' || S.ph === 'steal')) {
        S.cur.end = 0;
        if (S.ph === 'q') this.toSteal(S); else { S.ph = 'rev'; S.cur.rev = true; }
        return true;
      }
      return false;
    },
    toSteal(S) {
      if (S.sides.length < 2) { S.ph = 'rev'; S.cur.rev = true; return; }
      S.ph = 'steal'; S.cur.end = S.time ? Date.now() + Math.round(S.time / 2) * 1000 : 0;
    },
    act(S, pid, a) {
      const host = pid === 'H', side = App.sideOf(S, pid), cur = S.cur;
      switch (a.k) {
        case 'pick': {
          if (S.ph !== 'board' || (!host && side !== S.turn)) return;
          const c = S.cats[a.c]; if (!c || c.u[a.j]) return;
          const q = App.bank.sj.qs[a.c][a.j];
          S.cur = { c: a.c, j: a.j, v: VALS[a.j], q: q.q, a: q.a, rev: false, lf: null, tries: 0, said: [], end: S.time ? Date.now() + S.time * 1000 : 0 };
          c.u[a.j] = 1; S.ph = 'q'; break;
        }
        case 'lf': {
          if (S.ph !== 'q' || cur.lf || (!host && side !== S.turn)) return;
          if (!S.lf[S.turn][a.v]) return;
          S.lf[S.turn][a.v] = 0; cur.lf = a.v; break;
        }
        case 'say': {
          const t = String(a.t || '').slice(0, 60); if (!t) return;
          const ok = (S.ph === 'q' && side === S.turn) || (S.ph === 'steal' && side != null && side !== S.turn);
          if (!ok) return;
          const m = cur.a && isMatch(t, cur.a);
          cur.said.push({ n: App.nameOf(S, pid), s: side, t, m });
          if (cur.said.length > 6) cur.said.shift();
          if (m) this.right(S, side);
          break;
        }
        case 'ok': if (host && cur && ['q', 'steal'].includes(S.ph)) this.right(S, S.ph === 'q' ? S.turn : a.s); break;
        case 'no': {
          if (!host || !cur) return;
          if (S.ph === 'q') {
            cur.tries++;
            if (cur.lf === 'two' && cur.tries < 2) return;
            this.toSteal(S);
          } else if (S.ph === 'steal') { S.ph = 'rev'; cur.rev = true; }
          break;
        }
        case 'rev': if (host && cur) { cur.rev = true; if (S.ph !== 'res') S.ph = 'rev'; } break;
        case 'next': if (host && ['rev', 'res'].includes(S.ph)) {
          S.turn = (S.turn + 1) % S.sides.length; S.cur = null;
          S.ph = S.cats.every(c => c.u.every(Boolean)) ? 'over' : 'board';
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
        case 'turn': if (host) S.turn = (S.turn + 1) % S.sides.length; break;
      }
    },
    right(S, side) {
      const cur = S.cur; if (side == null || !S.sides[side]) return;
      let pts = cur.v;
      const own = S.ph === 'q';
      if (own && cur.lf === 'dbl') pts *= 2;
      S.sides[side].s += pts;
      let msg = S.sides[side].n + ' +' + toAr(pts);
      if (own && cur.lf === 'hole') {
        S.sides.forEach((s, i) => { if (i !== side) s.s -= cur.v; });
        msg += ' (الحفرة: −' + toAr(cur.v) + ' للخصم)';
      }
      if (!own) msg += ' سرقة!';
      S.log.unshift(msg); S.log = S.log.slice(0, 5);
      cur.rev = true; cur.win = side; cur.end = 0; S.ph = 'res';
    },
    view(S, ctx) {
      const me = App.mySide(), myTurn = ctx.host || me === S.turn, cur = S.cur;
      let out = App.scores(S, { turn: S.turn, adj: true, step: 100 });
      if (S.ph === 'board' || S.ph === 'over') {
        out += S.ph === 'over' ? (() => {
          const best = Math.max(...S.sides.map(s => s.s)), w = S.sides.filter(s => s.s === best);
          return `<div class="qcard" style="margin-bottom:14px"><div class="q" style="font-size:34px">🏆 ${w.map(s => esc(s.n)).join(' و ')} ${w.length > 1 ? 'تعادل!' : 'فاز!'}</div><div class="meta">خلصت اللوحة. ابدأ لعبة جديدة بأسئلة جديدة من «إنهاء».</div></div>`;
        })() : `<p class="center" style="font-weight:800;font-size:19px;margin:0 0 10px">${myTurn ? 'اختاروا فئة ونقاط' : 'ننتظر ' + esc(S.sides[S.turn].n) + ' يختار'} · <span style="color:${S.sides[S.turn].c}">الدور: ${esc(S.sides[S.turn].n)}</span></p>`;
        out += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:12px">${S.cats.map((c, ci) => `
          <div class="panel" style="padding:10px;border-color:#ffc93c55"><div style="font-family:var(--t);font-size:21px;text-align:center;min-height:2.4em;display:grid;place-items:center;line-height:1.15;color:var(--yel)">${esc(c.n)}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px">${VALS.map((v, j) => `<button class="btn s ${c.u[j] ? 'k' : 'w'}" style="padding:4px;font-family:var(--t);font-size:19px" ${c.u[j] || !myTurn || S.ph !== 'board' ? 'disabled' : ''} data-act='{"k":"pick","c":${ci},"j":${j}}'>${c.u[j] ? '·' : toAr(v)}</button>`).join('')}</div></div>`).join('')}</div>`;
        if (ctx.host && S.ph === 'board') out += `<div class="row" style="justify-content:center;margin-top:12px"><button class="btn s k" data-act='{"k":"turn"}'>بدّل الدور</button></div>`;
      } else if (cur) {
        const cat = S.cats[cur.c].n;
        const lfMine = S.lf[S.turn];
        out += `<div class="qcard"><div class="meta">${esc(cat)} · ${toAr(cur.v)} نقطة · الدور: ${esc(S.sides[S.turn].n)}${cur.lf ? ' · وسيلة: ' + LF[cur.lf] : ''}</div>
          <div class="q">${esc(cur.q)}</div>
          ${cur.rev && cur.a ? `<div class="a">${esc(mainAns(cur.a))}</div>` : ''}
          ${S.ph === 'steal' ? `<p style="font-weight:800;color:#a3263a;margin:10px 0 0">فرصة سرقة للفرق الثانية!</p>` : ''}
          ${S.ph === 'res' ? `<p style="font-weight:800;margin:10px 0 0">✓ ${esc(S.sides[cur.win].n)} جاوب صح</p>` : ''}
          ${cur.end ? App.timer(cur.end, (S.ph === 'steal' ? Math.round(S.time / 2) : S.time) * 1000) : ''}</div>`;
        if (cur.said.length) out += `<div class="feed" style="margin-top:12px">${cur.said.map(x => `<div><b style="color:${S.sides[x.s]?.c}">${esc(x.n)}:</b> ${esc(x.t)} ${x.m ? '✓' : ''}</div>`).join('')}</div>`;
        // وسائل المساعدة
        if (S.ph === 'q' && !cur.lf && myTurn) {
          out += `<div class="row" style="justify-content:center;margin-top:14px">${Object.keys(LF).map(k => `<button class="btn s p" ${lfMine[k] ? '' : 'disabled'} title="${LFD[k]}" data-act='{"k":"lf","v":"${k}"}'>${LF[k]}</button>`).join('')}</div>
            <p class="mut small center" style="margin:6px 0 0">${Object.keys(LF).map(k => `<b>${LF[k]}</b>: ${LFD[k]}`).join(' · ')}</p>`;
        }
        // كتابة الجواب للاعبين أونلاين
        const canSay = ctx.online && !(ctx.host && ctx.local) && ((S.ph === 'q' && me === S.turn) || (S.ph === 'steal' && me != null && me !== S.turn));
        if (canSay && !ctx.host) out += `<form class="row" style="margin-top:12px" data-ui="say"><input id="sjsay" class="grow" placeholder="${S.ph === 'steal' ? 'اسرق الجواب!' : 'اكتب جواب فريقك'}" autocomplete="off" maxlength="60"><button class="btn g">أرسل</button></form>`;
        if (ctx.host) {
          const b = [];
          if (S.ph === 'q') b.push(`<button class="btn g" data-act='{"k":"ok"}'>✓ صح</button><button class="btn r" data-act='{"k":"no"}'>✗ غلط${cur.lf === 'two' && cur.tries === 0 ? ' (باقي محاولة)' : ''}</button>`);
          if (S.ph === 'steal') { S.sides.forEach((s, i) => { if (i !== S.turn) b.push(`<button class="btn s" style="background:${s.c};color:#fff" data-act='{"k":"ok","s":${i}}'>✓ سرقها ${esc(s.n)}</button>`); }); b.push(`<button class="btn s r" data-act='{"k":"no"}'>ما أحد عرف</button>`); }
          if (!cur.rev) b.push(`<button class="btn s w" data-act='{"k":"rev"}'>اكشف الجواب</button>`);
          if (['rev', 'res'].includes(S.ph)) b.push(`<button class="btn" data-act='{"k":"next"}'>رجوع للوحة ←</button>`);
          out += `<div class="row" style="justify-content:center;margin-top:14px">${b.join('')}</div>`;
          if (!ctx.local && S.pres && !cur.rev && cur.a) out += `<p class="mut small center">الجواب (لك بس): ${esc(mainAns(cur.a))}</p>`;
        }
      }
      if (S.log.length) out += `<div class="feed" style="margin-top:14px">${S.log.map(l => `<div>${esc(l)}</div>`).join('')}</div>`;
      return out;
    },
    ui: { say() { const t = App.take('sjsay', true); if (!t) return; App.act({ k: 'say', t }); } }
  });
})();
