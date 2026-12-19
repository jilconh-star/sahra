/* أدوات مشتركة للألعاب: أسرار كل لاعب، تمرير الجوال، جمع الأجوبة بالسر، الأصوات */
const Kit = {
  /* ----- الأسرار: كل لاعب يوصله سرّه مشفّر بمعرّفه، والباقين ما يشوفونه ----- */
  h32(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
  rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
  seal(v, key) {
    const b = new TextEncoder().encode(JSON.stringify(v)), r = this.rng(this.h32(key));
    let s = ''; for (const x of b) s += String.fromCharCode(x ^ (r() * 256 | 0));
    return btoa(s);
  },
  open(str, key) {
    try {
      const raw = atob(str), r = this.rng(this.h32(key)), b = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i) ^ (r() * 256 | 0);
      return JSON.parse(new TextDecoder().decode(b));
    } catch { return null; }
  },
  salt() { return Math.random().toString(36).slice(2, 10); },
  /* للنشر: سر كل لاعب بمفتاحه. fn(side, pid) ترجع السر أو null */
  px(S, fn) {
    const o = {};
    for (const [pid, p] of Object.entries(S.pl || {})) {
      if (p.side == null) continue;
      const v = fn(p.side, pid);
      if (v != null) o[pid] = this.seal(v, pid + '|' + S.salt);
    }
    return o;
  },
  /* سرّي أنا: المضيف يحسبه من الحالة، واللاعب يفك المشفّر */
  mine(S, fn) {
    if (S.px) { const v = S.px[App.pid]; return v ? this.open(v, App.pid + '|' + S.salt) : null; }
    const me = App.mySide(); return me == null ? null : fn(me, App.pid);
  },
  pidOf(S, side) { return Object.keys(S.pl || {}).find(k => S.pl[k].side === side) || null; },

  /* ----- شاشات مشتركة ----- */
  gate(name, sub, btn) {
    return `<div class="qcard"><div class="meta">مرروا الجوال لـ</div><div class="q" style="font-size:38px;font-family:var(--t);font-weight:400">${esc(name)}</div>
      <p style="margin:6px 0 14px">${sub || 'محد يطل على الشاشة!'}</p><button class="btn g" data-act='{"k":"pv"}'>${btn || 'أنا ' + esc(name) + '، ورني'}</button></div>`;
  },
  over(S, word) {
    const best = Math.max(...S.sides.map(s => s.s)), w = S.sides.filter(s => s.s === best);
    return `<div class="qcard"><div class="q" style="font-size:34px">🏆 ${w.map(s => esc(s.n)).join(' و ')} ${w.length > 1 ? 'تعادل!' : word || 'فاز!'}</div><div class="meta">تبون تكملون؟ «إنهاء» وابدأوا من جديد، وتجيكم أسئلة ما شفتوها.</div></div>`;
  },
  hostBtn(ctx, html) { return ctx.host ? `<div class="mid" style="margin-top:14px">${html}</div>` : ''; },
  pills(S, pts) { return `<div class="mid">${pts.map((p, i) => p ? `<span class="pill" style="background:${S.sides[i].c};color:#fff">${esc(S.sides[i].n)} ${p > 0 ? '+' : ''}${toAr(p)}</span>` : '').join('')}</div>`; },
  names(S, list) { return list.map(i => `<b style="color:${S.sides[i]?.c}">${esc(S.sides[i]?.n)}</b>`).join('، '); },
  /* أزرار أسماء اللاعبين */
  who(S, list, act, opt = {}) {
    return `<div class="mid">${list.map(i => {
      const s = S.sides[i], on = opt.on === i, off = opt.off?.includes(i);
      return `<button type="button" class="btn ${on ? '' : 'w'}" style="${on ? `background:${s.c};color:#fff` : ''};min-width:110px" ${off ? 'disabled' : `data-act='${JSON.stringify({ ...act, t: i })}'`}>${esc(s.n)}${opt.tag?.(i) || ''}</button>`;
    }).join('')}</div>`;
  },

  /* ----- جمع أجوبة بالسر: أونلاين كل واحد من جواله، وبجهاز واحد بالتمرير ----- */
  col: {
    begin(S, who, ph) { S.ph = ph; S.cw = who; S.cv = {}; S.pi = 0; S.shown = false; },
    actor(S, pid) { return S.local ? (pid === 'H' ? S.cw[S.pi] : null) : App.sideOf(S, pid); },
    /* ترجع true لو الكل خلص */
    put(S, side, v) {
      if (side == null || !S.cw.includes(side)) return false;
      S.cv[side] = v;
      if (S.local) { S.pi++; S.shown = false; }
      return S.cw.every(i => i in S.cv);
    },
    mask(S) { return Object.fromEntries(Object.keys(S.cv || {}).map(k => [k, 1])); },
    left(S) { return S.cw.filter(i => !(i in S.cv)); },
    /* العرض: input(side) يرجع شاشة الإدخال */
    view(S, ctx, input, o = {}) {
      if (S.local) {
        const cur = S.cw[S.pi];
        if (cur == null) return '';
        return S.shown ? input(cur) : Kit.gate(S.sides[cur].n, o.gate);
      }
      const me = App.mySide(), left = this.left(S);
      let out = '';
      if (me != null && S.cw.includes(me) && !(me in S.cv)) out += input(me);
      else if (me != null && S.cw.includes(me)) out += `<div class="okbox" style="justify-content:center;margin-top:12px">✓ ${o.done || 'وصل! ننتظر الباقين'}</div>`;
      else out += `<p class="center mut" style="margin-top:12px">${o.spect || 'الباقين يجاوبون…'}</p>`;
      if (left.length) out += `<p class="center mut small" style="margin:10px 0 0">ننتظر: ${Kit.names(S, left)}</p>`;
      if (ctx.host && left.length && Object.keys(S.cv).length) out += `<div class="mid"><button class="btn s k" data-act='{"k":"force"}'>كمّل بدون المتأخرين</button></div>`;
      return out;
    }
  },

  /* أطول تسلسل مرتب (للترتيب) */
  lis(a) {
    const t = [];
    for (const x of a) { let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < x) lo = m + 1; else hi = m; } t[lo] = x; }
    return t.length;
  },
  /* نجمع الأجوبة المتشابهة مع بعض */
  groups(entries) {
    const g = [];
    for (const [side, text] of entries) {
      const t = String(text || '').trim(); if (!t) continue;
      const hit = g.find(x => x.alts.some(a => similar(t, a)));
      if (hit) { hit.who.push(+side); if (!hit.alts.includes(t)) hit.alts.push(t); }
      else g.push({ t, alts: [t], who: [+side] });
    }
    return g;
  },

  /* ----- أصوات بسيطة ----- */
  ac: null,
  sfx(kind) {
    try {
      const ac = this.ac || (this.ac = new (window.AudioContext || window.webkitAudioContext)());
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.connect(g); g.connect(ac.destination);
      if (kind === 'boom') {
        const n = ac.createBufferSource(), buf = ac.createBuffer(1, ac.sampleRate * .8, ac.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
        n.buffer = buf; const ng = ac.createGain(); ng.gain.value = .9; n.connect(ng); ng.connect(ac.destination); n.start(t);
        o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(30, t + .6);
        g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.start(t); o.stop(t + .7);
        navigator.vibrate?.(500);
      } else if (kind === 'tick') {
        o.type = 'square'; o.frequency.value = 900; g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.start(t); o.stop(t + .06);
      } else {
        o.type = 'triangle'; o.frequency.setValueAtTime(kind === 'bad' ? 220 : 660, t); if (kind !== 'bad') o.frequency.setValueAtTime(880, t + .09);
        g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .25); o.start(t); o.stop(t + .26);
      }
    } catch {}
  }
};
