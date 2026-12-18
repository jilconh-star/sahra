/* الموجة — تلميح واحد، وخمّنوا وين الهدف على المقياس */
(() => {
  let bank = null;
  async function aiPairs(n, topic) {
    const r = await App.ai(`للعبة "الموجة" (Wavelength) بالعربي: اكتب ${n} مقياس، كل مقياس طرفين متضادين${topic ? ' عن: ' + topic : ' متنوعة وممتعة للنقاش'} (مثل "أكل صحي" ⟷ "أكل مضر"، "مبالغ فيه" ⟷ "يستاهل").
رد بـ JSON فقط: [["طرف يسار","طرف يمين"]]`);
    return (Array.isArray(r) ? r : []).filter(x => Array.isArray(x) && x[0] && x[1]).map(x => [String(x[0]).slice(0, 30), String(x[1]).slice(0, 30)]);
  }
  const hsh = s => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 101, 7);
  const myTarget = S => S.target != null ? S.target : S.tx != null ? ((S.tx - hsh(App.pid)) % 101 + 101) % 101 : null;
  const ptsFor = d => d <= 4 ? 4 : d <= 10 ? 3 : d <= 17 ? 2 : 0;
  function dial(S, opt) {
    // نصف دائرة، 0 يسار الشاشة = الطرف الأول
    const W = 320, H = 180, cx = 160, cy = 170, R = 150;
    const P = (v, r = R) => { const an = Math.PI * (1 - v / 100); return [cx + r * Math.cos(an), cy - r * Math.sin(an)]; };
    const arc = (a, b, r = R) => { const [x1, y1] = P(a, r), [x2, y2] = P(b, r); return `M${cx},${cy} L${x1.toFixed(1)},${y1.toFixed(1)} A${r},${r} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z`; };
    let g = `<path d="${arc(0, 100)}" fill="#2d2639" stroke="#0d0a12" stroke-width="4"/>`;
    if (opt.target != null) {
      const t = opt.target;
      [[17, '#ffc93c'], [10, '#ff8a3d'], [4, '#ff5a4e']].forEach(([w, c]) => g += `<path d="${arc(Math.max(0, t - w), Math.min(100, t + w))}" fill="${c}"/>`);
    }
    (opt.needles || []).forEach(([v, c]) => { const [x, y] = P(v, R - 6); g += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`; });
    g += `<circle cx="${cx}" cy="${cy}" r="14" fill="#fbf1dc" stroke="#0d0a12" stroke-width="4"/>`;
    return `<div style="direction:ltr"><svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:520px;display:block;margin:0 auto" role="img" aria-label="المقياس">${g}</svg>
      <div style="display:flex;justify-content:space-between;max-width:520px;margin:6px auto 0;gap:10px;font-weight:800;font-size:18px;direction:rtl"><span style="color:var(--blu)">${esc(S.pair[1])}</span><span style="color:var(--pink)">${esc(S.pair[0])}</span></div></div>`;
  }
  function newTurn(S) {
    const P = App.bank.wave;
    if (P.i >= P.pairs.length) P.pairs = [...P.pairs, ...Fresh.take('wave', bank, 20, x => x.join('|'))];
    const p = P.pairs[P.i++];
    S.pair = Math.random() < .5 ? p : [p[1], p[0]];
    S.target = 5 + rnd(91); S.clue = ''; S.gs = {}; S.ph = 'clue'; S.peek = false; S.res = null;
  }
  App.register({
    dial, ptsFor,
    id: 'wave', title: 'الموجة', color: '#3fa9ff',
    desc: 'واحد يشوف الهدف ويعطي تلميح، والباقين يخمنون مكانه على المقياس.',
    tags: ['٢ وأكثر', 'تفكير ونقاش'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><path d="M10 90a50 50 0 0 1 100 0z" fill="#fbf1dc"/><path d="M60 90L74 44a50 50 0 0 1 22 18z" fill="#ff5a4e"/></g><line x1="60" y1="90" x2="38" y2="50" stroke="#0d0a12" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="90" r="8" fill="#ffc93c" stroke="#0d0a12" stroke-width="4"/></svg>`,
    how: 'يطلع مقياس بين طرفين (مثل «بارد ⟷ حار»). الموجّه بس يشوف وين الهدف، ويعطي تلميح واحد يوصل لمكانه (مثلاً «شاهي الصبح»). الباقين يحركون المؤشر لمكان يحسونه. كل ما كنتوا أقرب للهدف أخذتوا نقاط أكثر (لين ٤)، والموجّه ياخذ معدل نقاطكم.',
    sides: { kind: 'players', min: 2, max: 8, def: 3, minOnline: 2 },
    unit: 'مقياس',
    settings: [{ id: 'laps', label: 'كم مرة كل واحد يكون الموجّه', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين'], [3, '٣ مرات']], def: 2 }],
    async preload() { bank = bank || await loadData('wave'); },
    bankLeft() { return bank ? Fresh.left('wave', bank, x => x.join('|')) : null; },
    async start(st, sides, pl, { online }) {
      await this.preload();
      let pairs = [];
      if (st.src === 'ai') { try { pairs = await aiPairs(20, st.topic); toast('تم تجهيز مقاييس جديدة ✦'); } catch (e) { App.aiErr(e); } }
      App.bank.wave = { pairs: [...pairs, ...Fresh.take('wave', bank, 20, x => x.join('|'))], i: 0 };
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps, shared: 50 };
      newTurn(S);
      return S;
    },
    pub(S) {
      if (S.ph === 'res') return S;
      const pid = Object.keys(S.pl || {}).find(k => S.pl[k].side === S.turn) || '';
      return { ...S, target: null, tx: (S.target + hsh(pid)) % 101 };
    },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      const isP = S.local ? host : me === S.turn;
      switch (a.k) {
        case 'peek': if (S.local && host && S.ph === 'clue') S.peek = !S.peek; break;
        case 'clue': if (isP && S.ph === 'clue') { S.clue = String(a.t || '').slice(0, 60); S.ph = 'guess'; S.peek = false; } break;
        case 'slide': {
          if (S.ph !== 'guess') return;
          const v = Math.max(0, Math.min(100, Math.round(+a.v || 0)));
          if (S.local) { if (host) S.shared = v; }
          else if (me != null && me !== S.turn && !S.gs[me]?.l) S.gs[me] = { v, l: 0 };
          break;
        }
        case 'lock': {
          if (S.ph !== 'guess') return;
          if (S.local) { if (host) this.finish(S); return; }
          if (me == null || me === S.turn) return;
          S.gs[me] = { v: S.gs[me]?.v ?? 50, l: 1 };
          if (S.sides.every((_, i) => i === S.turn || S.gs[i]?.l)) this.finish(S);
          break;
        }
        case 'finish': if (host && S.ph === 'guess') this.finish(S); break;
        case 'next': if (host && S.ph === 'res') {
          S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          if (S.lap > S.laps) S.ph = 'over'; else newTurn(S);
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    finish(S) {
      const res = {};
      if (S.local) {
        const p = ptsFor(Math.abs(S.shared - S.target));
        S.sides.forEach((s, i) => { s.s += p; res[i] = p; });
      } else {
        let sum = 0, n = 0;
        S.sides.forEach((s, i) => { if (i === S.turn) return; const g = S.gs[i]; const p = g ? ptsFor(Math.abs(g.v - S.target)) : 0; s.s += p; res[i] = p; sum += p; n++; });
        const pp = n ? Math.round(sum / n) : 0; S.sides[S.turn].s += pp; res[S.turn] = pp;
      }
      S.res = res; S.ph = 'res';
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') {
        const best = Math.max(...S.sides.map(s => s.s)), w = S.sides.filter(s => s.s === best);
        return out + `<div class="qcard"><div class="q" style="font-size:34px">🏆 ${w.map(s => esc(s.n)).join(' و ')} ${w.length > 1 ? 'تعادل!' : 'على نفس الموجة!'}</div></div>`;
      }
      const me = App.mySide(), P = S.sides[S.turn];
      const amP = S.local ? false : me === S.turn;
      out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 10px">الموجّه: <span style="color:${P.c}">${esc(P.n)}</span> · الدور ${toAr(S.lap)} من ${toAr(S.laps)}</p>`;
      if (S.ph === 'clue') {
        if (S.local) {
          out += S.peek ? dial(S, { target: S.target }) + `<p class="center">تذكر المكان، وقل تلميحك بصوت عالي</p><div class="center"><button class="btn" data-act='{"k":"peek"}'>خبّ الهدف</button></div>`
            : dial(S, {}) + `<div class="qcard" style="margin-top:12px"><div class="q">${esc(P.n)} بس يشوف الهدف</div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn w" data-act='{"k":"peek"}'>ورني الهدف</button><button class="btn g" data-act='{"k":"clue","t":""}'>قلت التلميح، خمنوا</button></div></div>`;
        } else if (amP) {
          out += dial(S, { target: myTarget(S) }) + `<form class="row" style="margin-top:14px" data-ui="clue"><input id="wvc" class="grow" maxlength="60" autocomplete="off" placeholder="تلميح واحد يدل على مكان الهدف"><button class="btn g">أرسل التلميح</button></form>`;
        } else out += dial(S, {}) + `<p class="center mut">ننتظر ${esc(P.n)} يكتب التلميح…</p>`;
      } else if (S.ph === 'guess') {
        const myG = S.gs[me];
        const needles = S.local ? [[S.shared, '#fbf1dc']] : Object.entries(S.gs).map(([i, g]) => [g.v, S.sides[i]?.c]);
        out += `${S.clue ? `<div class="qcard" style="margin-bottom:12px"><div class="meta">التلميح</div><div class="q" style="font-family:var(--t);font-weight:400;font-size:36px">${esc(S.clue)}</div></div>` : ''}${dial(S, { needles })}`;
        const canSlide = S.local ? ctx.host : (me != null && !amP && !myG?.l);
        if (canSlide) out += `<input type="range" min="0" max="100" value="${S.local ? S.shared : myG?.v ?? 50}" id="wvs" data-nokeep data-ch="slide" aria-label="المؤشر" style="direction:ltr;margin-top:12px;accent-color:#ffc93c;padding:0;height:44px;border:0;background:transparent">
          <div class="center" style="margin-top:8px"><button class="btn g" data-act='{"k":"lock"}'>${S.local ? 'ثبّتوا الجواب' : 'ثبّت'}</button></div>`;
        else if (!S.local) out += `<p class="center mut">${amP ? 'الباقين يخمنون…' : 'ثبّت جوابك، ننتظر الباقين'}</p>`;
        if (ctx.host && !S.local) out += `<div class="center" style="margin-top:8px"><button class="btn s k" data-act='{"k":"finish"}'>اكشف الحين</button></div>`;
      } else if (S.ph === 'res') {
        const needles = S.local ? [[S.shared, '#fbf1dc']] : Object.entries(S.gs).map(([i, g]) => [g.v, S.sides[i]?.c]);
        out += `${S.clue ? `<p class="center" style="font-size:22px;font-weight:800">التلميح: «${esc(S.clue)}»</p>` : ''}${dial(S, { target: S.target, needles })}
          <div class="row" style="justify-content:center;margin-top:10px">${Object.entries(S.res).map(([i, p]) => `<span class="pill" style="background:${S.sides[i].c};color:#fff">${esc(S.sides[i].n)} +${toAr(p)}</span>`).join('')}</div>`;
        if (ctx.host) out += `<div class="center" style="margin-top:14px"><button class="btn" data-act='{"k":"next"}'>التالي ←</button></div>`;
      }
      return out;
    },
    ui: {
      clue() { const t = (App.drafts.wvc || '').trim(); if (!t) return; App.drafts.wvc = ''; App.act({ k: 'clue', t }); },
      slide(el) { App.act({ k: 'slide', v: +el.value }); }
    }
  });
})();
