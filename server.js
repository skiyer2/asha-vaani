/*
 * ASHA Vaani server – zero dependencies (Node 18+).
 *  - Serves the voice-first web app (public/)
 *  - Stores synced visits so the ANM (Auxiliary Nurse Midwife) dashboard sees alerts
 *  - Optional: proxies Sarvam AI speech-to-text / text-to-speech and an LLM for extraction.
 *    Without keys every endpoint answers "key not set" and the app falls back to the
 *    browser's own speech engine and the built-in rule parser.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { BENEFICIARIES, ASHA } = require('./public/js/seed.js');
const rules = require('./public/js/rules.js');

// ---------------------------------------------------------------- config (.env optional)
function loadDotEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
loadDotEnv();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC = path.join(__dirname, 'public');
const isSet = v => !!v && !/^(your|changeme|xxx|<)/i.test(v);
const SARVAM_KEY = process.env.SARVAM_API_KEY || '';
const LLM_KEY = process.env.LLM_API_KEY || '';
const cfg = {
  sarvamUrl: process.env.SARVAM_BASE_URL || 'https://api.sarvam.ai',
  sttModel: process.env.SARVAM_STT_MODEL || 'saaras:v3',
  sttFallbackModel: 'saarika:v2.5',
  ttsModel: process.env.SARVAM_TTS_MODEL || 'bulbul:v3',
  ttsSpeaker: process.env.SARVAM_TTS_SPEAKER || 'priya',
  ttsFallbackModel: 'bulbul:v3',
  llmUrl: (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
  llmModel: process.env.LLM_MODEL || 'gpt-4o-mini'
};

// ---------------------------------------------------------------- tiny JSON store
function today(offset = 0) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function demoVisits() {
  // A colleague ASHA's visits, so the ANM dashboard is never empty in a demo.
  const at = (days, h) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, 10, 0, 0); return d.toISOString(); };
  return [
    {
      id: 'demo-1', ashaId: 'asha-manjula', ashaName: 'Manjula', beneficiaryId: 'x01', beneficiaryName: 'Asha Rani', village: 'Bettahalli',
      visitType: 'pregnancy', createdAt: at(1, 11), lang: 'kn',
      transcript: ['ಆಶಾ ರಾಣಿ ಮನೆಗೆ ಹೋಗಿದ್ದೆ, 8 ತಿಂಗಳು, ಬಿಪಿ 120 ಬೈ 80, ಎಚ್ ಬಿ 6.5, ಐರನ್ ಕೊಟ್ಟೆ'],
      fields: { bpSys: 120, bpDia: 80, hb: 6.5, pregnancyMonth: 8, medicines: ['iron'], nextVisit: today(6) },
      alerts: ['severeAnaemia'], ack: false
    },
    {
      id: 'demo-2', ashaId: 'asha-manjula', ashaName: 'Manjula', beneficiaryId: 'x02', beneficiaryName: 'Parvathi', village: 'Bettahalli',
      visitType: 'newborn', createdAt: at(2, 15), lang: 'kn',
      transcript: ['ಪಾರ್ವತಿ ಮಗು, ತೂಕ 2.8 ಕೆಜಿ, ಹಾಲು ಚೆನ್ನಾಗಿ ಕುಡಿಯುತ್ತಿದೆ, ಮುಂದಿನ ಭೇಟಿ 3 ದಿನ'],
      fields: { weight: 2.8, nextVisit: today(1) }, alerts: [], ack: true
    }
  ];
}
let db;
function loadDb() {
  try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { db = { visits: demoVisits(), beneficiaries: [] }; saveDb(); }
  db.visits = db.visits || []; db.beneficiaries = db.beneficiaries || [];
}
function saveDb() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  } catch (e) { console.warn('Could not save data:', e.message); }
}

// ---------------------------------------------------------------- http helpers
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function send(res, status, body, type) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': type || 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(data);
}
function readBody(req, limit = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJson(req) { const b = await readBody(req); return b.length ? JSON.parse(b.toString('utf8')) : {}; }
const keyNotSet = (res, name) => send(res, 503, { error: 'key not set', detail: name + ' is not set. Add it to .env to enable this feature.' });

function serveStatic(req, res, urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0]);
  if (p === '/' || !path.extname(p)) p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

// ---------------------------------------------------------------- optional AI services
async function sarvamSTTOnce(wav, lang, model) {
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'speech.wav');
  form.append('model', model);
  if (model.startsWith('saaras')) form.append('mode', 'transcribe'); // keep the spoken language, as the docs recommend
  form.append('language_code', lang || 'unknown');
  const r = await fetch(cfg.sarvamUrl + '/speech-to-text', { method: 'POST', headers: { 'api-subscription-key': SARVAM_KEY }, body: form, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error('Sarvam STT ' + r.status + ': ' + JSON.stringify(j).slice(0, 200)); e.status = r.status; throw e; }
  return { transcript: j.transcript || '', language: j.language_code || lang, model };
}
async function sarvamSTT(wav, lang) {
  try { return await sarvamSTTOnce(wav, lang, cfg.sttModel); }
  catch (e) {
    // a model name Sarvam no longer accepts → try the older model once (a bad key is not retried)
    if (e.status && e.status !== 401 && e.status !== 403 && e.status < 500 && cfg.sttModel !== cfg.sttFallbackModel) {
      console.warn(e.message, '→ retrying with', cfg.sttFallbackModel);
      return sarvamSTTOnce(wav, lang, cfg.sttFallbackModel);
    }
    throw e;
  }
}
async function sarvamTTSOnce(text, lang, model, speaker) {
  const body = { text: text.slice(0, 1500), target_language_code: lang, model };
  if (speaker) body.speaker = speaker;
  const r = await fetch(cfg.sarvamUrl + '/text-to-speech', {
    method: 'POST', headers: { 'api-subscription-key': SARVAM_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(20000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.audios || !j.audios[0]) { const e = new Error('Sarvam TTS ' + r.status + ': ' + JSON.stringify(j).slice(0, 200)); e.status = r.status; throw e; }
  return { audios: j.audios, audio: j.audios[0], mime: 'audio/wav' };
}
let ttsWorking = null; // the model/voice that last worked, so a retired name is only tried once
async function sarvamTTS(text, lang) {
  if (ttsWorking) return sarvamTTSOnce(text, lang, ttsWorking.model, ttsWorking.speaker);
  try {
    const out = await sarvamTTSOnce(text, lang, cfg.ttsModel, cfg.ttsSpeaker);
    ttsWorking = { model: cfg.ttsModel, speaker: cfg.ttsSpeaker };
    return out;
  } catch (e) {
    // a retired model or unknown voice name → current model with Sarvam's default voice (a bad key is not retried)
    if (e.status && e.status !== 401 && e.status !== 403 && e.status < 500) {
      console.warn(e.message, '→ retrying with', cfg.ttsFallbackModel, 'and the default voice');
      const out = await sarvamTTSOnce(text, lang, cfg.ttsFallbackModel, null);
      ttsWorking = { model: cfg.ttsFallbackModel, speaker: null };
      return out;
    }
    throw e;
  }
}
const LLM_PROMPT = `You convert an ASHA health worker's spoken visit note (Kannada, Hindi, English or mixed, possibly mis-transcribed) into JSON.
Return ONLY a JSON object with any of these keys you are confident about (omit unknown keys, never guess numbers):
bpSys (number), bpDia (number), hb (number g/dL), weight (number kg), pregnancyMonth (1-9),
symptoms (array from: swelling, bleeding, headache, severeHeadache, blurredVision, convulsions, fever, highFever, reducedMovement, notFeeding, fastBreathing, coldBody, yellowSkin, vomiting, abdominalPain, severeAbdominalPain),
medicines (array from: iron, calcium, folicAcid, ors, zinc, albendazole), td ("Td-1"|"Td-2"|"Td-Booster"),
vaccines (array from: BCG, OPV, Pentavalent, Rotavirus, MR, IPV, "Vitamin A", "Hepatitis B"), nextVisitDay (day of month 1-31).
Do not diagnose. Do not add advice.`;
async function llmExtract(text) {
  const r = await fetch(cfg.llmUrl + '/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + LLM_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.llmModel, temperature: 0, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: LLM_PROMPT }, { role: 'user', content: text.slice(0, 2000) }] }),
    signal: AbortSignal.timeout(12000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('LLM ' + r.status + ': ' + JSON.stringify(j).slice(0, 200));
  const content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '{}';
  return JSON.parse(content.replace(/^```(?:json)?|```$/g, '').trim());
}

// ---------------------------------------------------------------- report
function report(month) {
  const vs = db.visits.filter(v => (v.createdAt || '').slice(0, 7) === month);
  const count = pred => vs.filter(pred).length;
  return {
    month,
    totalVisits: vs.length,
    pregnancyCheckups: count(v => v.visitType === 'pregnancy'),
    newbornVisits: count(v => v.visitType === 'newborn'),
    childVisits: count(v => v.visitType === 'child'),
    highRisk: count(v => (v.alerts || []).length > 0),
    tdDoses: count(v => v.fields && /^Td-/.test(v.fields.td || '')),
    ironGiven: count(v => v.fields && (v.fields.medicines || []).includes('iron')),
    byAsha: vs.reduce((m, v) => { m[v.ashaName || '?'] = (m[v.ashaName || '?'] || 0) + 1; return m; }, {})
  };
}

// ---------------------------------------------------------------- routes
async function api(req, res, url) {
  const route = req.method + ' ' + url.pathname;
  if (route === 'GET /api/health') return send(res, 200, { ok: true });
  if (route === 'GET /api/config') return send(res, 200, { sarvam: isSet(SARVAM_KEY), llm: isSet(LLM_KEY), asha: ASHA, today: today() });
  if (route === 'GET /api/beneficiaries') return send(res, 200, BENEFICIARIES.concat(db.beneficiaries));
  if (route === 'POST /api/beneficiaries') {
    const b = await readJson(req);
    if (!b.name) return send(res, 400, { error: 'name required' });
    b.id = b.id || 'n-' + crypto.randomUUID().slice(0, 8);
    if (!db.beneficiaries.find(x => x.id === b.id)) { db.beneficiaries.push(b); saveDb(); }
    return send(res, 201, b);
  }
  if (route === 'GET /api/visits') {
    const list = url.searchParams.get('alerts') ? db.visits.filter(v => (v.alerts || []).length) : db.visits;
    return send(res, 200, list.slice().sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')));
  }
  if (route === 'POST /api/visits') {
    const v = await readJson(req);
    if (!v.id || !v.beneficiaryName || !v.fields) return send(res, 400, { error: 'id, beneficiaryName and fields are required' });
    // danger signs are re-checked on the server with the same fixed rules
    v.alerts = rules.check(v.fields, v.visitType);
    v.syncedAt = new Date().toISOString();
    const i = db.visits.findIndex(x => x.id === v.id);
    if (i >= 0) db.visits[i] = Object.assign(db.visits[i], v); else db.visits.push(v);
    saveDb();
    return send(res, 201, { ok: true, id: v.id, alerts: v.alerts });
  }
  let m = url.pathname.match(/^\/api\/visits\/([\w-]+)\/ack$/);
  if (m && req.method === 'POST') {
    const v = db.visits.find(x => x.id === m[1]);
    if (!v) return send(res, 404, { error: 'not found' });
    v.ack = true; v.ackAt = new Date().toISOString(); saveDb();
    return send(res, 200, { ok: true });
  }
  if (route === 'GET /api/report') return send(res, 200, report(url.searchParams.get('month') || today().slice(0, 7)));
  // Reset clears everything (sample visits are only added on the very first start)
  if (route === 'POST /api/reset') { db = { visits: [], beneficiaries: [] }; saveDb(); return send(res, 200, { ok: true }); }

  if (route === 'POST /api/stt') {
    if (!isSet(SARVAM_KEY)) return keyNotSet(res, 'SARVAM_API_KEY');
    const wav = await readBody(req);
    return send(res, 200, await sarvamSTT(wav, url.searchParams.get('lang')));
  }
  if (route === 'POST /api/tts') {
    if (!isSet(SARVAM_KEY)) return keyNotSet(res, 'SARVAM_API_KEY');
    const { text, lang } = await readJson(req);
    if (!text) return send(res, 400, { error: 'text required' });
    return send(res, 200, await sarvamTTS(text, lang || 'en-IN'));
  }
  if (route === 'POST /api/extract') {
    if (!isSet(LLM_KEY)) return keyNotSet(res, 'LLM_API_KEY');
    const { text } = await readJson(req);
    return send(res, 200, await llmExtract(text || ''));
  }
  return send(res, 404, { error: 'unknown endpoint' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'method not allowed' });
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    console.error(req.method, url.pathname, e.message); // e.g. a wrong Sarvam key shows here
    send(res, 502, { error: 'request failed', detail: e.message });
  }
});

loadDb();
server.listen(PORT, () => {
  console.log(`ASHA Vaani running on http://localhost:${PORT}`);
  console.log(`  Sarvam voice: ${isSet(SARVAM_KEY) ? 'on' : 'key not set (using browser speech)'}`);
  console.log(`  LLM extraction: ${isSet(LLM_KEY) ? 'on' : 'key not set (using built-in parser)'}`);
});
