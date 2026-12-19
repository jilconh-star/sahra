/* مع الأغلبية — جاوب مثل ما يجاوب أغلبهم. اللي جوابهم مع الأغلبية ياخذون نقطة */
(() => {
  let qs = null;
  async function load() {
    if (qs) return;
    const [h, f] = await Promise.all([loadData('herd'), loadData('feud')]);
    qs = [...new Set([...h, ...f.map(x => x[0])])];
  }
  function newRound(S) {
    const P = App.bank.herd;
    if (P.i >= P.qs.length) P.qs = [...P.qs, ...Fresh.take('herd', qs, 15, x => x)];
    S.q = P.qs[P.i++];
    Kit.col.begin(S, S.sides.map((_, i) => i), 'write');
    S.gr = null; S.mg = -1;
  }
  function points(S) {
    const pts = S.sides.map(() => 0);
    if (!S.gr) return pts;
    const mx = Math.max(0, ...S.gr.map(g => g.who.length)), top = S.gr.filter(g => g.who.length === mx);
    if (mx >= 2 && top.length === 1) top[0].who.forEach(i => pts[i] = 1);
    return pts;
  }

  App.register({
    id: 'herd', title: 'مع الأغلبية', color: '#f4a6c8', ai: false,
    desc: 'سؤال سهل وجوابه مفتوح. الشطارة إنك تجاوب مثل ما يجاوب أغلب ربعك.',
    tags: ['٣ لاعبين وأكثر', 'خفيفة وسريعة'],
    icon: `<svg viewBox="0 0 120 110"><g stroke="#0d0a12" stroke-width="4"><circle cx="30" cy="40" r="17" fill="#fbf1dc"/><circle cx="60" cy="40" r="17" fill="#fbf1dc"/><circle cx="90" cy="40" r="17" fill="#ff5a4e"/><rect x="14" y="64" width="62" height="34" rx="10" fill="#a6e05a"/><rect x="82" y="64" width="24" height="34" rx="10" fill="#ffc93c"/></g><g fill="#0d0a12"><circle cx="25" cy="38" r="3"/><circle cx="35" cy="38" r="3"/><circle cx="55" cy="38" r="3"/><circle cx="65" cy="38" r="3"/><circle cx="85" cy="38" r="3"/><circle cx="95" cy="38" r="3"/></g><path d="M34 81l8 8 14-16" stroke="#0d0a12" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    how: 'يطلع سؤال مثل «أكثر لون تحبه؟» أو «حيوان يعيش بالبحر؟». كل واحد يكتب جوابه بالسر. بعدين ننجمع الأجوبة المتشابهة، والجواب اللي كتبه أكثر عدد ياخذ أصحابه <b>نقطة</b>. لو تعادلت أكبر مجموعتين محد ياخذ. يعني لا تكون مبدع، كن مثل الأغلبية! 🐑',
    sides: { kind: 'players', min: 3, max: 12, def: 4, minOnline: 3 },
    unit: 'سؤال',
    settings: [{ id: 'rounds', label: 'عدد الأسئلة', type: 'seg', opts: [[6, '٦'], [10, '١٠'], [15, '١٥']], def: 10 }],
    async preload() { await load(); },
    bankLeft() { return qs ? Fresh.left('herd', qs, x => x) : null; },
    async start(st, sides, pl, { online }) {
      await load();
      App.bank.herd = { qs: Fresh.take('herd', qs, st.rounds, x => x), i: 0 };
      const S = { sides, local: !online, round: 1, rounds: st.rounds };
      newRound(S);
      return S;
    },
    pub(S) { return S.ph === 'write' ? { ...S, cv: Kit.col.mask(S) } : S; },
    act(S, pid, a) {
      const host = pid === 'H';
      switch (a.k) {
        case 'pv': if (S.local && host) S.shown = true; break;
        case 'put': {
          if (S.ph !== 'write') return;
          const t = String(a.t || '').trim().slice(0, 40); if (!t) return;
          if (Kit.col.put(S, Kit.col.actor(S, pid), t)) { S.gr = Kit.groups(Object.entries(S.cv)); S.ph = 'res'; }
          break;
        }
        case 'force': if (host && S.ph === 'write' && Object.keys(S.cv).length) { S.gr = Kit.groups(Object.entries(S.cv)); S.ph = 'res'; } break;
        case 'merge': {
          if (!host || S.ph !== 'res' || !S.gr[a.g]) return;
          if (S.mg < 0 || !S.gr[S.mg]) { S.mg = a.g; return; }
          if (S.mg === a.g) { S.mg = -1; return; }
          const A = S.gr[S.mg], B = S.gr[a.g];
          A.who.push(...B.who); A.alts.push(...B.alts); S.gr.splice(a.g, 1); S.mg = -1;
          break;
        }
        case 'next': {
          if (!host || S.ph !== 'res') return;
          points(S).forEach((p, i) => S.sides[i].s += p);
          if (S.round >= S.rounds) S.ph = 'over'; else { S.round++; newRound(S); }
          break;
        }
        case 'adj': if (host && S.sides[a.i]) S.sides[a.i].s += a.d; break;
      }
    },
    view(S, ctx) {
      let out = App.scores(S, { adj: ctx.host, step: 1 });
      if (S.ph === 'over') return out + Kit.over(S, 'مع الأغلبية دايم!');
      out += `<div class="qcard"><div class="meta">السؤال ${toAr(S.round)} من ${toAr(S.rounds)}</div><div class="q">${esc(S.q)}</div></div>`;
      if (S.ph === 'write') {
        out += Kit.col.view(S, ctx, () => `<form class="row" style="margin-top:12px" data-ui="put"><input id="hda" class="grow" maxlength="40" autocomplete="off" placeholder="أول جواب يجي في بالك"><button class="btn g">${ctx.local ? 'تم، مرر' : 'أرسل'}</button></form>
          <p class="mut small center" style="margin:6px 0 0">حاول تكتب الجواب اللي بيكتبه أغلبهم</p>`, { gate: 'اكتب جوابك بالسر' });
        return out;
      }
      const pts = points(S), gr = S.gr.map((g, k) => [g, k]).sort((a, b) => b[0].who.length - a[0].who.length);
      out += `<div class="col" style="margin-top:14px;gap:8px">${gr.map(([g, k]) => {
        const win = pts[g.who[0]] > 0, lone = g.who.length === 1;
        return `<div class="panel row" ${ctx.host ? `data-act='{"k":"merge","g":${k}}' role="button" tabindex="0" style="cursor:pointer;` : 'style="'}padding:10px 14px;${win ? 'background:#173d36;border-color:var(--teal)' : ''}${S.mg === k ? ';outline:3px solid var(--yel)' : ''}">
          <b class="grow" style="font-size:20px">${esc(g.alts.join(' / '))} ${win ? '✓' : lone ? '🐪' : ''}</b><span class="mid" style="margin:0">${g.who.map(i => `<span class="pill" style="background:${S.sides[i].c};color:#fff">${esc(S.sides[i].n)}</span>`).join('')}</span></div>`;
      }).join('')}</div>`;
      out += pts.some(Boolean) ? Kit.pills(S, pts) : '<p class="center" style="font-weight:800">ما فيه أغلبية واضحة، محد ياخذ نقطة هالمرة</p>';
      if (ctx.host) out += `<p class="mut small center" style="margin:4px 0 0">لو جوابين نفس المعنى وما انجمعوا، اضغط عليهم الاثنين ونجمعهم.</p>`;
      out += Kit.hostBtn(ctx, `<button class="btn" data-act='{"k":"next"}'>${S.round >= S.rounds ? 'النتيجة النهائية' : 'السؤال التالي ←'}</button>`);
      return out;
    },
    ui: { put() { const t = App.take('hda'); if (t) App.act({ k: 'put', t }); } }
  });
})();
