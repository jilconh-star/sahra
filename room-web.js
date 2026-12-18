/* سهرة — غرف أونلاين للنسخة المستقلة (برا Claude).
   تقدم نفس واجهة claude.use('room') اللي يستخدمها الموقع، لكن فوق خوادم MQTT عامة ومجانية.
   نتصل بخادمين مع بعض: لو واحد طاح يكمل الثاني. ما يحتاج أي حساب ولا تسجيل. */
(() => {
  const qs = new URLSearchParams(location.search);
  const BROKERS = (qs.get('broker') || '').split(',').filter(Boolean);
  const LIST = BROKERS.length ? BROKERS : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  const BASE = 'sahra-games-k7q2/v1/';
  const me = 'p' + Math.random().toString(36).slice(2, 12);
  const STALE = 75e3, BEAT = 20e3;
  const rooms = new Map();

  function mkRoom(name) {
    const topic = BASE + name + '/', myTopic = topic + me;
    let mine = {}, myFrozen = Object.freeze({}), myAt = Date.now(), closed = false, seq = 0, pubT = 0, emitT = 0, last = null;
    const remote = new Map();               // peer -> {p, n, t, at}
    const peerLis = new Set(), connLis = new Set();
    let wasConn = false;
    const isConn = () => clients.some(c => c.connected);
    const fireConn = () => { const c = isConn(); if (c !== wasConn) { wasConn = c; connLis.forEach(f => { try { f(c); } catch (e) { console.error(e); } }); } };
    const snapshot = () => {
      const arr = [Object.freeze({ peer: me, presence: myFrozen, sameTab: true, isMe: true, kind: 'viewer', by: null, guest: false, updatedAt: myAt })];
      for (const [peer, r] of remote) arr.push(Object.freeze({ peer, presence: r.p, sameTab: false, isMe: false, kind: 'viewer', by: null, guest: false, updatedAt: r.at }));
      return Object.freeze(arr);
    };
    const emit = () => {
      if (emitT) return;
      emitT = setTimeout(() => {
        emitT = 0; if (closed) return;
        last = snapshot();
        peerLis.forEach(f => { try { f({ peers: last, joined: [], left: [], updated: [] }); } catch (e) { console.error(e); } });
      }, 16);
    };
    const body = () => JSON.stringify({ p: mine, n: seq, t: Date.now() });
    const pubOne = c => { if (c.connected && Object.keys(mine).length) c.publish(myTopic, body(), { retain: true, qos: 0 }); };
    const pubAll = () => { pubT = 0; seq++; clients.forEach(pubOne); };
    const onMsg = (t, buf) => {
      if (closed || !t.startsWith(topic)) return;
      const id = t.slice(topic.length); if (!id || id === me || id.includes('/')) return;
      const s = buf.toString();
      if (!s) { if (remote.delete(id)) emit(); return; }
      let m; try { m = JSON.parse(s); } catch { return; }
      if (!m || typeof m.p !== 'object' || m.p === null || Array.isArray(m.p)) return;
      if (Date.now() - (+m.t || 0) > 3600e3) return;         // رسالة قديمة محفوظة من جهاز طلع من زمان
      const cur = remote.get(id);
      if (cur && (cur.n > m.n || (cur.n === m.n && cur.t >= m.t))) return;   // نفس الرسالة من الخادم الثاني
      const same = cur && cur.n === m.n;
      remote.set(id, { p: same ? cur.p : Object.freeze(m.p), n: m.n, t: m.t, at: same ? cur.at : Date.now(), seen: Date.now() });
      if (!same) emit();
    };
    const clients = LIST.map(url => {
      const c = mqtt.connect(url, {
        clientId: me + Math.random().toString(36).slice(2, 6), clean: true, keepalive: 30,
        reconnectPeriod: 2500, connectTimeout: 9000, protocolVersion: 4,
        will: { topic: myTopic, payload: '', retain: true, qos: 0 }
      });
      c.on('connect', () => { c.subscribe(topic + '+', { qos: 0 }); pubOne(c); fireConn(); });
      c.on('close', fireConn); c.on('offline', fireConn);
      c.on('error', e => console.warn('mqtt', url, e?.message));
      c.on('message', onMsg);
      return c;
    });
    const beat = setInterval(() => {
      if (closed) return;
      clients.forEach(pubOne);
      const now = Date.now(); let ch = false;
      for (const [id, r] of remote) if (now - r.seen > STALE) { remote.delete(id); ch = true; }
      if (ch) emit();
    }, BEAT);
    const api = {
      name,
      async presence(patch) {
        if (closed) throw { code: 'invalid_argument', message: 'room left' };
        if (!patch || typeof patch !== 'object') throw { code: 'invalid_argument', message: 'patch' };
        const nm = { ...mine, ...patch }; for (const k in patch) if (patch[k] === null) delete nm[k];
        mine = nm; myFrozen = Object.freeze(JSON.parse(JSON.stringify(nm))); myAt = Date.now();
        if (!pubT) pubT = setTimeout(pubAll, 40);
        emit();
      },
      peers() { return last || (last = snapshot()); },
      onPeers(fn) { peerLis.add(fn); setTimeout(() => { if (peerLis.has(fn)) { last = snapshot(); fn({ peers: last, joined: last, left: [], updated: [] }); } }, 0); return () => peerLis.delete(fn); },
      connected: isConn,
      onConnection(fn) { connLis.add(fn); setTimeout(() => connLis.has(fn) && fn(isConn()), 0); return () => connLis.delete(fn); },
      on() { return () => {}; },
      async emit() {},
      async leave() {
        if (closed) return; closed = true; clearInterval(beat); clearTimeout(pubT); rooms.delete(name);
        peerLis.clear(); connLis.clear();
        await Promise.all(clients.map(c => new Promise(res => {
          if (c.connected) c.publish(myTopic, '', { retain: true, qos: 0 }, () => c.end(false, {}, res));
          else c.end(true, {}, res);
          setTimeout(res, 1500);
        })));
      }
    };
    addEventListener('pagehide', () => { if (!closed) clients.forEach(c => { try { if (c.connected) c.publish(myTopic, '', { retain: true, qos: 0 }); } catch {} }); });
    return api;
  }

  // الردهة: بالنسخة المستقلة ما نشارك أحد فيها (كل التواصل داخل غرفة الرمز)
  let lobMine = {};
  const lobby = {
    async presence(patch) { const nm = { ...lobMine, ...patch }; for (const k in patch) if (patch[k] === null) delete nm[k]; lobMine = nm; },
    peers() { return [Object.freeze({ peer: me, presence: Object.freeze({ ...lobMine }), sameTab: true, isMe: true, kind: 'viewer', by: null, guest: false, updatedAt: Date.now() })]; },
    onPeers(fn) { setTimeout(() => fn({ peers: lobby.peers(), joined: [], left: [], updated: [] }), 0); return () => {}; },
    connected: () => true,
    onConnection(fn) { setTimeout(() => fn(true), 0); return () => {}; },
    on() { return () => {}; }, async emit() {},
    async join(name) {
      if (!/^[a-z0-9][a-z0-9_.-]{0,47}$/.test(name)) throw { code: 'invalid_argument', message: 'name' };
      if (typeof mqtt === 'undefined') throw { code: 'not_permitted', message: 'mqtt missing' };
      if (!rooms.has(name)) rooms.set(name, mkRoom(name));
      return rooms.get(name);
    }
  };
  window.claude = { web: true, use: async n => (n === 'room' && typeof mqtt !== 'undefined' ? lobby : null) };
})();
