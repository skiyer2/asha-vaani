const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/js/parser.js');
const R = require('../public/js/rules.js');
const { BENEFICIARIES } = require('../public/js/seed.js');

const TODAY = new Date(2026, 10, 29); // 29 Nov 2026

test('number words in three languages', () => {
  assert.equal(P.normalize('BP nooru aivattu by nooru'), 'bp 150 by 100');
  assert.equal(P.normalize('बीपी डेढ़ सौ बाय सौ'), 'बीपी 150 बाय 100');
  assert.equal(P.normalize('one fifty over hundred'), '150 over 100');
  assert.equal(P.normalize('ek sau chalis by nabbe'), '140 by 90');
  assert.equal(P.normalize('ಬಿಪಿ ೧೫೦ ಬೈ ೧೦೦'), 'ಬಿಪಿ 150 ಬೈ 100');
  assert.equal(P.normalize('hb 8 point 5'), 'hb 8.5');
  assert.equal(P.normalize('एचबी साढ़े नौ'), 'एचबी 9.5');
  assert.equal(P.normalize('ಏಳು ತಿಂಗಳು'), '7 ತಿಂಗಳು');
});

test('Kannada high-risk visit (romanised, mixed with English)', () => {
  const f = P.extract('Lakshmi mane ge hogidde, 7 tingalu pregnant, BP 150 by 100, kaalu baavu ide, iron tablet kotte, next checkup 20th', TODAY);
  assert.equal(f.bpSys, 150); assert.equal(f.bpDia, 100);
  assert.equal(f.pregnancyMonth, 7);
  assert.deepEqual(f.symptoms, ['swelling']);
  assert.deepEqual(f.medicines, ['iron']);
  assert.equal(f.nextVisit, '2026-12-20');
  assert.equal(f.visitType, 'pregnancy');
  assert.deepEqual(R.check(f, 'pregnancy'), ['bpSwelling']);
});

test('Kannada high-risk visit (Kannada script as Chrome transcribes it)', () => {
  const f = P.extract('ಲಕ್ಷ್ಮಿ ಮನೆಗೆ ಹೋಗಿದ್ದೆ 7 ತಿಂಗಳು ಪ್ರೆಗ್ನೆಂಟ್ ಬಿಪಿ 150 ಬೈ 100 ಕಾಲು ಬಾವು ಇದೆ ಐರನ್ ಟ್ಯಾಬ್ಲೆಟ್ ಕೊಟ್ಟೆ ಮುಂದಿನ ಚೆಕಪ್ 20ನೇ ತಾರೀಖು', TODAY);
  assert.equal(f.bpSys, 150); assert.equal(f.bpDia, 100);
  assert.equal(f.pregnancyMonth, 7);
  assert.deepEqual(f.symptoms, ['swelling']);
  assert.deepEqual(f.medicines, ['iron']);
  assert.equal(f.nextVisit, '2026-12-20');
});

test('Hindi normal visit (Devanagari)', () => {
  const f = P.extract('सुनीता के घर गई चार महीने की प्रेगनेंट है बीपी 110 बाय 70 वजन 52 किलो एचबी 11 आयरन की गोली दी अगला चेकअप 15 तारीख', TODAY);
  assert.equal(f.bpSys, 110); assert.equal(f.bpDia, 70);
  assert.equal(f.pregnancyMonth, 4);
  assert.equal(f.weight, 52);
  assert.equal(f.hb, 11);
  assert.deepEqual(f.medicines, ['iron']);
  assert.equal(f.nextVisit, '2026-12-15');
  assert.deepEqual(R.check(f, 'pregnancy'), []);
});

test('negation and severity', () => {
  const f = P.extract('ಊತ ಇಲ್ಲ, ತುಂಬಾ ತಲೆನೋವು ಇದೆ, bleeding nahi', TODAY);
  assert.deepEqual(f.symptoms, ['severeHeadache']);
  assert.ok(f.negatedSymptoms.includes('swelling'));
  assert.ok(f.negatedSymptoms.includes('bleeding'));
  const g = P.extract('बच्चा दूध नहीं पी रहा, तेज बुखार', TODAY);
  assert.ok(g.symptoms.includes('notFeeding'));
  assert.ok(g.symptoms.includes('highFever'));
  assert.equal(g.visitType, 'newborn');
});

test('Td doses and vaccines', () => {
  assert.equal(P.extract('second Td injection kottideeni', TODAY).td, 'Td-2');
  assert.equal(P.extract('ಎರಡನೇ ಟಿಡಿ ಇಂಜೆಕ್ಷನ್ ಕೊಟ್ಟೆ', TODAY).td, 'Td-2');
  assert.equal(P.extract('टीडी का पहला टीका', TODAY).td, 'Td-1');
  assert.deepEqual(P.extract('penta and OPV given, rota also', TODAY).vaccines, ['OPV', 'Pentavalent', 'Rotavirus']);
});

