/*
 * ASHA Vaani – listening and speaking.
 *  Listening: Sarvam AI speech-to-text (if SARVAM_API_KEY is set on the server), otherwise the
 *             browser's built-in recogniser (Chrome / Edge), otherwise typing / tap buttons.
 *  Speaking:  Sarvam AI voices if available, otherwise the browser's voices.
 *  Noise:     microphone noise suppression + echo cancellation; the Sarvam path also measures the
 *             room's background noise for the first 0.4 s and only counts sound above it as speech.
 */
(function (root) {
  'use strict';
  const SR = root.SpeechRecognition || root.webkitSpeechRecognition;
  const S = { mode: 'none', muted: false, config: {}, onLevel: null, lastError: null, missingVoice: null };
  let active = null;
  let audioEl = null;

  function init(config) {
    S.config = config || {};
    if (S.config.sarvam && !S.preferBrowser && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) S.mode = 'sarvam';
    else if (SR) S.mode = 'browser';
    else S.mode = 'none';
    return S.mode;
  }
  const canListen = () => S.mode !== 'none';
  function stop() { if (active) active.stop(); }

  /** Resolves {text, confidence, reason: 'ok'|'nospeech'|'error', error} */
  function listen(opts) { return S.mode === 'sarvam' ? listenSarvam(opts) : listenBrowser(opts); }

  function silenceWatch(state, opts, finish) {
    const noSpeechMs = opts.noSpeechMs || 5000, endSilenceMs = opts.endSilenceMs || 2200, maxMs = opts.maxMs || 45000;
    return setInterval(() => {
      const now = Date.now();
      if (!state.heard && now - state.started > noSpeechMs) finish();
      else if (state.heard && now - state.last > endSilenceMs) finish();
      else if (now - state.started > maxMs) finish();
    }, 150);
  }

  function listenBrowser(opts) {
    return new Promise(resolve => {
      const rec = new SR();
      rec.lang = opts.lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      const st = { heard: false, started: Date.now(), last: Date.now() };
      let finalText = '', interim = '', err = null, done = false;
      const conf = [];
      const finish = () => {
        if (done) return; done = true;
        clearInterval(timer); active = null;
        try { rec.stop(); } catch (e) { /* already stopped */ }
        const text = (finalText + ' ' + interim).trim();
        const confidence = conf.length ? conf.reduce((a, b) => a + b, 0) / conf.length : null;
        resolve({ text, confidence, reason: text ? 'ok' : (err && err !== 'no-speech' && err !== 'aborted' ? 'error' : 'nospeech'), error: err });
      };
      rec.onresult = e => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) { finalText += ' ' + r[0].transcript; if (r[0].confidence > 0) conf.push(r[0].confidence); }
          else interim += r[0].transcript;
        }
        st.heard = true; st.last = Date.now();
        opts.onInterim && opts.onInterim((finalText + ' ' + interim).trim());
      };
      rec.onspeechstart = () => { st.last = Date.now(); };
      rec.onerror = e => { err = e.error; if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network'].includes(e.error)) finish(); };
      rec.onend = finish;
      const timer = silenceWatch(st, opts, finish);
      active = { stop: finish };
      try { rec.start(); } catch (e) { err = 'start-failed'; finish(); }
    });
  }

  async function listenSarvam(opts) {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) { return { text: '', reason: 'error', error: 'not-allowed' }; }
    const ctx = new (root.AudioContext || root.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    const st = { heard: false, started: Date.now(), last: Date.now() };
    let noiseFloor = 0.008, done = false;
    return new Promise(resolve => {
      const finish = async () => {
        if (done) return; done = true;
        clearInterval(timer); active = null;
        proc.disconnect(); src.disconnect(); stream.getTracks().forEach(t => t.stop());
        const rate = ctx.sampleRate; ctx.close();
        S.onLevel && S.onLevel(0);
        if (!st.heard) return resolve({ text: '', reason: 'nospeech' });
        opts.onInterim && opts.onInterim('…');
        try {
          const r = await fetch('/api/stt?lang=' + encodeURIComponent(opts.lang), { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: encodeWav(chunks, rate) });
          const j = await r.json();
          if (!r.ok) throw new Error(j.detail || j.error || 'speech service error');
          const text = (j.transcript || '').trim();
          resolve({ text, confidence: null, reason: text ? 'ok' : 'nospeech' });
        } catch (e) {
          S.lastError = e.message;
          if (SR) S.mode = 'browser'; // keep working with the browser recogniser
          resolve({ text: '', reason: 'error', error: e.message });
        }
      };
      proc.onaudioprocess = e => {
        const d = e.inputBuffer.getChannelData(0);
        chunks.push(new Float32Array(d));
        let sum = 0; for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
        const rms = Math.sqrt(sum / d.length);
        if (Date.now() - st.started < 400) noiseFloor = Math.max(noiseFloor, rms); // calibrate on background noise
        const threshold = Math.max(0.02, noiseFloor * 2.5);
        if (rms > threshold) { st.heard = true; st.last = Date.now(); }
        S.onLevel && S.onLevel(Math.min(1, rms / threshold / 2));
      };
      src.connect(proc); proc.connect(ctx.destination);
      const timer = silenceWatch(st, Object.assign({ endSilenceMs: 1800 }, opts, { maxMs: 28000 }), finish);
      active = { stop: finish };
    });
  }

  /** 16 kHz mono 16-bit WAV from Float32 chunks. */
  function encodeWav(chunks, inRate) {
    const outRate = 16000;
    const len = chunks.reduce((n, c) => n + c.length, 0);
    const all = new Float32Array(len);
    let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    const ratio = inRate / outRate, outLen = Math.floor(len / ratio);
    const buf = new ArrayBuffer(44 + outLen * 2), v = new DataView(buf);
    const wr = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
    wr(0, 'RIFF'); v.setUint32(4, 36 + outLen * 2, true); wr(8, 'WAVE'); wr(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, outRate, true);
    v.setUint32(28, outRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); wr(36, 'data'); v.setUint32(40, outLen * 2, true);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio), end = Math.min(len, Math.floor((i + 1) * ratio));
      let s = 0; for (let j = start; j < end; j++) s += all[j];
      const x = Math.max(-1, Math.min(1, s / Math.max(1, end - start)));
      v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  // ---------------------------------------------------------------- speaking
  let voices = [];
  function loadVoices() { voices = root.speechSynthesis ? root.speechSynthesis.getVoices() : []; }
  if (root.speechSynthesis) { loadVoices(); root.speechSynthesis.onvoiceschanged = loadVoices; }
  function pickVoice(code) {
    const base = code.split('-')[0].toLowerCase();
    const norm = v => (v.lang || '').replace('_', '-').toLowerCase();
    return voices.find(v => norm(v) === code.toLowerCase()) || voices.find(v => norm(v).startsWith(base));
  }
  const hasVoice = code => S.config.sarvam || !!pickVoice(code);

  async function speak(text, code) {
    if (S.muted || !text) return;
    if (S.config.sarvam && S.sarvamTTS !== false) {
      try {
        const r = await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, lang: code }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.detail || j.error);
        for (const a of (j.audios || [j.audio])) { if (S.muted) break; await playB64(a, j.mime); } // long replies come in parts
        return;
      } catch (e) { S.lastError = e.message; S.sarvamTTS = false; }
    }
    return speakBrowser(text, code);
  }
  function speakBrowser(text, code) {
    if (!root.speechSynthesis) return Promise.resolve();
    const voice = pickVoice(code);
    if (!voice && !code.startsWith('en')) { S.missingVoice = code; return Promise.resolve('no-voice'); }
    root.speechSynthesis.cancel();
    const parts = text.match(/[^.?!।]+[.?!।]?/g) || [text]; // short chunks: Chrome cuts long utterances
    return parts.reduce((p, part) => p.then(() => new Promise(res => {
      if (S.muted) return res();
      const u = new SpeechSynthesisUtterance(part.trim());
      u.lang = code; if (voice) u.voice = voice; u.rate = 0.95;
      const t = setTimeout(res, 2000 + part.length * 110);
      u.onend = u.onerror = () => { clearTimeout(t); res(); };
      root.speechSynthesis.speak(u);
    })), Promise.resolve());
  }
  function playB64(b64, mime) {
    return new Promise(res => {
      audioEl = new Audio('data:' + (mime || 'audio/wav') + ';base64,' + b64);
      audioEl.onended = audioEl.onerror = () => res();
      audioEl.play().catch(() => res());
    });
  }
  function stopSpeaking() { if (root.speechSynthesis) root.speechSynthesis.cancel(); if (audioEl) audioEl.pause(); }

  /** Short tone so the ASHA knows when to start talking. */
  let beepCtx = null;
  function beep(freq = 880, ms = 120) {
    if (S.muted) return;
    try {
      beepCtx = beepCtx || new (root.AudioContext || root.webkitAudioContext)();
      const o = beepCtx.createOscillator(), g = beepCtx.createGain();
      o.frequency.value = freq; g.gain.value = 0.08;
      o.connect(g); g.connect(beepCtx.destination); o.start(); o.stop(beepCtx.currentTime + ms / 1000);
    } catch (e) { /* audio not available */ }
  }

  root.AV = root.AV || {};
  root.AV.speech = { S, init, canListen, listen, stop, speak, stopSpeaking, beep, hasVoice, encodeWav, hasBrowserRecogniser: !!SR };
})(typeof self !== 'undefined' ? self : this);
