/*
 * ASHA Vaani – the voice conversation.
 *  1. ASHA describes the visit  2. app confirms the person  3. fills the register
 *  4. asks for what's missing (max 3 questions)  5. reads back, takes spoken corrections
 *  6. saves offline-first  7. fixed danger rules → spoken alert + ANM dashboard.
 * Nothing is saved without her spoken or tapped confirmation.
 */
(function () {
  'use strict';
  const { parser: P, rules: R, L, speech: SP, store: ST, seed } = window.AV;
  const $ = id => document.getElementById(id);
  const CANCEL = new Error('cancelled');

  let config = { sarvam: false, llm: false, asha: seed.ASHA };
  let lang = ST.settings().lang || 'kn';
  let t = L[lang];
  let draft = null;
  let busy = false;

  // ---------------------------------------------------------------- utils
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const todayDate = () => new Date();
  const todayStr = () => P.ymd(todayDate());
  const addDays = n => { const d = todayDate(); d.setDate(d.getDate() + n); return P.ymd(d); };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nameOf = b => (b && (b['name_' + lang] || b.name)) || '';
  const villageOf = b => (b && (b['village_' + lang] || b.village)) || '';
  function fmtDate(s, lg) {
    if (!s) return '';
    const [y, m, d] = s.split('-').map(Number);
    const T = L[lg || lang];
    return T.dateFmt(d, T.months[m - 1]);
  }
  function toast(msg, ms = 3500) {
    const el = $('toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, ms);
  }
  function people() { return ST.people(seed.BENEFICIARIES); }
  function nextDue(b) { const s = ST.personState(b.id); return s.nextDue || (b.dueIn != null ? addDays(b.dueIn) : null); }
  function visitedToday(b) { return ST.personState(b.id).lastVisit === todayStr(); }
  function dueToday() { return people().filter(b => !visitedToday(b) && nextDue(b) && nextDue(b) <= todayStr()); }

  // ---------------------------------------------------------------- speaking / UI state
  function setMic(state) {
    const el = $('micVisit');
    el.classList.remove('listening', 'speaking', 'thinking');
    if (state && state !== 'idle') el.classList.add(state);
    const label = { listening: t.ui.listeningNow, speaking: '🔊', thinking: '…', idle: t.ui.tapToSpeak, paused: t.ui.tapToSpeak };
    $('micState').textContent = label[state] || t.ui.tapToSpeak;
  }
  async function say(text) {
    $('appSays').textContent = text;
    setMic('speaking');
    await SP.speak(text, t.code);
    setMic('idle');
  }
  const liveText = s => { $('liveText').textContent = s || ''; };

  // ---------------------------------------------------------------- user input plumbing
  // Speech, typing, and tap buttons all race; whichever comes first wins.
  let pendingUser = null;
  function waitUser() { return new Promise(res => { pendingUser = res; }); }
  function provide(v) { if (pendingUser) { const r = pendingUser; pendingUser = null; r(v); } }

  async function listenOnce(noSpeechMs) {
    const user = waitUser();
    let speech = new Promise(() => {});
    if (SP.canListen()) {
      SP.beep();
      setMic('listening');
      speech = SP.listen({ lang: t.code, noSpeechMs, onInterim: liveText });
    } else {
      $('typeBox').open = true;
    }
    const first = await Promise.race([user.then(v => ({ user: v })), speech.then(v => ({ speech: v }))]);
    setMic('idle');
    if (first.user) { SP.stop(); return first.user; }
    pendingUser = null;
    return first.speech;
  }

  /**
   * Say a prompt and get an answer. Handles silence (5 s reminder, stop at 15 s and keep the draft),
   * low-confidence / too-short results ("couldn't hear clearly") and, after two failures,
   * shows large tap buttons for this question.
   * Returns {text} or a structured tap answer ({yes}, {pick}, {direct}, {skip}, {save}, {change}).
   */
  async function ask(prompt, field, opts = {}) {
    hideManual();
    liveText('');
    if (opts.manualNow || !SP.canListen()) renderManual(field, opts);
    await say(prompt);
    let fails = 0, silent = 0;
    for (;;) {
      const r = await listenOnce(silent ? 10000 : 5000);
      if (r.cancel) throw CANCEL;
      if (r.resume) { fails = 0; silent = 0; continue; }
      if (r.typed !== undefined) { liveText(r.typed); hideManual(); return { text: r.typed }; }
      if (r.reason === undefined) { hideManual(); return r; } // tap answer
      if (r.reason === 'nospeech') {
        if (!silent) { silent = 1; await say(t.listening); continue; }
        await say(t.paused);
        renderManual(field, opts);
        setMic('paused');
        const u = await waitUser();
        if (u.cancel) throw CANCEL;
        if (u.resume) { silent = 0; fails = 0; $('appSays').textContent = prompt; continue; }
        if (u.typed !== undefined) { liveText(u.typed); hideManual(); return { text: u.typed }; }
        hideManual(); return u;
      }
      if (r.reason === 'error') {
        if (r.error === 'not-allowed' || r.error === 'service-not-allowed') { toast('🎤 Microphone permission is blocked. Allow it in the browser, or type / tap below.', 6000); SP.S.mode = SP.hasBrowserRecogniser && r.error !== 'not-allowed' ? 'browser' : 'none'; }
        else if (r.error === 'network') toast('Browser speech needs internet. Type or tap below — the visit is still saved offline.', 6000);
        fails++;
      } else {
        // Indian-language results often come back with modest confidence; only reject short, very unsure ones
        const words = (r.text || '').trim().split(/\s+/).filter(Boolean).length;
        const unsure = r.confidence != null && r.confidence > 0 && r.confidence < (words >= 3 ? 0.15 : 0.3);
        const ok = r.text && r.text.replace(/\s/g, '').length >= 2 && !unsure;
        if (ok) { liveText(r.text); hideManual(); return { text: r.text, confidence: r.confidence }; }
        fails++;
      }
      if (fails >= 2 || !SP.canListen()) {
        renderManual(field, opts);
        $('appSays').textContent = prompt;
        setMic('paused');
        const u = await waitUser();
        if (u.cancel) throw CANCEL;
        if (u.resume) { fails = 0; silent = 0; continue; }
        if (u.typed !== undefined) { liveText(u.typed); hideManual(); return { text: u.typed }; }
        hideManual(); return u;
      }
      await say(t.notHeard);
    }
  }

  async function askYesNo(prompt) {
    for (let i = 0; i < 3; i++) {
      const r = await ask(prompt, 'yesno', { manualNow: i > 0 });
      if (r.yes !== undefined) return r.yes;
      const tx = r.text || '';
      if (P.isNo(tx)) return false;
      if (P.isYes(tx)) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- tap fallback (big buttons)
  function hideManual() { $('manual').hidden = true; $('manual').innerHTML = ''; }
  function renderManual(field, opts = {}) {
    const m = $('manual');
    const U = t.ui;
    let html = '';
    const btn = (label, data, cls = '') => `<button class="btn big ${cls}" data-v='${esc(JSON.stringify(data))}'>${esc(label)}</button>`;
    switch (field) {
      case 'yesno':
        html = `<div class="choices">${btn('✓ ' + U.yes, { yes: true })}${btn('✗ ' + U.no, { yes: false }, 'btn-soft')}</div>`; break;
      case 'confirm':
        html = `<div class="choices">${btn('✓ ' + U.save, { save: true })}${btn('✎ ' + U.edit, { change: true }, 'btn-soft')}</div>`; break;
      case 'person2':
        html = `<div class="choices list">${(opts.options || []).map(b => btn(`${nameOf(b)} · ${villageOf(b)}`, { pick: b.id })).join('')}</div>`; break;
      case 'person': {
        const list = dueToday().concat(people().filter(b => !dueToday().includes(b)));
        html = `<p class="muted">${esc(U.pickPerson)}</p><div class="choices list">${btn('➕ ' + U.newPersonBtn, { newPerson: true })}${list.map(b => btn(`${nameOf(b)} · ${villageOf(b)} · ${t.type[b.type] || ''}`, { pick: b.id }, 'btn-soft')).join('')}</div>`; break;
      }
      case 'bp':
        html = `<div class="pair"><input id="mSys" type="number" inputmode="numeric" placeholder="150" min="70" max="220"><span>/</span><input id="mDia" type="number" inputmode="numeric" placeholder="100" min="40" max="140"></div>
          <div class="choices">${btn(U.done, { from: 'bp' })}${btn(U.skip, { skip: true }, 'btn-soft')}</div>`; break;
      case 'weight': case 'hb': case 'pregnancyMonth':
        html = `<input id="mNum" type="number" step="0.1" inputmode="decimal" placeholder="${t.field[field]}">
          <div class="choices">${btn(U.done, { from: field })}${btn(U.skip, { skip: true }, 'btn-soft')}</div>`; break;
      case 'nextVisit':
        html = `<input id="mDate" type="date" min="${todayStr()}"><div class="choices">${btn(U.done, { from: 'nextVisit' })}${btn(U.skip, { skip: true }, 'btn-soft')}</div>`; break;
      case 'vaccines':
        html = ['BCG', 'OPV', 'Pentavalent', 'Rotavirus', 'IPV', 'MR', 'Vitamin A'].map(v => `<label class="chk"><input type="checkbox" value="${v}"> ${v}</label>`).join('') +
          `<div class="choices">${btn(U.done, { from: 'vaccines' })}${btn(U.skip, { skip: true }, 'btn-soft')}</div>`; break;
      default:
        $('typeBox').open = true; m.hidden = true; return;
    }
    m.innerHTML = html; m.hidden = false;
  }
  $('manual').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    const v = JSON.parse(b.dataset.v);
    if (v.pick) return provide({ pick: people().find(p => p.id === v.pick) });
    if (v.from === 'bp') { const s = +$('mSys').value, d = +$('mDia').value; if (!s || !d) return toast('BP?'); return provide({ direct: { bpSys: s, bpDia: d } }); }
    if (v.from === 'weight' || v.from === 'hb' || v.from === 'pregnancyMonth') { const n = parseFloat($('mNum').value); if (!n) return; return provide({ direct: { [v.from]: n } }); }
    if (v.from === 'nextVisit') { const d = $('mDate').value; if (!d) return; return provide({ direct: { nextVisit: d } }); }
    if (v.from === 'vaccines') { const list = [...$('manual').querySelectorAll('input:checked')].map(i => i.value); if (!list.length) return; return provide({ direct: { vaccines: list } }); }
    provide(v);
  });

  // ---------------------------------------------------------------- fields
  function mergeFields(f, opts = {}) {
    if (!f) return;
    const d = draft.fields;
    for (const [k, v] of Object.entries(f)) {
      if (v == null) continue;
      if (k === 'symptoms' || k === 'medicines' || k === 'vaccines') d[k] = [...new Set([...(d[k] || []), ...v])];
      else if (k === 'negatedSymptoms') d.symptoms = (d.symptoms || []).filter(s => !v.includes(s) && !(s === 'severeHeadache' && v.includes('headache')));
      else if (k === 'medicinesNotGiven') d.medicines = (d.medicines || []).filter(s => !v.includes(s));
      else if (k === 'visitType') { if (!d.visitType) d.visitType = v; }
      else if (opts.keepExisting && d[k] != null) continue;
      else d[k] = v;
      if (d.notRecorded) d.notRecorded = d.notRecorded.filter(x => !(x === k || (x === 'bp' && (k === 'bpSys' || k === 'bpDia'))));
    }
    renderForm(Object.keys(f));
  }
  function clearField(f) {
    if (f === 'bp') { delete draft.fields.bpSys; delete draft.fields.bpDia; } else delete draft.fields[f];
  }
  function addNotRecorded(f) {
    draft.fields.notRecorded = [...new Set([...(draft.fields.notRecorded || []), f])];
    renderForm();
  }
  function fieldText(f, src) {
    const d = src || draft.fields;
    if (f === 'bp') return d.bpSys != null ? `${d.bpSys}/${d.bpDia != null ? d.bpDia : '?'}` : '';
    return d[f] != null ? String(d[f]) : '';
  }

  /** Optional: LLM fills fields the rule parser missed (never overrides, never decides danger). */
  async function llmAssist(text) {
    if (!config.llm) return;
    try {
      const r = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang }) });
      if (!r.ok) return;
      const j = await r.json();
      const f = {};
      ['bpSys', 'bpDia', 'hb', 'weight', 'pregnancyMonth', 'td'].forEach(k => { if (j[k] != null) f[k] = j[k]; });
      ['symptoms', 'medicines', 'vaccines'].forEach(k => { if (Array.isArray(j[k]) && j[k].length) f[k] = j[k]; });
      if (j.nextVisitDay) { const nv = P.parseFieldAnswer('nextVisit', String(j.nextVisitDay), todayDate()); if (nv) f.nextVisit = nv.nextVisit; }
      const bad = P.invalidFields(f, draft.fields.visitType || 'pregnancy');
      if (bad.includes('bp')) { delete f.bpSys; delete f.bpDia; }
      bad.forEach(k => delete f[k]);
      mergeFields(f, { keepExisting: true });
    } catch (e) { /* optional helper only */ }
  }

  // ---------------------------------------------------------------- form rendering
  const FIELD_ROWS = {
    pregnancy: ['pregnancyMonth', 'bp', 'weight', 'hb', 'symptoms', 'medicines', 'td', 'nextVisit'],
    newborn: ['weight', 'symptoms', 'medicines', 'nextVisit'],
    child: ['vaccines', 'weight', 'symptoms', 'medicines', 'nextVisit']
  };
  function rowValue(k, f) {
    switch (k) {
      case 'bp': return f.bpSys != null && f.bpDia != null ? `${f.bpSys} / ${f.bpDia}` : '';
      case 'weight': return f.weight != null ? `${f.weight} kg` : '';
      case 'hb': return f.hb != null ? `${f.hb} g/dL` : '';
      case 'pregnancyMonth': return f.pregnancyMonth != null ? t.rb.months(f.pregnancyMonth) : '';
      case 'symptoms': return (f.symptoms || []).map(s => t.sym[s] || s).join(', ');
      case 'medicines': return (f.medicines || []).map(s => t.med[s] || s).join(', ');
      case 'vaccines': return (f.vaccines || []).join(', ');
      case 'td': return f.td || '';
      case 'nextVisit': return f.nextVisit ? fmtDate(f.nextVisit) : '';
      default: return f[k] != null ? String(f[k]) : '';
    }
  }
  function renderForm(changed = []) {
    const card = $('formCard');
    if (!draft) { card.innerHTML = ''; return; }
    const f = draft.fields;
    const type = draft.type || f.visitType || (draft.beneficiary && draft.beneficiary.type) || 'pregnancy';
    const danger = new Set(R.check(f, type));
    const rows = FIELD_ROWS[type].map(k => {
      const v = rowValue(k, f);
      const notRec = (f.notRecorded || []).includes(k);
      const isAlert = (k === 'bp' && (danger.has('highBP') || danger.has('bpSwelling'))) || (k === 'hb' && danger.has('severeAnaemia')) ||
        (k === 'symptoms' && (f.symptoms || []).some(s => danger.has(s))) || (k === 'weight' && danger.has('lowBirthWeight'));
      const cls = isAlert ? 'alert' : v ? 'filled' : notRec ? 'notrec' : 'missing';
      const flash = changed.some(c => c === k || (k === 'bp' && /^bp/.test(c))) ? ' flash' : '';
      return `<div class="frow ${cls}${flash}"><span class="k">${esc(t.field[k])}</span><span class="v">${esc(v || (notRec ? t.notRecorded : '—'))}</span></div>`;
    }).join('');
    card.innerHTML = `<div class="fh"><span>${esc(t.type[type])}</span><span>${draft.beneficiary ? esc(nameOf(draft.beneficiary)) : ''}</span></div>${rows}`;
  }
  function setPersonChip(b) {
    const el = $('personChip');
    if (!b) { el.hidden = true; return; }
    el.innerHTML = `👤 ${esc(nameOf(b))} · ${esc(villageOf(b))}${b.husband ? ' · ' + esc(b['husband_' + lang] || b.husband) : ''}`;
    el.hidden = false;
  }

  // ---------------------------------------------------------------- the visit
  /** Who was visited. A person she says "no" to is never offered again in this visit (no loops). */
  async function identify(firstText) {
    let src = firstText;
    let spokenName = P.guessName(firstText);
    const rejected = new Set();
    const candidates = () => people().filter(b => !rejected.has(b.id));
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = P.resolvePerson(P.matchBeneficiaries(src || '', candidates()));
      if (res.status === 'ambiguous') {
        const a = await ask(t.whichOne(res.options[0], res.options[1]), 'person2', { options: res.options, manualNow: attempt > 1 });
        const pick = a.pick || (a.text && P.pickBetween(a.text, res.options));
        if (pick) { setPersonChip(pick); return pick; }
        src = (src || '') + ' ' + (a.text || '');
        continue;
      }
      if (res.status === 'match') {
        const b = res.beneficiary;
        setPersonChip(b);
        if (await askYesNo(t.confirmPerson(b))) return b;
        setPersonChip(null);
        rejected.add(b.id); // "Meera", not "Meena": try the next match, else treat as a new person
        continue;
      }
      // nobody in her list matches → offer to add the person she named.
      // She can also correct the name right here: "ಅಲ್ಲ, ಪರಿಮಳ" → check the list for ಪರಿಮಳ, then offer ಪರಿಮಳ.
      const r = await ask(t.newPerson(spokenName), 'yesno', { manualNow: attempt >= 3 });
      const rt = r.text || '';
      const corrected = rt ? P.nameFromAnswer(rt) : null;
      if (corrected && (!spokenName || corrected.toLowerCase() !== String(spokenName).toLowerCase())) {
        spokenName = corrected; src = corrected; draft.transcript.push(rt);
        continue;
      }
      if (r.yes === true || (r.yes === undefined && P.isYes(rt))) return registerPerson(spokenName);
      if (!(r.yes === false || P.isNo(rt))) continue; // not understood: ask again
      const again = await ask(t.whoVisited, 'person', { manualNow: attempt >= 1 });
      if (again.pick) { setPersonChip(again.pick); return again.pick; }
      if (again.newPerson) return registerPerson(spokenName);
      src = again.text || '';
      draft.transcript.push(src);
      const words = src.trim().split(/\s+/).filter(Boolean);
      spokenName = P.guessName(src) || (words.length && words.length <= 3 ? src.replace(/[.,!?।]/g, '').trim() : spokenName);
    }
    const m = await ask(t.whoVisited, 'person', { manualNow: true });
    if (m.pick) return m.pick;
    return registerPerson(spokenName || (m.text || '').replace(/[.,!?।]/g, '').trim());
  }

  async function registerPerson(knownName) {
    const clean = s => (s || '').replace(/[.,!?।]/g, '').trim().replace(/^\w/, c => c.toUpperCase());
    let name = clean(knownName);
    for (let i = 0; !name && i < 2; i++) name = clean((await ask(t.askNewName, 'free')).text);
    name = name || 'New person';
    const vAns = await ask(t.askVillage, 'free');
    const village = vAns.text && !P.isNotMeasured(vAns.text) ? clean(vAns.text) : '';
    const b = { id: 'n-' + uid(), name, husband: '', village, type: draft.fields.visitType || 'pregnancy', isNew: true, dueIn: null };
    ST.addPerson(b);
    fetch('/api/beneficiaries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).catch(() => {});
    setPersonChip(b);
    await say(t.registered(name));
    return b;
  }

  function questionFor(f) {
    if (f === 'weight' && draft.type === 'newborn') return t.ask.weightBaby;
    return t.ask[f] || t.ask.nextVisit;
  }

  async function askField(f, preface) {
    const q = questionFor(f);
    let prompt = preface ? preface + ' ' + q : q;
    for (let i = 0; i < 3; i++) {
      const r = await ask(prompt, f, { manualNow: i >= 2 });
      if (r.skip) { addNotRecorded(f); return; }
      if (r.direct) {
        if (!P.invalidFields(r.direct, draft.type).length) { mergeFields(r.direct); return; }
        prompt = t.outOfRange(t.field[f], fieldText(f, r.direct)) + ' ' + q; continue;
      }
      const text = r.text || '';
      if (P.isNotMeasured(text)) { addNotRecorded(f); return; }
      draft.transcript.push(text);
      const val = P.parseFieldAnswer(f, text, todayDate());
      // the answer may also contain other details ("58 kilo, and she has a headache")
      const extra = P.extract(text, todayDate());
      ['bpSys', 'bpDia', 'weight', 'hb', 'pregnancyMonth', 'nextVisit', 'vaccines', 'visitType'].forEach(k => delete extra[k]);
      mergeFields(extra);
      if (!val) { prompt = t.notNumber + ' ' + q; continue; }
      if (P.invalidFields(val, draft.type).length) { prompt = t.outOfRange(t.field[f], fieldText(f, val)); continue; }
      mergeFields(val);
      return;
    }
    addNotRecorded(f);
  }

  /** Next-visit date with the day as a spoken word ("ಡಿಸೆಂಬರ್ ಇಪ್ಪತ್ತು"). */
  function spokenDate(s) {
    if (!s) return '';
    const [, m, d] = s.split('-').map(Number);
    return t.dateFmt(t.num(d), t.months[m - 1]);
  }
  /** The record read back aloud. Numbers are spoken as words, so the voice says them naturally. */
  function readback() {
    const f = draft.fields, T = t.rb, b = draft.beneficiary, W = t.num;
    const parts = [nameOf(b)];
    if (draft.type === 'pregnancy' && f.pregnancyMonth) parts.push(T.months(W(f.pregnancyMonth)));
    if (draft.type !== 'pregnancy') parts.push(t.type[draft.type]);
    if (f.bpSys != null && f.bpDia != null) parts.push(T.bp(W(f.bpSys), W(f.bpDia)));
    if (f.hb != null) parts.push(T.hb(W(f.hb)));
    if (f.weight != null) parts.push(T.weight(W(f.weight)));
    (f.symptoms || []).forEach(s => parts.push(t.sym[s] || s));
    if ((f.medicines || []).length) parts.push(T.given(f.medicines.map(m => t.med[m] || m).join(', ')));
    if (f.td && f.td !== 'not given') parts.push(T.given(f.td.replace('Td-', 'Td ')));
    if ((f.vaccines || []).length) parts.push(T.given(f.vaccines.join(', ')));
    if (f.nextVisit) parts.push(T.next(spokenDate(f.nextVisit)));
    (f.notRecorded || []).forEach(k => parts.push(T.missing(t.field[k])));
    return parts.filter(Boolean).join('. ') + '.';
  }

  /** Apply a spoken correction ("No, BP 140 by 90"). Only the fields heard change. */
  async function applyCorrection(text) {
    const ex = P.extract(text || '', todayDate());
    delete ex.visitType;
    if (!Object.keys(ex).length) return false;
    draft.transcript.push(text);
    const bad = P.invalidFields(ex, draft.type);
    if (bad.includes('bp')) { delete ex.bpSys; delete ex.bpDia; }
    bad.forEach(k => delete ex[k]);
    mergeFields(ex);
    for (const f of bad) await askField(f, t.outOfRange(t.field[f], ''));
    return true;
  }

  async function confirmLoop() {
    for (let round = 0; round < 6; round++) {
      renderForm();
      const r = await ask(readback() + ' ' + t.shallSave, 'confirm', { manualNow: round >= 2 });
      if (r.save) return;
      const tx = r.text || '';
      const wantsChange = r.change || P.isChange(tx);
      // new values in the answer ("No, BP 140 by 90" or "बदलें, वजन पचपन किलो") are applied straight away
      if (await applyCorrection(tx)) continue;
      if (!wantsChange && P.isYes(tx)) return;
      if (wantsChange || P.isNo(tx)) {
        const c = await ask(t.whatChange, 'free');
        const ct = c.text || '';
        if (await applyCorrection(ct)) continue;
        const f = P.mentionedField(ct); // she named the field but not the value: ask for it
        if (f) { await askField(f); continue; }
        await say(t.notUnderstood);
        continue;
      }
      await say(t.notUnderstood);
    }
  }

  async function runVisit(firstText) {
    if (busy) return;
    busy = true;
    draft = { id: uid(), createdAt: new Date().toISOString(), lang, transcript: [], fields: { notRecorded: [] }, beneficiary: null, type: null };
    showView('visit');
    $('dangerCard').hidden = true; $('doneRow').hidden = true; $('cancelVisit').hidden = false;
    setPersonChip(null); renderForm();
    try {
      let text = firstText;
      if (!text) text = (await ask(t.describe, 'free')).text || '';
      liveText(text);
      draft.transcript.push(text);
      mergeFields(P.extract(text, todayDate()));
      await llmAssist(text);

      const b = await identify(text);
      draft.beneficiary = b;
      draft.type = draft.fields.visitType && draft.fields.visitType !== 'pregnancy' ? draft.fields.visitType : (b.type || draft.fields.visitType || 'pregnancy');
      if (draft.fields.visitType === 'pregnancy') draft.type = 'pregnancy';
      if (draft.type === 'pregnancy' && draft.fields.pregnancyMonth == null && b.month) draft.fields.pregnancyMonth = b.month;
      renderForm();

      // impossible values from the first sentence are asked again, never guessed
      for (const f of P.invalidFields(draft.fields, draft.type)) {
        const heard = fieldText(f);
        clearField(f); renderForm();
        await askField(f, t.outOfRange(t.field[f], heard));
      }
      // follow-up questions: one at a time, every required field that is still missing (at most four)
      for (const f of P.missingFields(draft.fields, draft.type)) await askField(f);
      P.missingFields(draft.fields, draft.type).forEach(addNotRecorded);

      await confirmLoop();
      await finishVisit();
    } catch (e) {
      if (e !== CANCEL) { console.error(e); toast('Something went wrong: ' + e.message); }
      SP.stop(); SP.stopSpeaking();
      if (e === CANCEL) showView('home');
    } finally {
      busy = false; pendingUser = null; setMic('idle');
    }
  }

  async function finishVisit() {
    const b = draft.beneficiary, f = draft.fields;
    const alerts = R.check(f, draft.type);
    const rec = {
      id: draft.id, createdAt: draft.createdAt, lang, ashaId: config.asha.id, ashaName: config.asha.name,
      beneficiaryId: b.id, beneficiaryName: b.name, village: b.village || '', visitType: draft.type,
      transcript: draft.transcript.filter(Boolean), fields: f, alerts, ack: false
    };
    ST.saveVisit(rec);
    draft.saved = true;
    ST.setPersonState(b.id, { lastVisit: todayStr(), nextDue: f.nextVisit || null });
    $('cancelVisit').hidden = true;
    hideManual();
    if (alerts.length) {
      const reasons = alerts.map(a => t.dangerReason[a]);
      const offline = !ST.status().online;
      $('dangerCard').innerHTML = `<h3>⚠️ ${esc(reasons.join(' · '))}</h3>
        <p>${esc(nameOf(b))} → ${lang === 'en' ? 'Primary Health Centre today' : lang === 'hi' ? 'आज ही प्राथमिक स्वास्थ्य केंद्र' : 'ಇಂದೇ ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ಕೇಂದ್ರ'}</p>
        <p>${offline ? '📴 ANM alert queued – sends automatically when network returns' : '✓ ANM informed'}</p>`;
      $('dangerCard').hidden = false;
      await say(t.danger(reasons.join(' ' + t.and + ' '), nameOf(b)));
    }
    await say(t.saved(dueToday().length));
    $('doneRow').hidden = false;
    renderHome();
  }

  // ---------------------------------------------------------------- home
  function renderHome() {
    const asha = config.asha;
    const due = dueToday();
    $('ashaLine').textContent = `${asha['name_' + lang] || asha.name} · ASHA · ${asha.area}`;
    $('helloText').textContent = t.greetN(asha['name_' + lang] || asha.name, due.length);
    $('startDay').querySelector('span').textContent = t.ui.start;
    $('micHomeLabel').textContent = t.ui.tapRecord;
    $('dueTitle').textContent = `${t.ui.due} (${due.length})`;
    $('dueList').innerHTML = due.length ? due.map(b => `<li><div><div class="who">${esc(nameOf(b))}</div>
      <div class="meta">${esc(villageOf(b))} · ${esc(b['husband_' + lang] || b.husband || '')}${b.month ? ' · ' + esc(t.rb.months(b.month)) : ''}</div></div>
      <span class="tag ${b.type === 'pregnancy' ? '' : 'amber'}">${esc(t.type[b.type] || '')}</span></li>`).join('')
      : `<li class="empty">✓ ${esc(t.dueList([]))}</li>`;
    const recent = ST.visits().filter(v => (v.createdAt || '').slice(0, 10) === todayStr());
    $('recentTitle').textContent = `✓ ${t.ui.visited} (${recent.length})`;
    $('recentList').innerHTML = recent.map(v => {
      const b = people().find(p => p.id === v.beneficiaryId) || { name: v.beneficiaryName };
      return `<li><div><div class="who">${esc(nameOf(b))}</div><div class="meta">${esc(new Date(v.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))}${v.synced ? ' · ' + esc(t.ui.synced) : ' · ' + esc(t.ui.willSync)}</div></div>
        ${v.alerts && v.alerts.length ? `<span class="tag red">⚠ ${esc(v.alerts.map(a => t.dangerReason[a]).join(', '))}</span>` : '<span class="tag green">✓</span>'}</li>`;
    }).join('');
    renderEngineNote();
  }
  function renderEngineNote() {
    const el = $('engineNote');
    const notes = [];
    if (SP.S.mode === 'none') notes.push('🎤 This browser has no built-in speech recognition. Open in Chrome or Edge for voice, or add SARVAM_API_KEY. You can still type or tap.');
    else if (!config.sarvam) notes.push('🎤 Using the browser\'s speech engine (Sarvam AI key not set). For best Kannada/Hindi accuracy add SARVAM_API_KEY.');
    if (!SP.hasVoice(t.code) && !SP.S.muted && lang !== 'en') notes.push(`🔈 No ${t.name} voice is installed on this device, so replies are shown as text. Add SARVAM_API_KEY for natural ${t.name} speech.`);
    el.innerHTML = notes.map(esc).join('<br>');
    el.hidden = !notes.length;
  }
  const DUE_WORDS = ['due', 'today', 'pending', 'baaki', 'baki', 'ಬಾಕಿ', 'ಇಂದು', 'ಇವತ್ತು', 'बाकी', 'आज', 'kiske', 'yaar'];
  function isDueQuery(text) {
    const s = P.normalize(text);
    return DUE_WORDS.some(w => s.includes(w)) && !P.matchBeneficiaries(text, people()).length;
  }
  async function speakDueList() {
    const due = dueToday();
    const line = t.greetN(config.asha['name_' + lang] || config.asha.name, due.length) + ' ' + t.dueList(due.map(nameOf));
    $('homeHeard').textContent = line;
    await SP.speak(line, t.code);
  }
  async function homeMic() {
    if (busy) return;
    const mic = $('micHome');
    if (!SP.canListen()) return runVisit();
    if (mic.classList.contains('listening')) return SP.stop();
    SP.beep(); mic.classList.add('listening'); $('micHomeLabel').textContent = t.ui.listeningNow;
    const r = await SP.listen({ lang: t.code, noSpeechMs: 7000, onInterim: s => { $('homeHeard').textContent = s; } });
    mic.classList.remove('listening'); $('micHomeLabel').textContent = t.ui.tapRecord;
    if (r.reason === 'error' && r.error === 'not-allowed') { toast('🎤 Microphone permission is blocked. Allow it, or type in the next screen.', 6000); return runVisit(); }
    if (!r.text) { toast(t.notHeard); return; }
    if (isDueQuery(r.text)) return speakDueList();
    runVisit(r.text);
  }

  // ---------------------------------------------------------------- ANM dashboard & report
  const EN = L.en;
  async function renderAnm() {
    let visits = [];
    try { visits = await (await fetch('/api/visits')).json(); } catch (e) { $('anmAlerts').innerHTML = '<p class="empty">Offline – dashboard needs network.</p>'; return; }
    const alerts = visits.filter(v => (v.alerts || []).length);
    const open = alerts.filter(v => !v.ack);
    const today = visits.filter(v => (v.createdAt || '').slice(0, 10) === todayStr());
    $('anmStats').innerHTML = `<div class="stat red"><b>${open.length}</b><span>Open danger alerts</span></div>
      <div class="stat"><b>${today.length}</b><span>Visits recorded today</span></div>
      <div class="stat"><b>${dueToday().length}</b><span>Visits still due today (Savitri)</span></div>
      <div class="stat"><b>${visits.length}</b><span>Total synced visits</span></div>`;
    const transcriptHtml = v => (v.transcript || []).map(x => `<p>🗣 ${esc(x)}</p>`).join('');
    $('anmAlerts').innerHTML = alerts.length ? alerts.map(v => `<div class="alert ${v.ack ? 'ack' : ''}">
      <div class="top"><strong>${esc(v.beneficiaryName)} · ${esc(v.village)}</strong><span class="muted">ASHA ${esc(v.ashaName)} · ${esc(new Date(v.createdAt).toLocaleString())}</span></div>
      <div class="reasons">⚠ ${esc(v.alerts.map(a => EN.dangerReason[a]).join(' · '))} → refer to PHC today</div>
      <div class="muted">${esc(summary(v))}</div>
      <details><summary>Original spoken record</summary>${transcriptHtml(v)}</details>
      ${v.ack ? '<p class="muted">✓ Seen by ANM</p>' : `<div class="row"><button class="btn btn-danger" data-ack="${esc(v.id)}">Mark seen / referral arranged</button></div>`}
    </div>`).join('') : '<p class="empty">No danger alerts. 🎉</p>';
    $('anmVisits').innerHTML = visits.length ? `<table><thead><tr><th>Time</th><th>ASHA</th><th>Woman / child</th><th>Type</th><th>Record</th><th>Spoken as</th></tr></thead><tbody>
      ${visits.map(v => `<tr><td>${esc(new Date(v.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</td>
        <td>${esc(v.ashaName)}</td><td>${esc(v.beneficiaryName)}<br><span class="muted">${esc(v.village)}</span></td>
        <td>${esc(EN.type[v.visitType] || v.visitType)}${(v.alerts || []).length ? ' <span class="tag red">⚠</span>' : ''}</td>
        <td>${esc(summary(v))}</td><td><span class="muted">${esc((v.transcript || [])[0] || '')}</span></td></tr>`).join('')}</tbody></table>` : '<p class="empty">No visits synced yet.</p>';
  }
  function summary(v) {
    const f = v.fields || {}, out = [];
    if (f.pregnancyMonth) out.push(`${f.pregnancyMonth} mo`);
    if (f.bpSys != null) out.push(`BP ${f.bpSys}/${f.bpDia}`);
    if (f.hb != null) out.push(`Hb ${f.hb}`);
    if (f.weight != null) out.push(`${f.weight} kg`);
    if ((f.symptoms || []).length) out.push(f.symptoms.map(s => EN.sym[s] || s).join(', '));
    if ((f.medicines || []).length) out.push(f.medicines.map(s => EN.med[s] || s).join(', ') + ' given');
    if (f.td) out.push(f.td);
    if ((f.vaccines || []).length) out.push(f.vaccines.join(', '));
    if (f.nextVisit) out.push('next ' + fmtDate(f.nextVisit, 'en'));
    if ((f.notRecorded || []).length) out.push('not recorded: ' + f.notRecorded.join(', '));
    return out.join(' · ');
  }
  $('anmAlerts').addEventListener('click', async e => {
    const b = e.target.closest('[data-ack]'); if (!b) return;
    await fetch(`/api/visits/${encodeURIComponent(b.dataset.ack)}/ack`, { method: 'POST' }).catch(() => {});
    renderAnm();
  });
  async function renderReport() {
    const month = $('repMonth').value || todayStr().slice(0, 7);
    $('repMonth').value = month;
    let r;
    try { r = await (await fetch('/api/report?month=' + month)).json(); } catch (e) { $('repGrid').innerHTML = '<p class="empty">Offline</p>'; return; }
    const card = (n, label, cls = '') => `<div class="stat ${cls}"><b>${n}</b><span>${label}</span></div>`;
    $('repGrid').innerHTML = card(r.totalVisits, 'Home visits') + card(r.pregnancyCheckups, 'Pregnancy check-ups') + card(r.highRisk, 'High-risk cases flagged', 'red') +
      card(r.tdDoses, 'Td doses given') + card(r.ironGiven, 'Iron (IFA) given') + card(r.newbornVisits, 'Newborn visits') + card(r.childVisits, 'Immunisation visits') +
      Object.entries(r.byAsha || {}).map(([k, n]) => card(n, 'Visits by ASHA ' + esc(k))).join('');
  }

  // ---------------------------------------------------------------- navigation & settings
  function showView(v) {
    ['home', 'visit', 'anm', 'report'].forEach(x => { $('view-' + x).hidden = x !== v; });
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === v || (v === 'visit' && b.dataset.view === 'home')));
    if (v === 'home') renderHome();
    if (v === 'anm') renderAnm();
    if (v === 'report') renderReport();
    window.scrollTo(0, 0);
  }
  function applyLang() {
    t = L[lang];
    document.documentElement.lang = lang;
    $('langSel').value = lang;
    $('tabHome').textContent = '🏠 ' + t.ui.home; $('tabAnm').textContent = '🩺 ' + t.ui.anm; $('tabReport').textContent = '📊 ' + t.ui.report;
    $('typeLabel').textContent = t.ui.typeInstead; $('typeSend').textContent = t.ui.send;
    $('newVisitBtn').textContent = '🎙 ' + t.ui.newVisit; $('homeBtn').textContent = t.ui.home; $('cancelVisit').textContent = t.ui.cancel;
    renderSamples(); setMic('idle'); renderHome(); renderForm();
    if (typeof renderSync === 'function') renderSync(ST.status()); // badge follows the language at once
  }
  const SAMPLES = {
    kn: ['ಲಕ್ಷ್ಮಿ ಮನೆಗೆ ಹೋಗಿದ್ದೆ, 7 ತಿಂಗಳು ಪ್ರೆಗ್ನೆಂಟ್, ಬಿಪಿ 150 ಬೈ 100, ಕಾಲು ಬಾವು ಇದೆ, ಐರನ್ ಟ್ಯಾಬ್ಲೆಟ್ ಕೊಟ್ಟೆ, ಮುಂದಿನ ಚೆಕಪ್ 20ನೇ ತಾರೀಖು',
      'ಕಾವ್ಯ ಮಗು, ತೂಕ 2.6 ಕೆಜಿ, ಹಾಲು ಕುಡಿಯುತ್ತಿಲ್ಲ, ಮುಂದಿನ ಭೇಟಿ ನಾಳೆ', 'ಹೌದು', 'ಹೊಸಹಳ್ಳಿ', '58 ಕೆಜಿ', 'ಒಂಬತ್ತು ಪಾಯಿಂಟ್ ಐದು', 'ಸೇವ್', 'ಇಲ್ಲ, ಬಿಪಿ 140 ಬೈ 90'],
    hi: ['सुनीता के घर गई, चार महीने की प्रेगनेंट है, बीपी 110 बाय 70, वजन 52 किलो, एचबी 11, आयरन की गोली दी, अगला चेकअप 15 तारीख',
      'पूजा के घर गई, आठ महीने, बीपी 120 बाय 80, तेज सिरदर्द और धुंधला दिख रहा है', 'हाँ', 'नहीं', '58 किलो', 'साढ़े नौ', 'सेव कर दो'],
    en: ['Visited Lakshmi, 7 months pregnant, BP 150 by 100, swelling in feet, gave iron tablets, next checkup on 20th',
      'Visited Pooja, 8 months, BP 120 by 80, Hb 11, weight 61 kg, second Td injection given, next visit next week', 'yes', 'no', 'Hosahalli', '58 kg', 'not measured', 'save', 'No, BP 140 by 90']
  };
  function renderSamples() {
    $('samples').innerHTML = (SAMPLES[lang] || []).map(s => `<button type="button" title="${esc(s)}">${esc(s.length > 46 ? s.slice(0, 44) + '…' : s)}</button>`).join('');
  }
  $('samples').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $('typeText').value = b.title; $('typeText').focus();
  });
  $('typeSend').addEventListener('click', () => {
    const v = $('typeText').value.trim(); if (!v) return;
    $('typeText').value = '';
    if (pendingUser) provide({ typed: v });
    else if (!busy) runVisit(v);
  });
  $('typeText').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('typeSend').click(); } });
  $('micVisit').addEventListener('click', () => {
    if ($('micVisit').classList.contains('listening')) return SP.stop();
    if ($('micVisit').classList.contains('speaking')) { SP.stopSpeaking(); return; }
    if (pendingUser) return provide({ resume: true });
    if (!busy) runVisit();
  });
  $('micHome').addEventListener('click', homeMic);
  $('startDay').addEventListener('click', speakDueList);
  $('cancelVisit').addEventListener('click', () => { SP.stop(); SP.stopSpeaking(); if (pendingUser) provide({ cancel: true }); else showView('home'); });
  $('newVisitBtn').addEventListener('click', () => runVisit());
  $('homeBtn').addEventListener('click', () => showView('home'));
  document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
    const inVisit = busy && !(draft && draft.saved);
    if (inVisit && b.dataset.view !== 'home') toast('Finish or cancel the visit first');
    else if (inVisit) showView('visit');
    else showView(b.dataset.view);
  }));
  $('langSel').addEventListener('change', e => { lang = e.target.value; ST.saveSettings({ lang }); applyLang(); });
  $('muteChk').addEventListener('change', e => { SP.S.muted = e.target.checked; ST.saveSettings({ muted: e.target.checked }); if (e.target.checked) SP.stopSpeaking(); renderEngineNote(); });
  $('offlineChk').addEventListener('change', e => ST.setForceOffline(e.target.checked));
  $('browserSttChk').addEventListener('change', e => { SP.S.preferBrowser = e.target.checked; ST.saveSettings({ browserStt: e.target.checked }); SP.init(config); renderEngineNote(); toast(e.target.checked ? 'Listening with the browser' : 'Listening with Sarvam'); });
  $('resetBtn').addEventListener('click', async () => {
    ST.resetLocal();
    await fetch('/api/reset', { method: 'POST' }).catch(() => {});
    toast('Demo data reset'); renderHome();
  });
  $('repMonth').addEventListener('change', renderReport);

  function renderSync(s) {
    const el = $('syncBadge');
    el.className = 'badge' + (!s.online ? ' offline' : s.pending ? ' pending' : '');
    el.textContent = !s.online ? `📴 ${t.ui.offline}${s.pending ? ' · ' + s.pending + ' ' + t.ui.willSync : ''}` : s.pending ? `⟳ ${s.pending} ${t.ui.willSync}` : `✓ ${t.ui.synced}`;
  }
  ST.onChange(renderSync);

  // ---------------------------------------------------------------- start
  async function boot() {
    const s = ST.settings();
    SP.S.muted = !!s.muted || /[?&]mute=1/.test(location.search);
    $('muteChk').checked = SP.S.muted;
    try { config = Object.assign(config, await (await fetch('/api/config')).json()); } catch (e) { /* offline: defaults */ }
    SP.S.preferBrowser = !!s.browserStt;
    $('browserSttChk').checked = SP.S.preferBrowser;
    $('browserSttWrap').hidden = !config.sarvam;
    SP.init(config);
    applyLang();
    renderSync(ST.status());
    ST.sync();
    setTimeout(renderEngineNote, 800); // browser voices load late
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  window.AV.app = { runVisit, showView, state: () => draft };
  boot();
})();
