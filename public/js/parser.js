/*
 * ASHA Vaani – speech understanding for Kannada, Hindi and English (and any mix).
 * Turns a spoken visit description into structured register fields.
 * Pure functions: runs in the browser (window.AV.parser) and in Node (tests, server).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.AV = root.AV || {}; root.AV.parser = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- numbers
  const ONES = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
    ondu: 1, eradu: 2, mooru: 3, muru: 3, naalku: 4, nalku: 4, aidu: 5, aaru: 6, elu: 7, yelu: 7, entu: 8, yentu: 8, ombattu: 9,
    'ಒಂದು': 1, 'ಎರಡು': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ಐದು': 5, 'ಆರು': 6, 'ಏಳು': 7, 'ಎಂಟು': 8, 'ಒಂಬತ್ತು': 9,
    ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhah: 6, chhe: 6, saat: 7, aath: 8, nau: 9,
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
    // Hindi ordinals ("सातवां महीना" = 7th month, "दूसरा टीका" = 2nd dose)
    'पहला': 1, 'पहली': 1, 'दूसरा': 2, 'दूसरी': 2, 'तीसरा': 3, 'तीसरी': 3, 'चौथा': 4, 'चौथी': 4,
    'पांचवा': 5, 'पांचवां': 5, 'पाँचवाँ': 5, 'पांचवीं': 5, 'छठा': 6, 'छठी': 6, 'सातवां': 7, 'सातवाँ': 7, 'सातवा': 7, 'सातवीं': 7,
    'आठवां': 8, 'आठवाँ': 8, 'आठवा': 8, 'आठवीं': 8, 'नौवां': 9, 'नौवाँ': 9, 'नौवा': 9, 'नवां': 9, 'नौवीं': 9
  };
  const TENS = {
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
    tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17,
    eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30,
    hattu: 10, hannondu: 11, hanneradu: 12, hadimooru: 13, hadinaalku: 14, hadinaidu: 15, hadinaaru: 16, hadinelu: 17, hadinentu: 18, hattombattu: 19,
    ippattu: 20, moovattu: 30, muvattu: 30, nalavattu: 40, nalvattu: 40, aivattu: 50, ivattu: 50, aravattu: 60,
    eppattu: 70, embattu: 80, tombattu: 90, thombattu: 90,
    'ಹತ್ತು': 10, 'ಹನ್ನೊಂದು': 11, 'ಹನ್ನೆರಡು': 12, 'ಹದಿಮೂರು': 13, 'ಹದಿನಾಲ್ಕು': 14, 'ಹದಿನೈದು': 15, 'ಹದಿನಾರು': 16,
    'ಹದಿನೇಳು': 17, 'ಹದಿನೆಂಟು': 18, 'ಹತ್ತೊಂಬತ್ತು': 19,
    'ಇಪ್ಪತ್ತು': 20, 'ಮೂವತ್ತು': 30, 'ನಲವತ್ತು': 40, 'ನಲ್ವತ್ತು': 40, 'ಐವತ್ತು': 50, 'ಅರವತ್ತು': 60, 'ಎಪ್ಪತ್ತು': 70, 'ಎಂಬತ್ತು': 80, 'ತೊಂಬತ್ತು': 90,
    das: 10, gyarah: 11, barah: 12, terah: 13, chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnis: 19,
    bees: 20, tees: 30, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, sattar: 70, assi: 80, nabbe: 90,
    'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'तेरह': 13, 'चौदह': 14, 'पंद्रह': 15, 'पन्द्रह': 15, 'सोलह': 16, 'सत्रह': 17, 'अठारह': 18, 'उन्नीस': 19,
    'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90
  };

  // Hindi has a separate word for every number from 21 to 99 (with common spelling variants).
  const HINDI_21_99 = `21 इक्कीस इकीस ikkis|22 बाईस बाइस bais|23 तेईस तेइस teis|24 चौबीस चौबिस chaubis|25 पच्चीस पच्चिस पचीस pachchis pachis|26 छब्बीस छब्बिस chhabbis|
27 सत्ताईस सत्ताइस sattais|28 अट्ठाईस अट्ठाइस अठाइस atthais|29 उनतीस untis|31 इकतीस iktis|32 बत्तीस battis|33 तैंतीस tentis taintis|
34 चौंतीस chauntis|35 पैंतीस paintis|36 छत्तीस chhattis|37 सैंतीस saintis|38 अड़तीस artis|39 उनतालीस उनचालीस untalis|
41 इकतालीस iktalis|42 बयालीस bayalis|43 तैंतालीस taintalis|44 चवालीस चौवालीस chavalis|45 पैंतालीस paintalis|
46 छियालीस chhiyalis|47 सैंतालीस saintalis|48 अड़तालीस artalis|49 उनचास unchas|51 इक्यावन ikyavan|52 बावन बाबन baavan bawan|
53 तिरेपन तिरपन tirepan|54 चौवन चव्वन chauvan|55 पचपन pachpan|56 छप्पन chhappan|57 सत्तावन sattavan|58 अट्ठावन अठावन atthavan|
59 उनसठ unsath|61 इकसठ iksath|62 बासठ basath|63 तिरेसठ तिरसठ tiresath|64 चौंसठ chaunsath|65 पैंसठ painsath|66 छियासठ chhiyasath|
67 सड़सठ sarsath|68 अड़सठ arsath|69 उनहत्तर unhattar|71 इकहत्तर ikhattar|72 बहत्तर bahattar|73 तिहत्तर tihattar|
74 चौहत्तर chauhattar|75 पचहत्तर pachhattar|76 छिहत्तर chhihattar|77 सतहत्तर sathattar|78 अठहत्तर athhattar|79 उन्यासी उनासी unyasi|
81 इक्यासी ikyasi|82 बयासी bayasi|83 तिरासी tirasi|84 चौरासी chaurasi|85 पचासी pachasi|86 छियासी chhiyasi|87 सत्तासी sattasi|
88 अट्ठासी atthasi|89 नवासी नवासि navasi|91 इक्यानवे ikyanave|92 बानवे banave|93 तिरानवे tiranave|94 चौरानवे chauranave|
95 पचानवे pachanave|96 छियानवे chhiyanave|97 सत्तानवे sattanave|98 अट्ठानवे atthanave|99 निन्यानवे ninyanave`;
  // spoken spellings of 11–19 as speech services often write them ("बारा" for बारह). Not तेरा ("your") or "bara" ("big").
  Object.assign(TENS, {
    'ग्यारा': 11, 'ग्याराह': 11, 'बारा': 12, 'बाराह': 12, 'बारहा': 12, 'चौदा': 14, 'चौदाह': 14, 'पंद्रा': 15, 'पन्द्रा': 15, 'पंदरह': 15,
    'सोला': 16, 'सतरा': 17, 'सत्तरह': 17, 'अठारा': 18, 'अट्ठारह': 18, 'उन्निस': 19, 'उन्नीस': 19,
    gyara: 11, gyaara: 11, gyaarah: 11, baarah: 12, baara: 12, terah: 13, chauda: 14, pandra: 15, solah: 16, sola: 16, satra: 17, athara: 18, atharah: 18, unnees: 19
  });
  HINDI_21_99.split('|').forEach(row => {
    const [n, ...words] = row.trim().split(/\s+/);
    words.forEach(w => { TENS[w] = Number(n); });
  });

  // Kannada fuses tens and ones into one word: ಇಪ್ಪತ್ತೊಂದು (21) … ಐವತ್ತೆಂಟು (58) … ತೊಂಬತ್ತೊಂಬತ್ತು (99).
  const KN_TENS = { 'ಇಪ್ಪತ್ತು': 20, 'ಮೂವತ್ತು': 30, 'ನಲವತ್ತು': 40, 'ನಲ್ವತ್ತು': 40, 'ಐವತ್ತು': 50, 'ಅರವತ್ತು': 60, 'ಎಪ್ಪತ್ತು': 70, 'ಎಂಬತ್ತು': 80, 'ತೊಂಬತ್ತು': 90 };
  const KN_ONES_SIGN = [[1, 'ೊಂದು'], [2, 'ೆರಡು'], [5, 'ೈದು'], [6, 'ಾರು'], [7, 'ೇಳು'], [8, 'ೆಂಟು'], [9, 'ೊಂಬತ್ತು']];
  for (const [w, tv] of Object.entries(KN_TENS)) {
    const stemVowel = w.slice(0, -1);      // ಇಪ್ಪತ್ತ
    const stemHalant = w.slice(0, -2);     // ಇಪ್ಪತ್
    KN_ONES_SIGN.forEach(([n, sign]) => { TENS[stemVowel + sign] = tv + n; });
    [[3, 'ಮೂರು'], [4, 'ನಾಲ್ಕು']].forEach(([n, ow]) => {
      TENS[stemHalant + ow] = tv + n; TENS[stemVowel + '್' + ow] = tv + n; TENS[w + ow] = tv + n;
    });
  }
  const KN_ROMAN_TENS = { ippatt: 20, moovatt: 30, nalavatt: 40, aivatt: 50, aravatt: 60, eppatt: 70, embatt: 80, tombatt: 90 };
  const KN_ROMAN_ONES = { ondu: 1, eradu: 2, mooru: 3, naalku: 4, aidu: 5, aaru: 6, elu: 7, entu: 8, ombattu: 9 };
  for (const [st, tv] of Object.entries(KN_ROMAN_TENS)) for (const [o, ov] of Object.entries(KN_ROMAN_ONES)) TENS[st + o] = tv + ov;

  const HUNDREDS = {
    hundred: 100, nooru: 100, noora: 100, nuru: 100, 'ನೂರು': 100, 'ನೂರ': 100, 'ನೂರಾ': 100, sau: 100, 'सौ': 100,
    innooru: 200, innoora: 200, 'ಇನ್ನೂರು': 200, 'ಇನ್ನೂರ': 200, munnooru: 300, 'ಮುನ್ನೂರು': 300, 'ಮುನ್ನೂರ': 300
  };
  const FRACT = { dedh: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5, dhai: 2.5, 'ढाई': 2.5 };
  const KN_VOWEL = { 'ಾ': 'ಆ', 'ಿ': 'ಇ', 'ೀ': 'ಈ', 'ು': 'ಉ', 'ೂ': 'ಊ', 'ೆ': 'ಎ', 'ೇ': 'ಏ', 'ೈ': 'ಐ', 'ೊ': 'ಒ', 'ೋ': 'ಓ' };

  // English number words written in Devanagari / Kannada script ("वन फिफ्टी बाय हंड्रेड", "ಒನ್ ಫಿಫ್ಟಿ")
  const ENG_IN_SCRIPT = {
    1: ['वन', 'ಒನ್'], 2: ['टू', 'ಟು', 'ಟೂ'], 3: ['थ्री', 'ತ್ರೀ'], 4: ['फोर', 'फ़ोर', 'ಫೋರ್'], 5: ['फाइव', 'फ़ाइव', 'ಫೈವ್'],
    6: ['सिक्स', 'ಸಿಕ್ಸ್'], 7: ['सेवन', 'सेवेन', 'ಸೆವೆನ್', 'ಸೆವನ್'], 8: ['एट', 'एइट', 'ಎಯ್ಟ್', 'ಏಟ್'], 9: ['नाइन', 'ನೈನ್']
  };
  const ENG_TENS_IN_SCRIPT = {
    10: ['टेन', 'ಟೆನ್'], 11: ['इलेवन', 'ಇಲೆವೆನ್'], 12: ['ट्वेल्व', 'ಟ್ವೆಲ್ವ್'], 13: ['थर्टीन', 'ಥರ್ಟೀನ್'], 14: ['फोर्टीन', 'ಫೋರ್ಟೀನ್'],
    15: ['फिफ्टीन', 'फ़िफ़्टीन', 'ಫಿಫ್ಟೀನ್'], 16: ['सिक्सटीन', 'ಸಿಕ್ಸ್ಟೀನ್'], 17: ['सेवनटीन', 'ಸೆವೆಂಟೀನ್'], 18: ['एटीन', 'ಏಟೀನ್'],
    19: ['नाइनटीन', 'ನೈಂಟೀನ್'], 20: ['ट्वेंटी', 'ट्वेन्टी', 'ಟ್ವೆಂಟಿ'], 30: ['थर्टी', 'ಥರ್ಟಿ'], 40: ['फोर्टी', 'फ़ोर्टी', 'ಫೋರ್ಟಿ'],
    50: ['फिफ्टी', 'फ़िफ़्टी', 'फिफ़्टी', 'ಫಿಫ್ಟಿ'], 60: ['सिक्सटी', 'सिक्स्टी', 'ಸಿಕ್ಸ್ಟಿ'], 70: ['सेवेंटी', 'सेवंटी', 'सेवनटी', 'ಸೆವೆಂಟಿ'],
    80: ['एटी', 'एइटी', 'ಏಟಿ', 'ಎಯ್ಟಿ'], 90: ['नाइंटी', 'नाइन्टी', 'ನೈಂಟಿ']
  };
  for (const [v, ws] of Object.entries(ENG_IN_SCRIPT)) ws.forEach(w => { ONES[w] = Number(v); });
  for (const [v, ws] of Object.entries(ENG_TENS_IN_SCRIPT)) ws.forEach(w => { TENS[w] = Number(v); });
  ['हंड्रेड', 'हन्ड्रेड', 'ಹಂಡ್ರೆಡ್'].forEach(w => { HUNDREDS[w] = 100; });
  ['पॉइंट', 'प्वाइंट'].forEach(() => {}); // "point" in Devanagari is already handled in normalize()

  // Kannada tens in their joining form, as speech services sometimes split them: "ಇಪ್ಪತ್ತ ಎರಡು", "ಐವತ್ ಎಂಟು"
  for (const [w, tv] of Object.entries(KN_TENS)) { TENS[w.slice(0, -1)] = tv; TENS[w.slice(0, -2)] = tv; }
  for (const [st, tv] of Object.entries(KN_ROMAN_TENS)) { TENS[st] = tv; TENS[st + 'a'] = tv; }

  const basicValue = t => (ONES[t] !== undefined ? ONES[t] : TENS[t] !== undefined ? TENS[t] : null);

  // Near-spelling match for number words in Indian scripts ("ಇಪ್ಪತೆರಡು" → ಇಪ್ಪತ್ತೆರಡು, "बाइस" → बाईस).
  let INDIC_NUMBER_WORDS = null;
  function fuzzyNumber(t) {
    // only longer words: short ones like ಇತ್ತು ("was") or ಮತ್ತು ("and") are one letter away from ಹತ್ತು (10)
    if (t.length < 7 || /[a-z0-9]/.test(t) || !/[\u0900-\u097F\u0C80-\u0CFF]/.test(t)) return null;
    if (!INDIC_NUMBER_WORDS) {
      INDIC_NUMBER_WORDS = [];
      for (const dict of [ONES, TENS]) for (const [w, v] of Object.entries(dict)) if (/[\u0900-\u097F\u0C80-\u0CFF]/.test(w) && w.length >= 3) INDIC_NUMBER_WORDS.push([w, v, dict === ONES ? 'o' : 't']);
    }
    let best = null, second = 0;
    for (const [w, v, k] of INDIC_NUMBER_WORDS) {
      if (Math.abs(w.length - t.length) > 2) continue;
      const sc = 1 - levDist(w, t) / Math.max(w.length, t.length);
      if (!best || sc > best.sc) { if (best && best.v !== v) second = Math.max(second, best.sc); best = { sc, v, k }; }
      else if (v !== best.v) second = Math.max(second, sc);
    }
    return best && best.sc >= 0.8 && best.sc - second >= 0.05 ? best : null;
  }
  function levDist(a, b) {
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }

  /**
   * Kannada number words that carry extra endings:
   * ನೂರೈವತ್ತು (150, fused hundred), ಎರಡೂವರೆ (2½), ಏಳನೇ (7th).
   * Returns {v, kind:'n'} for a value that can still take ones, {v, kind:'d'} for a finished value, or null.
   */
  function complexNumber(t) {
    if (t.startsWith('ನೂರ') && HUNDREDS[t] === undefined && t.length > 4) {
      const rest = t.slice(3), cands = [];
      if (KN_VOWEL[rest[0]]) cands.push(KN_VOWEL[rest[0]] + rest.slice(1));
      if (rest[0] === 'ಾ') cands.push(rest.slice(1));
      cands.push(rest);
      for (const c of cands) { const v = basicValue(c); if (v !== null && v < 100) return { v: 100 + v, kind: 'n' }; }
    }
    let m = t.match(/^(.+?)(?:ೂವರೆ|ುವರೆ|ವರೆ)$/) || t.match(/^(.+?)(?:oovare|uvare|vare)$/);
    if (m) {
      const v = [m[1] + 'ು', m[1] + 'u', m[1]].map(basicValue).find(x => x !== null);
      if (v !== undefined) return { v: v + 0.5, kind: 'd' };
    }
    m = t.match(/^(.+)ನೇ$/);
    if (m) {
      if (m[1] === 'ಮೊದಲ' || m[1] === 'ಒಂದ') return { v: 1, kind: 'd' };
      const v = [m[1] + 'ು', m[1]].map(basicValue).find(x => x !== null);
      if (v !== undefined) return { v, kind: 'd' };
    }
    return null;
  }

  /** Replace spoken number words (any of the three languages) with digits. */
  function wordsToDigits(text) {
    const out = [];
    const ONES_TMP = {}, TENS_TMP = {};
    let cur = null, kind = null, hasHundred = false, frac = null;
    const flushFrac = () => { if (frac) { out.push(String(frac.v)); frac = null; } };
    const flush = () => {
      flushFrac();
      if (cur !== null) out.push(String(cur));
      cur = null; kind = null; hasHundred = false;
    };
    for (const t of text.split(' ')) {
      if (!t) continue;
      if (FRACT[t] !== undefined) { flush(); frac = { v: FRACT[t], word: t }; continue; }
      if (HUNDREDS[t] !== undefined) {
        const h = HUNDREDS[t];
        if (frac) { cur = Math.round(frac.v * 100); frac = null; }
        else if (h === 100 && cur !== null && cur < 10 && !hasHundred) cur = cur * 100;
        else if (h === 100 && cur === null) cur = 100;
        else { if (cur !== null) flush(); cur = h; }
        hasHundred = true; kind = 'h'; continue;
      }
      flushFrac();
      let cx = basicValue(t) === null && HUNDREDS[t] === undefined ? complexNumber(t) : null;
      if (!cx && basicValue(t) === null && HUNDREDS[t] === undefined && FRACT[t] === undefined) {
        const fz = fuzzyNumber(t); // a number word with a small spelling difference
        if (fz) { if (fz.k === 'o') { ONES_TMP[t] = fz.v; } else { TENS_TMP[t] = fz.v; } }
      }
      if (cx) {
        if (cx.kind === 'd') { flush(); out.push(String(cx.v)); continue; }
        flush(); cur = cx.v; kind = 't'; hasHundred = true; continue;
      }
      if (TENS[t] !== undefined || TENS_TMP[t] !== undefined) {
        const v = TENS[t] !== undefined ? TENS[t] : TENS_TMP[t];
        if (cur === null) cur = v;
        else if (kind === 'h') cur += v;
        else if (kind === 'o' && !hasHundred && cur < 10) { cur = cur * 100 + v; hasHundred = true; } // "one fifty"
        else { flush(); cur = v; }
        kind = 't'; continue;
      }
      if (ONES[t] !== undefined || ONES_TMP[t] !== undefined) {
        const v = ONES[t] !== undefined ? ONES[t] : ONES_TMP[t];
        if (cur === null) cur = v;
        else if ((kind === 't' && cur % 10 === 0) || kind === 'h') cur += v;
        else { flush(); cur = v; }
        kind = 'o'; continue;
      }
      if (/^\d+$/.test(t) && cur !== null && kind === 'h' && Number(t) < 100) { cur += Number(t); flush(); continue; } // "ek sau 40"
      flush();
      out.push(t);
    }
    flush();
    return out.join(' ');
  }

  /** Lower-case, native digits → ASCII, number words → digits, tidy punctuation. */
  function normalize(text) {
    let s = String(text || '').toLowerCase();
    s = s.replace(/[೦-೯]/g, d => String(d.charCodeAt(0) - 0x0CE6))
         .replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x0966));
    s = s.replace(/[​-‍]/g, '');
    s = s.replace(/[,;:!?।॥"“”'‘’()\[\]]/g, ' ').replace(/-/g, ' ');
    s = s.replace(/([^\d\s.])\.(?=[^\d\s.])/g, '$1').replace(/([^\d\s.])\.(?=\s|$)/g, '$1'); // b.p. → bp, ಕೆ.ಜಿ. → ಕೆಜಿ
    s = s.replace(/(\d)([^\d\s.\/])/g, '$1 $2').replace(/([^\d\s.\/])(\d)/g, '$1 $2');
    s = s.replace(/\s+/g, ' ').trim();
    s = wordsToDigits(s);
    s = s.replace(/(\d+)\s*(?:point|ಪಾಯಿಂಟ್|पॉइंट|प्वाइंट|दशमलव)\s*(\d)/g, '$1.$2');
    s = s.replace(/(?:saadhe|saade|sade|साढ़े|साढे)\s+(\d{1,2})(?!\d)/g, '$1.5'); // "साढ़े नौ" = 9.5
    s = s.replace(/(?:sava|savaa|सवा)\s+(\d{1,2})(?![\d.])/g, (m, n) => String(Number(n) + 0.25)); // सवा दस = 10.25
    s = s.replace(/(?:paune|पौने)\s+(\d{1,2})(?![\d.])/g, (m, n) => String(Number(n) - 0.25)); // पौने दस = 9.75
    s = s.replace(/(\d)\.(?!\d)/g, '$1').replace(/(^|\s)\.(?=\s|$)/g, ' ');
    return s.replace(/\s+/g, ' ').trim();
  }

  // ---------------------------------------------------------------- keyword helpers
  const isLatin = w => /^[a-z0-9 .\/]+$/.test(w);
  /** All start indices of keyword in s (Latin keywords need word boundaries). */
  function findAll(s, kw) {
    const res = [];
    let i = s.indexOf(kw);
    while (i !== -1) {
      if (!isLatin(kw)) res.push(i);
      else {
        const before = i === 0 ? ' ' : s[i - 1];
        const after = s[i + kw.length] === undefined ? ' ' : s[i + kw.length];
        if (!/[a-z]/.test(before) && !/[a-z]/.test(after)) res.push(i);
      }
      i = s.indexOf(kw, i + 1);
    }
    return res;
  }
  const hasAny = (s, list) => list.some(k => findAll(s, k).length > 0);
  function afterKeyword(s, list, span) {
    const res = [];
    for (const k of list) for (const i of findAll(s, k)) res.push(s.slice(i + k.length, i + k.length + span));
    return res;
  }
  const escapeRe = w => w.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const alt = list => list.map(escapeRe).join('|');

  // ---------------------------------------------------------------- vocabularies
  const KW = {
    bp: ['blood pressure', 'bp', 'b p', 'ಬಿಪಿ', 'ಬಿ ಪಿ', 'ರಕ್ತದೊತ್ತಡ', 'बीपी', 'बी पी', 'ब्लड प्रेशर', 'रक्तचाप'],
    bpSep: ['/', 'by', 'over', 'upon', 'bai', 'ಬೈ', 'ಓವರ್', 'ಬಟ', 'बाय', 'बाई', 'ओवर', 'बटा'],
    hb: ['ಹೆಚ್ಬಿ', 'ಹೆಚ್ ಬಿ', 'haemoglobin', 'hemoglobin', 'himoglobin', 'hb', 'h b', 'ಹಿಮೋಗ್ಲೋಬಿನ್', 'ಹಿಮೋಗ್ಲೊಬಿನ್', 'ಎಚ್ ಬಿ', 'ಎಚ್ಬಿ', 'ಹೆಚ್ ಬಿ', 'हीमोग्लोबिन', 'हिमोग्लोबिन', 'एचबी', 'एच बी', 'खून की मात्रा'],
    weight: ['weight', 'weigh', 'wajan', 'vajan', 'wazan', 'tooka', 'ತೂಕ', 'वजन', 'वज़न', 'वेट', 'ವೇಟ್', 'ವೈಟ್'],
    kg: ['kgs', 'kg', 'kilograms', 'kilogram', 'kilos', 'kilo', 'ಕೆಜಿ', 'ಕೆ ಜಿ', 'ಕಿಲೋ', 'ಕಿಲೊ', 'किलो', 'केजी', 'के जी'],
    month: ['months', 'month', 'tingalu', 'tingal', 'ತಿಂಗಳ', 'mahine', 'mahina', 'maheene', 'maheena', 'महीन', 'महिन', 'मास', 'मंथ', 'ಮಂತ್'],
    ordinal: ['st', 'nd', 'rd', 'th', 'ನೇ', 'वें', 'वाँ', 'वां', 'वीं', 'वा'],
    next: ['next', 'follow up', 'mundina', 'ಮುಂದಿನ', 'agla', 'agli', 'agle', 'अगला', 'अगली', 'अगले', 'फॉलो अप', 'नेक्स्ट', 'ನೆಕ್ಸ್ಟ್'],
    dateWord: ['डेट', 'ಡೇಟ್', 'tareekh', 'tarikh', 'tarik', 'date', 'ತಾರೀಖು', 'ತಾರೀಖ', 'ತಾರೀಕು', 'तारीख', 'तारीख़', 'तारीक'],
    days: ['days', 'day', 'dina', 'ದಿನ', 'din', 'दिन', 'डेज़', 'डेज', 'ಡೇಸ್'],
    week: ['next week', 'mundina vaara', 'ಮುಂದಿನ ವಾರ', 'agle hafte', 'अगले हफ्ते', 'अगले हफ़्ते', 'अगले सप्ताह'],
    weekWord: ['वीक्स', 'वीक', 'ವೀಕ್ಸ್', 'ವೀಕ್', 'weeks', 'week', 'vaara', 'ವಾರ', 'hafte', 'हफ्ते', 'हफ़्ते', 'हफ्ता', 'हफ़्ता', 'सप्ताह'],
    dayAfter: ['day after tomorrow', 'naadiddu', 'ನಾಡಿದ್ದು', 'parson', 'parso', 'परसों'],
    tomorrow: ['tomorrow', 'naale', 'ನಾಳೆ', 'kal', 'कल', 'टुमॉरो', 'टुमारो', 'ಟುಮಾರೋ'],
    pregnancy: ['प्रेग्नेंट', 'प्रेगनेंट', 'प्रेग्नेन्ट', 'ಪ್ರೆಗ್ನೆಂಟ್', 'pregnant', 'pregnancy', 'garbhini', 'ಗರ್ಭಿಣಿ', 'ಪ್ರೆಗ್ನೆಂಟ್', 'ಪ್ರಗ್ನೆಂಟ್', 'ಪ್ರೆಗ್ನೆನ್ಸಿ', 'गर्भवती', 'प्रेगनेंट', 'प्रेग्नेंट', 'गर्भ', 'anc'],
    newborn: ['newborn', 'new born', 'baby', 'magu', 'ಮಗು', 'ಮಗುವ', 'ಶಿಶು', 'ನವಜಾತ', 'नवजात', 'शिशु', 'बच्चा', 'बच्ची', 'बच्चे', 'baccha', 'bachcha'],
    negation: ['illa', 'ಇಲ್ಲ', 'ಇಲ್ಲಾ', 'nahi', 'nahin', 'नहीं', 'नही', 'not', 'no', 'none', 'absent']
  };
  const INTENSE = ['severe', 'very', 'heavy', 'high', 'bahut', 'tez', 'tej', 'zyada', 'jyada', 'tumba', 'thumba', 'joru', 'jor',
    'ತುಂಬಾ', 'ಜೋರು', 'ಜೋರಾಗಿ', 'ತೀವ್ರ', 'ಹೆಚ್ಚು', 'बहुत', 'तेज', 'तेज़', 'ज्यादा', 'ज़्यादा', 'तीव्र'];

  const SYMPTOMS = {
    swelling: ['स्वेलिंग', 'ಸ್ವೆಲ್ಲಿಂಗ್', 'swelling', 'swollen', 'sujan', 'soojan', 'baavu', 'bavu', 'oota', 'सूजन', 'ಊತ', 'ಬಾವು', 'ಊದಿಕೊಂಡ'],
    bleeding: ['bleeding', 'raktasrava', 'blood going', 'khoon beh', 'ರಕ್ತಸ್ರಾವ', 'ರಕ್ತ ಹೋಗ', 'ಬ್ಲೀಡಿಂಗ್', 'खून बह', 'खून आ', 'रक्तस्राव', 'ब्लीडिंग'],
    headache: ['हेडेक', 'हेडएक', 'ಹೆಡೇಕ್', 'headache', 'head ache', 'tale novu', 'talenovu', 'sir dard', 'sar dard', 'sirdard', 'ತಲೆನೋವು', 'ತಲೆ ನೋವು', 'सिरदर्द', 'सिर दर्द', 'सर दर्द', 'सिर में दर्द'],
    blurredVision: ['blurred', 'blurry', 'kannu manju', 'dhundhla', 'ಕಣ್ಣು ಮಂಜು', 'ಕಣ್ಣು ಮಸುಕು', 'ಮಸುಕು', 'धुंधला', 'धुंधली'],
    convulsions: ['fits', 'convulsion', 'convulsions', 'seizure', 'jhatke', 'ಫಿಟ್ಸ್', 'ಸೆಳೆತ', 'ಮೂರ್ಛೆ', 'झटके', 'दौरा', 'दौरे', 'मिर्गी'],
    fever: ['फीवर', 'fever', 'jwara', 'jvara', 'bukhar', 'ಜ್ವರ', 'ಫೀವರ್', 'बुखार'],
    reducedMovement: ['reduced movement', 'less movement', 'movement less', 'movement kam', 'not moving', 'halchal kam', 'magu aadtilla',
      'ಮಗು ಆಡುತ್ತಿಲ್ಲ', 'ಚಲನೆ ಕಡಿಮೆ', 'ಮಗು ಚಲಿಸುತ್ತಿಲ್ಲ', 'ಅಲುಗಾಟ ಕಡಿಮೆ', 'हलचल कम', 'हलचल नहीं', 'हिल नहीं', 'कम हिल'],
    notFeeding: ['not feeding', 'not sucking', 'not drinking milk', 'feeding illa', 'haalu kudiyuttilla', 'haalu kudithilla', 'doodh nahi',
      'ಹಾಲು ಕುಡಿಯುತ್ತಿಲ್ಲ', 'ಹಾಲು ಕುಡಿತಿಲ್ಲ', 'ಹಾಲು ಕುಡಿಯೋದಿಲ್ಲ', 'ಫೀಡಿಂಗ್ ಇಲ್ಲ', 'दूध नहीं', 'स्तनपान नहीं'],
    fastBreathing: ['fast breathing', 'breathing fast', 'rapid breathing', 'difficulty breathing', 'breathless', 'chest indrawing', 'tez saans',
      'ಉಸಿರಾಟ ವೇಗ', 'ವೇಗವಾಗಿ ಉಸಿರ', 'ಜೋರಾಗಿ ಉಸಿರ', 'ಉಸಿರಾಟದ ತೊಂದರೆ', 'ಉಸಿರು ಕಟ್ಟು', 'तेज सांस', 'तेज़ सांस', 'सांस तेज', 'सांस फूल', 'सांस लेने में'],
    coldBody: ['very cold', 'cold body', 'body cold', 'thanda', 'ಮೈ ತಣ್ಣಗೆ', 'ತಣ್ಣಗಿದೆ', 'ठंडा', 'ठंडी'],
    yellowSkin: ['jaundice', 'yellow', 'peela', 'piliya', 'kamale', 'ಹಳದಿ', 'ಕಾಮಾಲೆ', 'पीलिया', 'पीला', 'पीली'],
    vomiting: ['vomiting', 'vomit', 'vaanti', 'ulti', 'ವಾಂತಿ', 'उल्टी'],
    abdominalPain: ['stomach pain', 'abdominal pain', 'hotte novu', 'pet dard', 'ಹೊಟ್ಟೆ ನೋವು', 'ಹೊಟ್ಟೆನೋವು', 'पेट दर्द', 'पेट में दर्द']
  };

  const MEDICINES = {
    iron: ['iron', 'ifa', 'ಐರನ್', 'ಕಬ್ಬಿಣ', 'आयरन', 'आइरन', 'लौह'],
    calcium: ['calcium', 'ಕ್ಯಾಲ್ಸಿಯಂ', 'ಕ್ಯಾಲ್ಶಿಯಂ', 'कैल्शियम', 'कैल्सियम'],
    folicAcid: ['folic', 'ಫೋಲಿಕ್', 'फोलिक'],
    ors: ['ors', 'o r s', 'ಒ ಆರ್ ಎಸ್', 'ಓಆರ್ಎಸ್', 'ओआरएस', 'ओ आर एस'],
    zinc: ['zinc', 'ಜಿಂಕ್', 'जिंक'],
    albendazole: ['albendazole', 'deworming', 'ಆಲ್ಬೆಂಡಜೋಲ್', 'एल्बेंडाजोल']
  };

  const VACCINES = {
    BCG: ['bcg', 'ಬಿಸಿಜಿ', 'बीसीजी'],
    OPV: ['opv', 'polio', 'ಪೋಲಿಯೊ', 'ಪೋಲಿಯೋ', 'पोलियो'],
    Pentavalent: ['penta', 'pentavalent', 'ಪೆಂಟಾ', 'पेंटा'],
    Rotavirus: ['rota', 'rotavirus', 'ರೋಟಾ', 'रोटा'],
    MR: ['mr', 'measles', 'ದಡಾರ', 'खसरा', 'मीज़ल्स', 'मीजल्स'],
    IPV: ['ipv'],
    'Vitamin A': ['vitamin a', 'ವಿಟಮಿನ್ ಎ', 'विटामिन ए'],
    'Hepatitis B': ['hepatitis', 'hep b', 'ಹೆಪಟೈಟಿಸ್', 'हेपेटाइटिस']
  };

  const TD = ['td', 't d', 'tetanus', 'ಟಿಡಿ', 'ಟಿ ಡಿ', 'ಟೆಟನಸ್', 'टीडी', 'टी डी', 'टिटनेस'];
  const TD_DOSE = {
    'Td-1': ['first', '1st', 'modala', 'modalane', 'ಮೊದಲ', 'pehla', 'pehli', 'पहला', 'पहली'],
    'Td-2': ['second', '2nd', 'eradane', 'ಎರಡನೇ', 'doosra', 'doosri', 'दूसरा', 'दूसरी'],
    'Td-Booster': ['booster', 'ಬೂಸ್ಟರ್', 'बूस्टर']
  };

  const MONTHS = [
    ['january', 'jan', 'ಜನವರಿ', 'जनवरी'], ['february', 'feb', 'ಫೆಬ್ರವರಿ', 'फरवरी'], ['march', 'ಮಾರ್ಚ್', 'मार्च'],
    ['april', 'ಏಪ್ರಿಲ್', 'अप्रैल'], ['may', 'ಮೇ', 'मई'], ['june', 'ಜೂನ್', 'जून'], ['july', 'ಜುಲೈ', 'जुलाई'],
    ['august', 'aug', 'ಆಗಸ್ಟ್', 'अगस्त'], ['september', 'sept', 'ಸೆಪ್ಟೆಂಬರ್', 'सितंबर'], ['october', 'oct', 'ಅಕ್ಟೋಬರ್', 'अक्टूबर'],
    ['november', 'nov', 'ನವೆಂಬರ್', 'नवंबर'], ['december', 'dec', 'ಡಿಸೆಂಬರ್', 'दिसंबर']
  ];

  const YES = ['यस', 'ಯೆಸ್', 'ಯಸ್', 'ओके', 'ಆಯ್ತು', 'ಆಯಿತು', 'ಹೂ', 'aytu', 'sure', 'go ahead', 'done', 'yes please', 'बिल्कुल', 'हम्म', 'जी हां', 'haudu', 'howdu', 'houdu', 'ಹೌದು', 'ಹೂಂ', 'ಸರಿ', 'sari', 'haan', 'han', 'haa', 'हाँ', 'हां', 'हा', 'जी', 'yes', 'yeah', 'yep',
    'correct', 'right', 'ok', 'okay', 'ಓಕೆ', 'ओके', 'theek', 'ठीक', 'sahi', 'सही', 'save', 'ಸೇವ್', 'सेव', 'confirm', 'ಮಾಡಿ', 'करो', 'कर दो'];
  const NO = ['ಅಲ್ಲ', 'ಅಲ್ಲಾ', 'alla', 'नो', 'ನೋ', 'ಬೇಡಾ', 'ಬೇಡ್ವಾ', 'रुको', 'not correct', 'illa', 'ಇಲ್ಲ', 'ಇಲ್ಲಾ', 'beda', 'ಬೇಡ', 'nahi', 'nahin', 'नहीं', 'नही', 'ना', 'no', 'nope', 'wrong', 'galat', 'गलत', 'ತಪ್ಪು', 'tappu', 'cancel'];
  const NOT_MEASURED = ['not measured', 'not done', 'not checked', "don't know", 'dont know', 'not known', 'skip', 'maadilla', 'gottilla',
    'ಮಾಡಿಲ್ಲ', 'ನೋಡಿಲ್ಲ', 'ಗೊತ್ತಿಲ್ಲ', 'ಸ್ಕಿಪ್', 'pata nahi', 'पता नहीं', 'नहीं किया', 'नहीं नापा', 'नहीं देखा', 'स्किप', 'illa', 'ಇಲ್ಲ', 'nahi', 'नहीं'];

  // ---------------------------------------------------------------- field extractors
  function extractBP(s) {
    const re = new RegExp('(\\d{2,3})\\s*(?:' + alt(KW.bpSep) + ')\\s*(\\d{2,3})');
    const m = s.match(re);
    if (m) return { bpSys: +m[1], bpDia: +m[2] };
    for (const seg of afterKeyword(s, KW.bp, 22)) {
      const nums = seg.match(/\d{2,3}/g);
      if (nums && nums.length >= 2) return { bpSys: +nums[0], bpDia: +nums[1] };
      if (nums && nums.length === 1) return { bpSys: +nums[0], bpDia: null };
    }
    return null;
  }

  function extractHb(s) {
    for (const seg of afterKeyword(s, KW.hb, 20)) {
      const m = seg.match(/(\d{1,2}(?:\.\d)?)/);
      if (m) return +m[1];
    }
    return null;
  }

  function extractWeight(s) {
    for (const seg of afterKeyword(s, KW.weight, 20)) {
      const m = seg.match(/(\d{1,3}(?:\.\d{1,2})?)/);
      if (m) return +m[1];
    }
    const m = s.match(new RegExp('(\\d{1,3}(?:\\.\\d{1,2})?)\\s*(?:' + alt(KW.kg) + ')'));
    return m ? +m[1] : null;
  }

  function extractPregMonth(s) {
    const re = new RegExp('(?<![\\d.])(\\d{1,2})\\s*(?:(?:' + alt(KW.ordinal) + ')\\s*)?(?:' + alt(KW.month) + ')');
    const m = s.match(re);
    return m ? +m[1] : null;
  }

  function ymd(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function addDays(today, n) { const d = new Date(today); d.setDate(d.getDate() + n); return ymd(d); }
  /** "20th" = the next 20th after today. */
  function nextDayOfMonth(day, today, monthIdx) {
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    let d;
    if (monthIdx != null) {
      d = new Date(t.getFullYear(), monthIdx, day);
      if (d <= t) d = new Date(t.getFullYear() + 1, monthIdx, day);
    } else {
      d = new Date(t.getFullYear(), t.getMonth(), day);
      if (day <= t.getDate()) d = new Date(t.getFullYear(), t.getMonth() + 1, day);
    }
    if (d.getDate() !== day) return null; // e.g. 31 Feb
    return ymd(d);
  }

  /** Next visit date. If implicit=true the whole text is the answer to "when is the next visit?". */
  function extractNextVisit(s, today, implicit) {
    today = today || new Date();
    let segs = afterKeyword(s, KW.next, 45);
    const dateRe = new RegExp('(\\d{1,2})\\s*(?:(?:' + alt(KW.ordinal) + ')\\s*)?(?:(?:' + alt(KW.dateWord) + ')|(' + alt([].concat(...MONTHS)) + '))');
    if (!segs.length) {
      const m = s.match(dateRe);
      if (m) segs = [s.slice(m.index)];
      else if (implicit) segs = [s];
    }
    for (const seg of segs) {
      const m = seg.match(dateRe);
      if (m) {
        const day = +m[1];
        let monthIdx = null;
        if (m[2]) monthIdx = MONTHS.findIndex(list => list.includes(m[2]));
        if (day >= 1 && day <= 31) { const d = nextDayOfMonth(day, today, monthIdx >= 0 ? monthIdx : null); if (d) return d; }
      }
      const dm = seg.match(new RegExp('(\\d{1,3})\\s*(?:' + alt(KW.days) + ')'));
      if (dm) return addDays(today, +dm[1]);
      const wm = seg.match(new RegExp('(\\d{1,2})\\s*(?:' + alt(KW.weekWord) + ')'));
      if (wm) return addDays(today, 7 * +wm[1]);
      if (hasAny(' ' + seg, KW.weekWord)) return addDays(today, 7);
      if (hasAny(seg, KW.dayAfter)) return addDays(today, 2);
      if (hasAny(seg, KW.tomorrow)) return addDays(today, 1);
      const plain = seg.match(new RegExp('(?:^|\\s)(\\d{1,2})(?!\\s*(?:' + alt(KW.month) + '|' + alt(KW.kg) + '))(?:\\s|$)'));
      if (plain && +plain[1] >= 1 && +plain[1] <= 31) return nextDayOfMonth(+plain[1], today, null);
    }
    if (hasAny(s, KW.week)) return addDays(today, 7);
    return null;
  }

  /** True if the 1–2 words after a match negate it ("ಊತ ಇಲ್ಲ", "सूजन नहीं", "no swelling"). */
  function negatedAt(s, idx, len) {
    const after = s.slice(idx + len).trim().split(' ').slice(0, 2);
    const before = s.slice(0, idx).trim().split(' ').slice(-1);
    return after.some(w => KW.negation.includes(w)) || before.some(w => ['no', 'not', 'koi', 'बिना', 'without'].includes(w));
  }
  function intenseNear(s, idx) {
    const before = s.slice(Math.max(0, idx - 20), idx).split(' ');
    const after = s.slice(idx, idx + 30).split(' ').slice(0, 4);
    return before.concat(after).some(w => INTENSE.includes(w));
  }

  function extractSymptoms(s) {
    const found = new Set(), negated = new Set();
    for (const [key, pats] of Object.entries(SYMPTOMS)) {
      for (const p of pats) {
        for (const i of findAll(s, p)) {
          const builtInNeg = KW.negation.some(n => p.split(' ').includes(n)) || /ಇಲ್ಲ|नहीं/.test(p);
          if (!builtInNeg && negatedAt(s, i, p.length)) { negated.add(key); continue; }
          let k = key;
          if (key === 'headache' && intenseNear(s, i)) k = 'severeHeadache';
          if (key === 'fever') {
            const t = s.slice(i, i + 25).match(/(\d{2,3}(?:\.\d)?)/);
            if (intenseNear(s, i) || (t && +t[1] >= 102 && +t[1] <= 107)) k = 'highFever';
          }
          if (key === 'abdominalPain' && intenseNear(s, i)) k = 'severeAbdominalPain';
          found.add(k);
        }
      }
    }
    if (found.has('severeHeadache')) found.delete('headache');
    if (found.has('highFever')) found.delete('fever');
    if (found.has('severeAbdominalPain')) found.delete('abdominalPain');
    for (const k of found) negated.delete(k);
    return { symptoms: [...found], negatedSymptoms: [...negated] };
  }

  function extractList(s, dict) {
    const given = [], notGiven = [];
    for (const [key, pats] of Object.entries(dict)) {
      for (const p of pats) {
        const idx = findAll(s, p);
        if (!idx.length) continue;
        // "iron tablet kottilla / nahi diya" → not given
        const seg = s.slice(idx[0] + p.length).trim().split(' ').slice(0, 4);
        const neg = seg.some(w => KW.negation.includes(w) || /ಇಲ್ಲ$/.test(w));
        (neg ? notGiven : given).push(key);
        break;
      }
    }
    return { given: [...new Set(given)], notGiven: [...new Set(notGiven)] };
  }

  function extractTd(s) {
    for (const p of TD) {
      const idx = findAll(s, p);
      if (!idx.length) continue;
      const i = idx[0];
      const win = s.slice(Math.max(0, i - 25), i + p.length + 25);
      const tail = s.slice(i + p.length).trim().split(' ').slice(0, 4);
      if (tail.some(w => KW.negation.includes(w) || /ಇಲ್ಲ$/.test(w))) return 'not given';
      for (const [dose, words] of Object.entries(TD_DOSE)) if (hasAny(win, words)) return dose;
      const num = win.match(/(?:^|\s)([12])(?:\s|$)/);
      if (num) return 'Td-' + num[1];
      return 'Td (dose not stated)';
    }
    return null;
  }

  /**
   * Main entry: everything we can understand from one utterance.
   * Returns only the fields that were actually heard.
   */
  function extract(text, today) {
    const s = normalize(text);
    const out = {};
    const bp = extractBP(s);
    if (bp) { out.bpSys = bp.bpSys; if (bp.bpDia != null) out.bpDia = bp.bpDia; }
    const hb = extractHb(s); if (hb != null) out.hb = hb;
    const w = extractWeight(s); if (w != null) out.weight = w;
    const pm = extractPregMonth(s); if (pm != null) out.pregnancyMonth = pm;
    const nv = extractNextVisit(s, today, false); if (nv) out.nextVisit = nv;
    const sy = extractSymptoms(s);
    if (sy.symptoms.length) out.symptoms = sy.symptoms;
    if (sy.negatedSymptoms.length) out.negatedSymptoms = sy.negatedSymptoms;
    const med = extractList(s, MEDICINES);
    if (med.given.length) out.medicines = med.given;
    if (med.notGiven.length) out.medicinesNotGiven = med.notGiven;
    const vac = extractList(s, VACCINES);
    if (vac.given.length) out.vaccines = vac.given;
    const td = extractTd(s); if (td) out.td = td;
    if (hasAny(s, KW.pregnancy) || out.pregnancyMonth) out.visitType = 'pregnancy';
    else if (hasAny(s, KW.newborn)) out.visitType = 'newborn';
    else if (out.vaccines) out.visitType = 'child';
    return out;
  }

  /** Parse the answer to a specific follow-up question. */
  function parseFieldAnswer(field, text, today) {
    const s = normalize(text);
    const nums = (s.match(/\d{1,3}(?:\.\d{1,2})?/g) || []).map(Number);
    switch (field) {
      case 'bp': {
        const bp = extractBP(s);
        if (bp && bp.bpDia != null) return bp;
        if (nums.length >= 2) return { bpSys: nums[0], bpDia: nums[1] };
        return null;
      }
      case 'weight': { const w = extractWeight(s); return w != null ? { weight: w } : nums.length ? { weight: nums[0] } : null; }
      case 'hb': { const h = extractHb(s); return h != null ? { hb: h } : nums.length ? { hb: nums[0] } : null; }
      case 'pregnancyMonth': { const m = extractPregMonth(s); return m != null ? { pregnancyMonth: m } : nums.length ? { pregnancyMonth: nums[0] } : null; }
      case 'nextVisit': { const d = extractNextVisit(s, today, true); return d ? { nextVisit: d } : null; }
      case 'vaccines': { const v = extractList(s, VACCINES).given; return v.length ? { vaccines: v } : null; }
      default: return null;
    }
  }

  // ---------------------------------------------------------------- validation
  const RANGES = {
    bpSys: [70, 220], bpDia: [40, 140], hb: [3, 18], pregnancyMonth: [1, 9],
    weight: { pregnancy: [30, 120], newborn: [0.5, 6], child: [2, 30] }
  };
  /** Values that cannot be real → must be asked again, never guessed. */
  function invalidFields(f, type) {
    const bad = [];
    const out = (v, r) => v != null && (v < r[0] || v > r[1]);
    if (out(f.bpSys, RANGES.bpSys) || out(f.bpDia, RANGES.bpDia) || (f.bpSys != null && f.bpDia != null && f.bpDia >= f.bpSys)) bad.push('bp');
    if (out(f.hb, RANGES.hb)) bad.push('hb');
    if (out(f.weight, RANGES.weight[type] || RANGES.weight.pregnancy)) bad.push('weight');
    if (out(f.pregnancyMonth, RANGES.pregnancyMonth)) bad.push('pregnancyMonth');
    return bad;
  }

  const REQUIRED = {
    pregnancy: ['bp', 'weight', 'hb', 'nextVisit'],
    newborn: ['weight', 'nextVisit'],
    child: ['vaccines', 'nextVisit']
  };
  function hasField(f, key) {
    if (key === 'bp') return f.bpSys != null && f.bpDia != null;
    if (key === 'vaccines') return Array.isArray(f.vaccines) && f.vaccines.length > 0;
    return f[key] != null;
  }
  function missingFields(f, type) {
    return (REQUIRED[type] || REQUIRED.pregnancy).filter(k => !hasField(f, k) && !(f.notRecorded || []).includes(k));
  }

  // ---------------------------------------------------------------- yes / no
  function tokensHave(s, list) { return list.some(w => findAll(s, w).length > 0); }
  function isNo(text) { const s = normalize(text); return tokensHave(s, NO); }
  function isYes(text) { const s = normalize(text); return !isNo(text) && tokensHave(s, YES); }
  const CHANGE = ['modify', 'change', 'edit', 'update', 'correction', 'badlo', 'badal', 'badalna', 'sudhar',
    'बदल', 'मॉडिफाई', 'मोडिफाई', 'चेंज', 'एडिट', 'सुधार', 'सही करो',
    'ಬದಲಾಯಿಸ', 'ಬದಲಿಸ', 'ಬದಲಾವಣೆ', 'ಸರಿಪಡಿಸ', 'ಮಾಡಿಫೈ', 'ಚೇಂಜ್', 'ಎಡಿಟ್'];
  /** "modify", "बदलना है", "ಬದಲಾಯಿಸಿ" – she wants to change something before saving. */
  function isChange(text) { return tokensHave(normalize(text), CHANGE); }
  /** Which register field a correction names, even without a value ("वजन" → weight). */
  function mentionedField(text) {
    const s = normalize(text);
    if (hasAny(s, KW.bp)) return 'bp';
    if (hasAny(s, KW.hb)) return 'hb';
    if (hasAny(s, KW.weight) || hasAny(s, KW.kg)) return 'weight';
    if (hasAny(s, KW.next) || hasAny(s, KW.dateWord) || hasAny(s, ['visit', 'विज़िट', 'विजिट', 'ಭೇಟಿ', 'checkup', 'चेकअप', 'ಚೆಕಪ್'])) return 'nextVisit';
    if (hasAny(s, KW.month)) return 'pregnancyMonth';
    if (hasAny(s, ['vaccine', 'टीका', 'ಲಸಿಕೆ'])) return 'vaccines';
    return null;
  }
  function isNotMeasured(text) {
    const s = normalize(text);
    return tokensHave(s, NOT_MEASURED) && !/\d/.test(s);
  }

  // ---------------------------------------------------------------- name matching
  function lev(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  const similarity = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length);
  const variants = (b, keys) => keys.flatMap(k => [].concat(b[k] || [])).filter(Boolean).map(v => String(v).toLowerCase());

  function containsName(s, v) {
    if (!isLatin(v)) return s.includes(v);
    return findAll(s, v).length > 0 || new RegExp('(?:^|\\s)' + escapeRe(v)).test(s);
  }

  /**
   * Fuzzy-match spoken text against the ASHA's beneficiary list.
   * Village or husband's name in the sentence boosts a candidate.
   */
  function matchBeneficiaries(text, list) {
    const s = normalize(text);
    const toks = s.split(' ').filter(t => t.length >= 3);
    const res = [];
    for (const b of list) {
      let best = 0;
      for (const v of variants(b, ['name', 'name_kn', 'name_hi', 'aliases'])) {
        if (containsName(s, v)) { best = 1; break; }
        if (v.length < 4) continue;
        for (const t of toks) best = Math.max(best, similarity(t, v));
      }
      if (best < 0.75) continue;
      let score = best;
      if (variants(b, ['village', 'village_kn', 'village_hi']).some(v => containsName(s, v))) score += 0.3;
      if (variants(b, ['husband', 'husband_kn', 'husband_hi']).some(v => containsName(s, v))) score += 0.2;
      res.push({ beneficiary: b, score: Math.round(score * 100) / 100 });
    }
    return res.sort((a, b) => b.score - a.score);
  }

  /** Decide between candidates: 'none' | 'ambiguous' | 'match'. */
  function resolvePerson(cands) {
    if (!cands.length) return { status: 'none' };
    if (cands.length > 1 && cands[0].score - cands[1].score < 0.15) return { status: 'ambiguous', options: cands.slice(0, 2).map(c => c.beneficiary) };
    return { status: 'match', beneficiary: cands[0].beneficiary };
  }

  /**
   * The woman's name as spoken in the first sentence, for people not in the list:
   * "ಪ್ರಿಯಾ ಮನೆಗೆ ಹೋಗಿದ್ದೆ", "फातिमा के घर गई", "Meera ke ghar gayi", "Visited Meera", "Meera's house".
   */
  function guessName(text) {
    const raw = String(text || '').replace(/[,.!?।"“”]/g, ' ').replace(/\s+/g, ' ').trim();
    const pats = [
      /(\S+?)(?:\s+ಅವರ)?\s*(?:ಮನೆಗೆ|ಮನೆ\s+ಗೆ|ಮನೆಯಲ್ಲಿ|ಮನೆ\s)/,
      /(\S+)\s+(?:के|की)\s+(?:घर|यहाँ|यहां)/,
      /([A-Za-z]+)\s+(?:avara\s+)?(?:mane\s*ge|manege|maneyalli)/i,
      /([A-Za-z]+)\s+(?:ke|ki)\s+(?:ghar|yahan|yaha)/i,
      /(?:visited|visit to|went to|saw|met)\s+(?:mrs\.?\s+|smt\.?\s+)?([A-Za-z]+)/i,
      /([A-Za-z]+)'s\s+(?:house|home|place)/i
    ];
    const stop = ['the', 'her', 'a', 'an', 'house', 'home', 'today', 'ಇಂದು', 'आज', 'मैं', 'ನಾನು'];
    for (const re of pats) {
      const m = raw.match(re);
      if (!m) continue;
      let n = m[1];
      if (stop.includes(n.toLowerCase())) continue;
      n = n.replace(/ಅವರ$/, '').replace(/([ಿೀ])ಯ$/, '$1').replace(/ಾಳ$/, 'ಾ');
      if (n.length < 2 || /\d/.test(n)) continue;
      return /^[a-z]/i.test(n) ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : n;
    }
    return null;
  }

  /**
   * A corrected name inside an answer: "ಅಲ್ಲ, ಪರಿಮಳ", "नहीं, उसका नाम परिमला है", "No, it's Parimala" → the name.
   * Yes/no words, fillers and numbers are dropped; the last word left is the name.
   */
  const NAME_FILLERS = ['ಅಲ್ಲ', 'ಅಲ್ಲಾ', 'ಇಲ್ಲ', 'ಹೌದು', 'ಅವರ', 'ಅವಳ', 'ಅವಳು', 'ಹೆಸರು', 'ಅದು', 'ಇದು', 'ಸರಿ', 'ಮನೆಗೆ', 'ಹೋಗಿದ್ದೆ',
    'नहीं', 'नही', 'ना', 'हाँ', 'हां', 'उसका', 'उनका', 'नाम', 'है', 'हैं', 'यह', 'वो', 'जी', 'के', 'घर', 'गई',
    'no', 'not', 'its', "it's", 'it', 'is', 'her', 'name', 'the', 'yes', 'wrong', 'correct', 'alla', 'illa', 'nahi', 'naam', 'hai', 'haan', 'ka', 'uska'];
  function nameFromAnswer(text) {
    const words = String(text || '').toLowerCase().replace(/[,.!?।"“”]/g, ' ').split(/\s+/).filter(Boolean)
      .filter(w => !NAME_FILLERS.includes(w) && !/\d/.test(w) && w.length >= 2 && !isYes(w) && !isNo(w) && basicValue(w) === null);
    if (!words.length || words.length > 4) return null;
    const n = words[words.length - 1].replace(/ಅವರ$/, '').replace(/([ಿೀ])ಯ$/, '$1').replace(/ಾಳ$/, 'ಾ');
    return /^[a-z]/.test(n) ? n.charAt(0).toUpperCase() + n.slice(1) : n;
  }

  /** Answer to "Lakshmi of Hosahalli or Laxmi of Kodihalli?" */
  function pickBetween(text, options) {
    const s = normalize(text);
    for (const b of options) if (variants(b, ['village', 'village_kn', 'village_hi']).some(v => containsName(s, v))) return b;
    const joined = s.replace(/\s+/g, '');
    const toks = s.split(' ').filter(t => t.length >= 3).concat(joined.length <= 16 ? [joined] : []);
    const score = b => Math.max(0, ...variants(b, ['village', 'village_kn', 'village_hi']).flatMap(v => toks.map(t => similarity(t, v.replace(/\s+/g, '')))));
    const scored = options.map(b => ({ b, sc: score(b) })).sort((x, y) => y.sc - x.sc);
    if (scored[0].sc >= 0.7 && (scored.length < 2 || scored[0].sc - scored[1].sc >= 0.15)) return scored[0].b;
    if (hasAny(s, ['first', 'modala', 'ಮೊದಲ', 'pehla', 'पहला', 'पहली', '1'])) return options[0];
    if (hasAny(s, ['second', 'eradane', 'ಎರಡನೇ', 'doosra', 'दूसरा', 'दूसरी', '2'])) return options[1];
    const c = matchBeneficiaries(text, options);
    return c.length === 1 ? c[0].beneficiary : null;
  }

  return {
    normalize, wordsToDigits, extract, parseFieldAnswer, extractNextVisit, invalidFields, missingFields, hasField,
    isYes, isNo, isNotMeasured, isChange, mentionedField, nameFromAnswer, matchBeneficiaries, resolvePerson, pickBetween, guessName, similarity, ymd, RANGES, REQUIRED
  };
});
