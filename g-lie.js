/* حقيقتين وكذبة — كل واحد يكتب ٣ معلومات عن نفسه وحدة منها كذبة، والباقين يحاولون يكشفونها */
(() => {
  const all = S => S.sides.map((_, i) => i);
  function beginWrite(S) { Kit.col.begin(S, all(S), 'write'); S.st = {}; S.order = []; S.ti = 0; S.res = null; }
  function startVote(S) {
    while (S.ti < S.order.length && !S.st[S.order[S.ti]]) S.ti++;
    if (S.ti >= S.order.length) { if (S.lap < S.laps) { S.lap++; beginWrite(S); } else S.ph = 'over'; return; }
    const t = S.order[S.ti];
    Kit.col.begin(S, all(S).filter(i => i !== t), 'vote');
    S.res = null;
  }
  function toVotes(S) { S.order = shuffle(Object.keys(S.st).map(Number)); S.ti = 0; startVote(S); }
  function tally(S) {
    const t = S.order[S.ti], l = S.st[t].l, right = [], wrong = [];
    Object.entries(S.cv).forEach(([s, v]) => (v === l ? right : wrong).push(+s));
    right.forEach(s => S.sides[s].s++);
    S.sides[t].s += wrong.length;
    S.res = { right, wrong, votes: { ...S.cv } };
    S.ph = 'res';
  }
  const tgt = S => S.order?.[S.ti];
  App.register({
    id: 'lie', title: 'حقيقتين وكذبة', color: '#ff7eb6', ai: false,
    desc: 'كل واحد يكتب ٣ معلومات عن نفسه: ثنتين صح وحدة كذب. تقدرون تكشفون الكذبة؟ وبتعرفون عن بعض أشياء ما كنتوا تدرون عنها!',
    tags: ['٢ وأكثر', 'سوالف وخداع'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4" stroke-linejoin="round"><rect x="10" y="10" width="100" height="24" rx="8" fill="#25c2a6"/><rect x="10" y="43" width="100" height="24" rx="8" fill="#25c2a6"/><rect x="10" y="76" width="100" height="24" rx="8" fill="#ff5a4e"/></g><g font-size="18" font-weight="900" fill="#0d0a12" text-anchor="middle"><text x="96" y="28">✓</text><text x="96" y="61">✓</text><text x="96" y="94" fill="#fff">✗</text></g></svg>`,
    how: 'كل لاعب يكتب <b>٣ معلومات عن نفسه</b>: ثنتين صحيحة ووحدة <b>كذبة</b>، ويحدد وش الكذبة. بعدين بالدور، تطلع معلومات كل واحد مخلوطة، والباقين يصوّتون بالسر وش يحسبون الكذبة. اللي يكشفها ياخذ <b>نقطة</b>، وصاحب المعلومات ياخذ <b>نقطة عن كل واحد انخدع</b>. نصيحة: خلّ كذبتك قريبة من الصدق، وحقيقتك الغريبة تخليهم يشكّون!',
    sides: { kind: 'players', min: 2, max: 12, def: 4, minOnline: 2 },
    unit: 'دور',
    settings: [{ id: 'laps', label: 'كم مرة لكل واحد', type: 'seg', opts: [[1, 'مرة'], [2, 'مرتين']], def: 1 }],
    async start(st, sides, pl, { online }) {
      const S = { sides, local: !online, lap: 1, laps: st.laps || 1, salt: Kit.salt() };
      beginWrite(S); return S;
    },
    pub(S) {
      const t = tgt(S), base = { ...S, st: null, cv: Kit.col.mask(S) };
      if (S.ph === 'write') return base;
      if (S.ph === 'vote') return { ...base, cur: { a: S.st[t].a } };
      if (S.ph === 'res') return { ...S, st: null, cur: S.st[t] };
      return { ...S, st: null };
    },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write' || !Array.isArray(a.a) || a.a.length !== 3 || ![0, 1, 2].includes(a.l)) return;
          const txt = a.a.map(x => String(x || '').trim().slice(0, 90));
          if (txt.some(x => !x)) return;
          const side = Kit.col.actor(S, pid); if (side == null || side in S.cv) return;
          const perm = shuffle([0, 1, 2]);
          S.st[side] = { a: perm.map(k => txt[k]), l: perm.indexOf(a.l) };
          if (Kit.col.put(S, side, 1)) toVotes(S);
          break;
        }
        case 'vote': {
          if (S.ph !== 'vote' || ![0, 1, 2].includes(a.v)) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), a.v)) tally(S);
          break;
        }
        case 'force': if (host) {
          if (S.ph === 'write' && Object.keys(S.st).length) toVotes(S);
          else if (S.ph === 'vote' && Object.keys(S.cv).length) tally(S);
        } break;
        case 'next': if (host && S.ph === 'res') { S.ti++; startVote(S); } break;
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'أشطر كذّاب 😏');
      if (S.ph === 'write') {
        out += `<div class="qcard"><div class="q">اكتب ٣ معلومات عن نفسك</div><p style="margin:6px 0 0">ثنتين صح ووحدة كذب، واضغط «الكذبة» جنب الكذبة</p></div>`;
        return out + Kit.col.view(S, ctx, side => `<form class="col" style="gap:8px;margin-top:12px" data-ui="put">${[0, 1, 2].map(k => `<div class="row" style="gap:6px"><input id="lie${k}" class="grow" maxlength="90" autocomplete="off" placeholder="${['مثلاً: عمري ما ركبت طيارة', 'مثلاً: عندي ٤ خوات', 'مثلاً: أكلت مرة ١٢ سمبوسة'][k]}"><button type="button" class="btn s ${App._liel === k ? 'r' : 'w'}" data-ui="liel" data-k="${k}">${App._liel === k ? 'كذبة ✗' : 'الكذبة؟'}</button></div>`).join('')}<button class="btn g">${ctx.local ? 'تم، مرر الجوال' : 'أرسل'}</button></form>`, { gate: 'اكتب معلوماتك بالسر', done: 'وصلت! ننتظر الباقين يكتبون' });
      }
      const t = tgt(S), T = S.sides[t], cur = S.cur || (S.st && { a: S.st[t].a, l: S.ph === 'res' ? S.st[t].l : null });
      out += `<div class="qcard" style="padding:12px"><div class="meta">${toAr(S.ti + 1)} من ${toAr(S.order.length)}</div><div class="q" style="font-size:28px"><span style="color:${T.c}">${esc(T.n)}</span> يقول:</div></div>`;
      if (S.ph === 'vote') {
        out += `<div class="col" style="gap:8px;margin-top:10px">${cur.a.map((x, k) => `<div class="panel" style="padding:12px 14px;font-size:19px"><b>${toAr(k + 1)}.</b> ${esc(x)}</div>`).join('')}</div>`;
        return out + Kit.col.view(S, ctx, side => `<p class="center" style="font-weight:800;margin:12px 0 0">${ctx.local ? esc(S.sides[side].n) + '، ' : ''}وش الكذبة؟</p><div class="mid">${[0, 1, 2].map(k => `<button type="button" class="btn w" style="min-width:90px;font-size:22px" data-act='{"k":"vote","v":${k}}'>${toAr(k + 1)}</button>`).join('')}</div>`,
          { gate: 'صوّت بالسر: وش الكذبة؟', done: 'وصل صوتك!', spect: App.mySide() === t ? 'هذي معلوماتك! شوف مين بينخدع 😏' : 'الباقين يصوّتون…' });
      }
      const R = S.res, L = cur.l;
      out += `<div class="col" style="gap:8px;margin-top:10px">${cur.a.map((x, k) => {
        const who = Object.entries(R.votes).filter(([, v]) => v === k).map(([s]) => esc(S.sides[s].n));
        return `<div class="panel row" style="padding:12px 14px;${k === L ? 'background:#5a1f2a;border-color:#ff5a4e' : ''}"><span class="grow" style="font-size:19px">${k === L ? '✗ كذبة: ' : '✓ '}${esc(x)}</span>${who.length ? `<span class="mut small">${who.join('، ')}</span>` : ''}</div>`;
      }).join('')}</div>`;
      out += `<p class="center" style="margin:10px 0 0">${R.right.length ? `كشفوها: ${Kit.names(S, R.right)} (+١)` : 'محد كشفها! 😈'}${R.wrong.length ? ` · ${esc(T.n)} خدع ${toAr(R.wrong.length)} (+${toAr(R.wrong.length)})` : ''}</p>`;
      const last = S.ti >= S.order.length - 1 && S.lap >= S.laps;
      return out + Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${last ? 'النتيجة النهائية' : 'اللي بعده ←'}</button>`);
    },
    ui: {
      liel(el) { App._liel = +el.dataset.k; App.render(); },
      put() {
        const a = [0, 1, 2].map(k => (document.getElementById('lie' + k)?.value || '').trim());
        if (a.some(x => !x)) { toast('اكتب الثلاث معلومات'); return; }
        if (App._liel == null) { toast('اختر وش الكذبة فيهم'); return; }
        App.act({ k: 'put', a, l: App._liel });
        App._liel = null; [0, 1, 2].forEach(k => { const el = document.getElementById('lie' + k); if (el) el.value = ''; });
      }
    }
  });
})();
