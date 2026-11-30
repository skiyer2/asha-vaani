/*
 * ASHA Vaani – offline-first storage.
 * Every visit is saved on the phone first, then queued and synced when the network returns.
 */
(function (root) {
  'use strict';
  const K = { visits: 'av.visits', queue: 'av.queue', people: 'av.people', state: 'av.state', settings: 'av.settings' };
  const listeners = [];
  let forceOffline = false, syncing = false;

  function get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
  const online = () => !forceOffline && navigator.onLine !== false;
  const emit = () => listeners.forEach(fn => fn(status()));

  function status() { return { online: online(), pending: get(K.queue, []).length }; }
  function visits() { return get(K.visits, []); }

  function saveVisit(v) {
    const list = visits().filter(x => x.id !== v.id);
    list.unshift(v); set(K.visits, list.slice(0, 500));
    const q = get(K.queue, []); if (!q.includes(v.id)) q.push(v.id); set(K.queue, q);
    emit(); sync();
  }

  async function sync() {
    if (syncing || !online()) { emit(); return; }
    syncing = true;
    try {
      const q = get(K.queue, []);
      for (const id of q.slice()) {
        const v = visits().find(x => x.id === id);
        if (!v) { set(K.queue, get(K.queue, []).filter(x => x !== id)); continue; }
        const r = await fetch('/api/visits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
        if (!r.ok) break;
        set(K.queue, get(K.queue, []).filter(x => x !== id));
        set(K.visits, visits().map(x => x.id === id ? Object.assign(x, { synced: true }) : x));
      }
    } catch (e) { /* still offline – try later */ }
    syncing = false; emit();
  }

  function people(seed) { return seed.concat(get(K.people, [])); }
  function addPerson(b) { const l = get(K.people, []); l.push(b); set(K.people, l); }

  /** Per-household visit state: next due date and last visit. */
  function personState(id) { return get(K.state, {})[id] || {}; }
  function setPersonState(id, patch) { const s = get(K.state, {}); s[id] = Object.assign(s[id] || {}, patch); set(K.state, s); }

  function settings() { return get(K.settings, { lang: 'kn', muted: false }); }
  function saveSettings(p) { set(K.settings, Object.assign(settings(), p)); }
  function setForceOffline(v) { forceOffline = !!v; if (!v) sync(); emit(); }
  function resetLocal() { Object.values(K).filter(k => k !== K.settings).forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); emit(); }

  root.addEventListener && root.addEventListener('online', sync);
  root.addEventListener && root.addEventListener('offline', emit);
  setInterval(sync, 20000);

  root.AV = root.AV || {};
  root.AV.store = { status, visits, saveVisit, sync, people, addPerson, personState, setPersonState, settings, saveSettings,
    setForceOffline, resetLocal, onChange: fn => listeners.push(fn), isForcedOffline: () => forceOffline };
})(typeof self !== 'undefined' ? self : this);
