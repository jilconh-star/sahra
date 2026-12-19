/* صدق ولا كذب — اكتب ٣ معلومات عنك، وحدة منها كذب، وخلهم يكشفونها */
(() => {
  const IDEAS = ['سافرت لـ…', 'مرة أكلت…', 'عندي موهبة…', 'وأنا صغير…', 'أخاف من…', 'قابلت مرة…', 'انكسر لي…', 'أول شغلة اشتغلتها…', 'أكره أكلة…', 'ضعت مرة في…', 'فزت مرة بـ…', 'عندي عادة غريبة…', 'أحفظ…', 'نمت مرة في…', 'أكثر شي صرفت عليه…'];
  function newTurn(S) {
    S.st = null; S.lie = null; S.ph = 'write'; S.shown = false; S.cv = {}; S.cw = []; S.res = null;
  }
  function score(S) {
    const pts = S.sides.map(() => 0);
    Object.entries(S.cv).forEach(([v, t]) => { if (t === S.lie) pts[+v] += 1; else pts[S.turn] += 1; });
    pts.forEach((p, i) => S.sides[i].s += p);
    S.res = pts; S.ph = 'res';
  }

  App.register({
    id: 'truth', title: 'صدق ولا كذب', color: '#e9dcc0', ai: false,
    desc: 'قل ٣ معلومات عن نفسك، وحدة منها كذبة. قدروا يكشفونك؟',
    tags: ['٣ لاعبين وأكثر', 'تعرّف عليهم'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="10" y="10" width="100" height="24" rx="8" fill="#25c2a6"/><rect x="10" y="42" width="100" height="24" rx="8" fill="#ff5a4e"/><rect x="10" y="74" width="100" height="24" rx="8" fill="#25c2a6"/></g><g font-family="Lalezar" font-size="18" fill="#fff"><text x="96" y="28" text-anchor="end">صدق</text><text x="96" y="60" text-anchor="end">كذب</text><text x="96" y="92" text-anchor="end">صدق</text></g></svg>`,
    how: 'كل دور واحد يكتب <b>٣ معلومات عن نفسه</b>: اثنتين صدق ووحدة كذب، ويحدد الكذبة بالسر. الباقين يقرونها ويسألونه أسئلة، وبعدين كل واحد يصوّت على اللي يحسها الكذبة. اللي يكشفها ياخذ <b>نقطة</b>، وصاحب الدور ياخذ نقطة عن كل واحد انخدع. أحلى لعبة لو تبون تعرفون عن بعض أشياء ما تتوقعونها!',
    sides: { kind: 'players', min: 3, max: 10, def: 4, minOnline: 3 },
    settings: [{ id: 'laps', label: 'كم مرة كل واحد يكتب', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين']], def: 1 }],
    async start(st, sides, pl, { online }) {
      const S = { sides, local: !online, turn: 0, lap: 1, laps: st.laps };
      newTurn(S);
      return S;
    },
    pub(S) { return S.ph === 'res' || S.ph === 'over' ? S : { ...S, lie: null, cv: Kit.col.mask(S) }; },
    act(S, pid, a) {
      const host = pid === 'H', me = App.sideOf(S, pid);
      const isT = S.local ? host : me === S.turn;
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'write': {
          if (S.ph !== 'write' || !isT || !Array.isArray(a.s) || a.s.length !== 3 || ![0, 1, 2].includes(a.l)) return;
          const st = a.s.map(x => String(x || '').trim().slice(0, 120));
          if (st.some(x => !x)) return;
          S.st = st; S.lie = a.l;
          Kit.col.begin(S, S.sides.map((_, i) => i).filter(i => i !== S.turn), 'vote');
          break;
        }
        case 'put': if (S.ph === 'vote' && [0, 1, 2].includes(a.t) && Kit.col.put(S, Kit.col.actor(S, pid), a.t)) score(S); break;
        case 'force': if (host && S.ph === 'vote' && Object.keys(S.cv).length) score(S); break;
        case 'next': if (host && S.ph === 'res') {
          S.turn++; if (S.turn >= S.sides.length) { S.turn = 0; S.lap++; }
          if (S.lap > S.laps) S.ph = 'over'; else newTurn(S);
        } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1, turn: S.turn });
      if (S.ph === 'over') return out + Kit.over(S, 'أكبر كذّاب… قصدي فاز! 😄');
      const T = S.sides[S.turn], me = ctx.local ? null : App.mySide();
      out += `<p class="center" style="font-weight:800;font-size:20px;margin:0 0 10px">دور <span style="color:${T.c}">${esc(T.n)}</span></p>`;
      if (S.ph === 'write') {
        const isT = ctx.local || me === S.turn;
        if (ctx.local && !S.shown) return out + Kit.gate(T.n, 'اكتب ٣ معلومات عنك وحدد الكذبة بالسر');
        if (!isT) return out + `<div class="qcard"><div class="q">${esc(T.n)} يكتب ٣ معلومات عن نفسه…</div><p style="margin:6px 0 0">وحدة منها كذبة. جهّزوا أسئلتكم!</p></div>`;
        const lie = App.ttLie;
        out += `<div class="panel col"><b>اكتب ٣ معلومات عنك، وحدة منها كذبة:</b>
          ${[0, 1, 2].map(k => `<div class="row"><span class="dot" style="background:#ffc93c">${toAr(k + 1)}</span><input id="tt${k}" class="grow" maxlength="120" autocomplete="off" placeholder="${esc(IDEAS[(S.turn * 3 + k + S.lap) % IDEAS.length])}">
            <button type="button" class="btn s ${lie === k ? 'r' : 'k'}" data-ui="lie" data-l="${k}">${lie === k ? 'الكذبة ✓' : 'هذي الكذبة'}</button></div>`).join('')}
          <button class="btn g" data-ui="send">جاهز</button>
          <p class="mut small" style="margin:0">أفكار: ${IDEAS.slice(0, 8).join(' · ')}</p></div>`;
        return out;
      }
      const list = (hl) => `<div class="col" style="gap:8px;margin-top:12px">${S.st.map((t, k) => `<div class="panel row" style="padding:10px 14px;${hl === k ? 'background:#3a1f26;border-color:var(--red)' : hl != null ? 'background:#173d36;border-color:var(--teal)' : ''}"><span class="dot" style="background:#ffc93c">${toAr(k + 1)}</span><b class="grow" style="font-size:19px">${esc(t)}</b>${hl === k ? '<b style="color:#ffb3ab">كذب ✕</b>' : hl != null ? '<b style="color:var(--teal)">صدق ✓</b>' : ''}</div>`).join('')}</div>`;
      if (S.ph === 'vote') {
        out += list(null);
        out += `<p class="center mut" style="margin:10px 0 0">اسألوا ${esc(T.n)} أسئلة، وبعدين صوّتوا: أي وحدة الكذبة؟</p>`;
        out += Kit.col.view(S, ctx, i => `<p class="center" style="font-weight:800;margin:12px 0 0">${ctx.local ? esc(S.sides[i].n) + '، ' : ''}أي وحدة الكذبة؟</p><div class="mid">${[0, 1, 2].map(k => `<button class="btn w" style="min-width:90px;font-size:22px" data-act='{"k":"put","t":${k}}'>${toAr(k + 1)}</button>`).join('')}</div>`,
          { gate: 'صوّت بالسر', spect: `${esc(T.n)} ينتظر تصويتكم 😏` });
        return out;
      }
      out += list(S.lie);
      const caught = Object.entries(S.cv).filter(([, t]) => t === S.lie).map(([v]) => +v), fooled = Object.entries(S.cv).filter(([, t]) => t !== S.lie).map(([v]) => +v);
      out += `<div class="panel col" style="margin-top:12px;gap:6px">${caught.length ? `<div>🕵️ كشفوه: ${Kit.names(S, caught)}</div>` : ''}${fooled.length ? `<div>😅 انخدعوا: ${Kit.names(S, fooled)}</div>` : ''}</div>`;
      out += Kit.pills(S, S.res);
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>التالي ←</button>`);
    },
    ui: {
      lie(el) { App.ttLie = +el.dataset.l; App.render(); },
      send() {
        const s = [0, 1, 2].map(k => (document.getElementById('tt' + k)?.value || App.drafts['tt' + k] || '').trim());
        if (s.some(x => !x)) { toast('اكتب الثلاث معلومات'); return; }
        if (![0, 1, 2].includes(App.ttLie)) { toast('حدد أي وحدة الكذبة'); return; }
        const l = App.ttLie; App.ttLie = null; [0, 1, 2].forEach(k => App.take('tt' + k));
        App.act({ k: 'write', s, l });
      }
    }
  });
})();