test('follow-up answers', () => {
  assert.deepEqual(P.parseFieldAnswer('weight', '58 kilo', TODAY), { weight: 58 });
  assert.deepEqual(P.parseFieldAnswer('weight', 'ಐವತ್ತೆಂಟು', TODAY), null); // fused word not understood → asked again, never guessed
  assert.deepEqual(P.parseFieldAnswer('hb', 'ಒಂಬತ್ತು ಪಾಯಿಂಟ್ ಐದು', TODAY), { hb: 9.5 });
  assert.deepEqual(P.parseFieldAnswer('bp', 'one forty by ninety', TODAY), { bpSys: 140, bpDia: 90 });
  assert.deepEqual(P.parseFieldAnswer('nextVisit', 'ನಾಳೆ', TODAY), { nextVisit: '2026-11-30' });
  assert.deepEqual(P.parseFieldAnswer('nextVisit', '5', TODAY), { nextVisit: '2026-12-05' });
  assert.deepEqual(P.parseFieldAnswer('nextVisit', 'अगले हफ्ते', TODAY), { nextVisit: '2026-12-06' });
  assert.ok(P.isNotMeasured('ಮಾಡಿಲ್ಲ'));
  assert.ok(P.isNotMeasured('not measured'));
});

test('impossible values are flagged', () => {
  assert.deepEqual(P.invalidFields({ bpSys: 510, bpDia: 100 }, 'pregnancy'), ['bp']);
  assert.deepEqual(P.invalidFields({ hb: 45 }, 'pregnancy'), ['hb']);
  assert.deepEqual(P.invalidFields({ weight: 2.6 }, 'newborn'), []);
  assert.deepEqual(P.invalidFields({ weight: 2.6 }, 'pregnancy'), ['weight']);
  assert.deepEqual(P.missingFields({ bpSys: 150, bpDia: 100, nextVisit: 'x' }, 'pregnancy'), ['weight', 'hb']);
});

test('yes / no in three languages', () => {
  ['haudu', 'ಹೌದು', 'हाँ', 'yes save it', 'ಸರಿ', 'ठीक है'].forEach(t => assert.ok(P.isYes(t), t));
  ['illa', 'ಇಲ್ಲ', 'नहीं', 'no', 'ಬೇಡ'].forEach(t => assert.ok(P.isNo(t) && !P.isYes(t), t));
});

test('name matching, accents and disambiguation', () => {
  let r = P.resolvePerson(P.matchBeneficiaries('Lakshmi mane ge hogidde', BENEFICIARIES));
  assert.equal(r.status, 'match'); assert.equal(r.beneficiary.id, 'b01');
  r = P.resolvePerson(P.matchBeneficiaries('ಲಕ್ಷ್ಮಿ ಮನೆಗೆ ಹೋಗಿದ್ದೆ', BENEFICIARIES));
  assert.equal(r.status, 'ambiguous'); // same spelling in Kannada script
  assert.equal(P.pickBetween('ಹೊಸಹಳ್ಳಿ', r.options).id, 'b01');
  assert.equal(P.pickBetween('Kodihalli', r.options).id, 'b02');
  r = P.resolvePerson(P.matchBeneficiaries('ಲಕ್ಷ್ಮಿ ಕೋಡಿಹಳ್ಳಿ', BENEFICIARIES));
  assert.equal(r.beneficiary.id, 'b02');
  r = P.resolvePerson(P.matchBeneficiaries('sunitha ke ghar gayi', BENEFICIARIES));
  assert.equal(r.beneficiary.id, 'b03');
  r = P.resolvePerson(P.matchBeneficiaries('पूजा के घर', BENEFICIARIES));
  assert.equal(r.beneficiary.id, 'b05');
  assert.equal(P.resolvePerson(P.matchBeneficiaries('Fatima house visit', BENEFICIARIES)).status, 'none');
});

test('danger rules', () => {
  assert.deepEqual(R.check({ bpSys: 130, bpDia: 85, hb: 6.5 }, 'pregnancy'), ['severeAnaemia']);
  assert.deepEqual(R.check({ weight: 1.8, symptoms: ['yellowSkin'] }, 'newborn'), ['lowBirthWeight', 'yellowSkin']);
  assert.deepEqual(R.check({ bpSys: 120, bpDia: 80, hb: 11 }, 'pregnancy'), []);
});
