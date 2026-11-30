/*
 * ASHA Vaani – danger-sign rules.
 * Deliberately fixed, readable rules (not an AI model) so every alert can be explained and audited.
 * The app never diagnoses or prescribes: a rule only says "refer to the PHC today and inform the ANM".
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.AV = root.AV || {}; root.AV.rules = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PREGNANCY_SIGNS = ['bleeding', 'convulsions', 'severeHeadache', 'blurredVision', 'highFever', 'reducedMovement', 'fastBreathing', 'severeAbdominalPain'];
  const NEWBORN_SIGNS = ['notFeeding', 'fastBreathing', 'coldBody', 'highFever', 'yellowSkin', 'convulsions'];
  const CHILD_SIGNS = ['convulsions', 'fastBreathing', 'highFever', 'notFeeding'];

  /** Returns a list of danger codes for a visit record. Empty list = no danger sign. */
  function check(f, type) {
    const out = [];
    const sym = new Set(f.symptoms || []);
    if (type === 'pregnancy') {
      if ((f.bpSys != null && f.bpSys >= 140) || (f.bpDia != null && f.bpDia >= 90)) out.push(sym.has('swelling') ? 'bpSwelling' : 'highBP');
      if (f.hb != null && f.hb < 7) out.push('severeAnaemia');
      PREGNANCY_SIGNS.forEach(s => sym.has(s) && out.push(s));
    } else if (type === 'newborn') {
      if (f.weight != null && f.weight < 2) out.push('lowBirthWeight');
      NEWBORN_SIGNS.forEach(s => sym.has(s) && out.push(s));
    } else {
      CHILD_SIGNS.forEach(s => sym.has(s) && out.push(s));
    }
    return out;
  }

  return { check, PREGNANCY_SIGNS, NEWBORN_SIGNS, CHILD_SIGNS };
});
