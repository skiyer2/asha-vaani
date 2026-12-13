/*
 * ASHA Vaani – everything the app says or shows, in Kannada, Hindi and English.
 */
(function (root) {
  'use strict';
  const L = {
    kn: {
      code: 'kn-IN', name: 'ಕನ್ನಡ',
      greetN: (name, n) => `ನಮಸ್ಕಾರ ${name}, ಇಂದು ${n} ಭೇಟಿಗಳು ಬಾಕಿ ಇವೆ.`,
      dueList: list => list.length ? `ಇಂದಿನ ಭೇಟಿಗಳು: ${list.join(', ')}.` : 'ಇಂದು ಯಾವುದೇ ಭೇಟಿ ಬಾಕಿ ಇಲ್ಲ.',
      describe: 'ಭೇಟಿಯ ಬಗ್ಗೆ ಹೇಳಿ.',
      whoVisited: 'ಯಾರ ಮನೆಗೆ ಹೋಗಿದ್ದಿರಿ? ಹೆಸರು ಹೇಳಿ.',
      confirmPerson: b => [b.name_kn || b.name, (b.husband_kn || b.husband) ? `${b.husband_kn || b.husband} ಅವರ ಪತ್ನಿ` : '', b.village_kn || b.village].filter(Boolean).join(', ') + '. ಸರಿಯೇ?',
      whichOne: (a, b) => `${a.village_kn || a.village} ಯ ${a.name_kn || a.name}, ಅಥವಾ ${b.village_kn || b.village} ಯ ${b.name_kn || b.name}? ಊರಿನ ಹೆಸರು ಹೇಳಿ.`,
      newPerson: n => (n ? `${n} ಅವರ ಹೆಸರು ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ.` : 'ಈ ಹೆಸರು ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ.') + ' ಇವರು ಹೊಸಬರೇ?',
      askNewName: 'ಅವರ ಹೆಸರು ಹೇಳಿ.', askHusband: 'ಗಂಡನ ಹೆಸರು ಹೇಳಿ.', askVillage: 'ಯಾವ ಊರು?',
      registered: n => `${n} ಅವರನ್ನು ಹೊಸದಾಗಿ ಸೇರಿಸಲಾಗಿದೆ.`,
      ask: { bp: 'ಬಿಪಿ ಎಷ್ಟು ಇತ್ತು?', weight: 'ಅವರ ತೂಕ ಎಷ್ಟು?', weightBaby: 'ಮಗುವಿನ ತೂಕ ಎಷ್ಟು?', hb: 'ಹಿಮೋಗ್ಲೋಬಿನ್ ಎಷ್ಟು?',
        nextVisit: 'ಮುಂದಿನ ಭೇಟಿ ಯಾವಾಗ?', vaccines: 'ಯಾವ ಲಸಿಕೆ ಕೊಟ್ಟಿರಿ?', pregnancyMonth: 'ಎಷ್ಟು ತಿಂಗಳು?' },
      notHeard: 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಫೋನ್ ಹತ್ತಿರ ಹಿಡಿದು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.',
      listening: 'ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ, ದಯವಿಟ್ಟು ಹೇಳಿ.',
      paused: 'ಸರಿ, ಸದ್ಯಕ್ಕೆ ನಿಲ್ಲಿಸಿದ್ದೇನೆ. ಡ್ರಾಫ್ಟ್ ಉಳಿಸಲಾಗಿದೆ.',
      notNumber: 'ಸಂಖ್ಯೆ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.',
      outOfRange: (f, v) => `ನನಗೆ ${f} ${v} ಎಂದು ಕೇಳಿಸಿತು. ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ.`,
      shallSave: 'ಸೇವ್ ಮಾಡಲೇ?', whatChange: 'ಏನು ಬದಲಾಯಿಸಬೇಕು? ಉದಾಹರಣೆಗೆ, ತೂಕ ಐವತ್ತೈದು ಕೆಜಿ.', notUnderstood: 'ಅರ್ಥವಾಗಲಿಲ್ಲ. ಸೇವ್ ಅಥವಾ ಬದಲಾವಣೆ ಹೇಳಿ.',
      danger: (reasons, name) => `${reasons} ಅಪಾಯದ ಲಕ್ಷಣ. ${name} ಇಂದೇ ಪ್ರಾಥಮಿಕ ಆರೋಗ್ಯ ಕೇಂದ್ರಕ್ಕೆ ಹೋಗಬೇಕು. ನಾನು ANM ಅವರಿಗೆ ತಿಳಿಸಿದ್ದೇನೆ.`,
      saved: n => `ಸೇವ್ ಆಯಿತು. ಇಂದು ಇನ್ನೂ ${n} ಭೇಟಿಗಳು ಬಾಕಿ.`,
      notRecorded: 'ದಾಖಲಿಸಿಲ್ಲ', and: 'ಮತ್ತು',
      rb: { months: m => `${m} ತಿಂಗಳು`, bp: (s, d) => `ಬಿಪಿ ${s} ಬೈ ${d}`, hb: h => `ಹಿಮೋಗ್ಲೋಬಿನ್ ${h}`, weight: w => `ತೂಕ ${w} ಕೆಜಿ`,
        given: x => `${x} ಕೊಟ್ಟಿದೆ`, next: d => `ಮುಂದಿನ ಭೇಟಿ ${d}`, missing: x => `${x} ದಾಖಲಿಸಿಲ್ಲ` },
      months: ['ಜನವರಿ', 'ಫೆಬ್ರವರಿ', 'ಮಾರ್ಚ್', 'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್'],
      dateFmt: (d, m) => `${m} ${d}`,
      field: { bp: 'ಬಿಪಿ', weight: 'ತೂಕ', hb: 'ಹಿಮೋಗ್ಲೋಬಿನ್', pregnancyMonth: 'ತಿಂಗಳು', nextVisit: 'ಮುಂದಿನ ಭೇಟಿ', vaccines: 'ಲಸಿಕೆ',
        symptoms: 'ಲಕ್ಷಣಗಳು', medicines: 'ಔಷಧಿ', td: 'ಟಿಡಿ ಲಸಿಕೆ', visitType: 'ಭೇಟಿ ವಿಧ' },
      sym: { swelling: 'ಕಾಲು ಊತ', bleeding: 'ರಕ್ತಸ್ರಾವ', headache: 'ತಲೆನೋವು', severeHeadache: 'ತೀವ್ರ ತಲೆನೋವು', blurredVision: 'ಕಣ್ಣು ಮಂಜು',
        convulsions: 'ಫಿಟ್ಸ್', fever: 'ಜ್ವರ', highFever: 'ತೀವ್ರ ಜ್ವರ', reducedMovement: 'ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ', notFeeding: 'ಹಾಲು ಕುಡಿಯುತ್ತಿಲ್ಲ',
        fastBreathing: 'ವೇಗದ ಉಸಿರಾಟ', coldBody: 'ಮೈ ತಣ್ಣಗೆ', yellowSkin: 'ಹಳದಿ ಚರ್ಮ', vomiting: 'ವಾಂತಿ', abdominalPain: 'ಹೊಟ್ಟೆ ನೋವು',
        severeAbdominalPain: 'ತೀವ್ರ ಹೊಟ್ಟೆ ನೋವು' },
      med: { iron: 'ಐರನ್', calcium: 'ಕ್ಯಾಲ್ಸಿಯಂ', folicAcid: 'ಫೋಲಿಕ್ ಆಸಿಡ್', ors: 'ಒಆರ್ಎಸ್', zinc: 'ಜಿಂಕ್', albendazole: 'ಆಲ್ಬೆಂಡಜೋಲ್' },
      dangerReason: { highBP: 'ಹೆಚ್ಚು ಬಿಪಿ', bpSwelling: 'ಹೆಚ್ಚು ಬಿಪಿ ಜೊತೆಗೆ ಕಾಲು ಊತ', severeAnaemia: 'ತೀವ್ರ ರಕ್ತಹೀನತೆ', bleeding: 'ರಕ್ತಸ್ರಾವ',
        convulsions: 'ಫಿಟ್ಸ್', severeHeadache: 'ತೀವ್ರ ತಲೆನೋವು', blurredVision: 'ಕಣ್ಣು ಮಂಜು', highFever: 'ತೀವ್ರ ಜ್ವರ',
        reducedMovement: 'ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ', fastBreathing: 'ವೇಗದ ಉಸಿರಾಟ', severeAbdominalPain: 'ತೀವ್ರ ಹೊಟ್ಟೆ ನೋವು',
        notFeeding: 'ಮಗು ಹಾಲು ಕುಡಿಯುತ್ತಿಲ್ಲ', coldBody: 'ಮಗುವಿನ ಮೈ ತಣ್ಣಗೆ', yellowSkin: 'ಹಳದಿ ಚರ್ಮ', lowBirthWeight: 'ಮಗುವಿನ ತೂಕ 2 ಕೆಜಿಗಿಂತ ಕಡಿಮೆ' },
      type: { pregnancy: 'ಗರ್ಭಿಣಿ', newborn: 'ನವಜಾತ ಶಿಶು', child: 'ಮಗು ಲಸಿಕೆ' },
      ui: { due: 'ಇಂದಿನ ಭೇಟಿಗಳು', tapRecord: 'ಮೈಕ್ ಒತ್ತಿ ಭೇಟಿ ಹೇಳಿ', start: 'ದಿನ ಪ್ರಾರಂಭಿಸಿ', home: 'ಮನೆ', anm: 'ANM', report: 'ವರದಿ',
        listeningNow: 'ಕೇಳುತ್ತಿದ್ದೇನೆ… ಮುಗಿದ ಮೇಲೆ ಮತ್ತೆ ಒತ್ತಿ', tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿ', typeInstead: 'ಟೈಪ್ ಮಾಡಿ', send: 'ಕಳುಹಿಸಿ',
        cancel: 'ರದ್ದು', yes: 'ಹೌದು', no: 'ಇಲ್ಲ', save: 'ಸೇವ್', edit: 'ಬದಲಿಸಿ', skip: 'ದಾಖಲಿಸಿಲ್ಲ', done: 'ಮುಗಿಯಿತು', newVisit: 'ಹೊಸ ಭೇಟಿ',
        willSync: 'ಸಿಂಕ್ ಆಗುತ್ತದೆ', synced: 'ಸಿಂಕ್ ಆಗಿದೆ', offline: 'ಆಫ್‌ಲೈನ್', visited: 'ಭೇಟಿ ಆಯಿತು', pickPerson: 'ವ್ಯಕ್ತಿಯನ್ನು ಆರಿಸಿ', newPersonBtn: 'ಹೊಸ ವ್ಯಕ್ತಿ' }
    },
    hi: {
      code: 'hi-IN', name: 'हिंदी',
      greetN: (name, n) => `नमस्ते ${name}, आज आपकी ${n} विज़िट बाकी हैं।`,
      dueList: list => list.length ? `आज की विज़िट: ${list.join(', ')}।` : 'आज कोई विज़िट बाकी नहीं है।',
      describe: 'विज़िट के बारे में बताइए।',
      whoVisited: 'आप किसके घर गई थीं? नाम बताइए।',
      confirmPerson: b => [b.name_hi || b.name, (b.husband_hi || b.husband) ? `${b.husband_hi || b.husband} की पत्नी` : '', b.village_hi || b.village].filter(Boolean).join(', ') + '। सही है?',
      whichOne: (a, b) => `${a.village_hi || a.village} की ${a.name_hi || a.name}, या ${b.village_hi || b.village} की ${b.name_hi || b.name}? गाँव का नाम बताइए।`,
      newPerson: n => (n ? `${n} का नाम सूची में नहीं है।` : 'यह नाम सूची में नहीं है।') + ' क्या यह नई महिला हैं?',
      askNewName: 'उनका नाम बताइए।', askHusband: 'पति का नाम बताइए।', askVillage: 'कौन सा गाँव?',
      registered: n => `${n} को नया जोड़ दिया गया है।`,
      ask: { bp: 'बीपी कितना था?', weight: 'उनका वज़न कितना था?', weightBaby: 'बच्चे का वज़न कितना था?', hb: 'हीमोग्लोबिन कितना था?',
        nextVisit: 'अगली विज़िट कब है?', vaccines: 'कौन सा टीका लगाया?', pregnancyMonth: 'कितने महीने की गर्भवती हैं?' },
      notHeard: 'माफ़ कीजिए, साफ़ सुनाई नहीं दिया। फ़ोन पास रखकर फिर से बोलिए।',
      listening: 'मैं सुन रही हूँ, कृपया बोलिए।',
      paused: 'ठीक है, अभी रोक दिया है। ड्राफ़्ट सेव है।',
      notNumber: 'संख्या सुनाई नहीं दी। फिर से बोलिए।',
      outOfRange: (f, v) => `मैंने ${f} ${v} सुना। कृपया फिर से बोलिए।`,
      shallSave: 'सेव करूँ?', whatChange: 'क्या बदलना है? जैसे, वज़न पचपन किलो।', notUnderstood: 'समझ नहीं आया। सेव या बदलाव बताइए।',
      danger: (reasons, name) => `${reasons} खतरे का संकेत है। ${name} को आज ही प्राथमिक स्वास्थ्य केंद्र जाना चाहिए। मैंने ANM को सूचित कर दिया है।`,
      saved: n => `सेव हो गया। आज ${n} विज़िट बाकी हैं।`,
      notRecorded: 'दर्ज नहीं', and: 'और',
      rb: { months: m => `${m} महीने`, bp: (s, d) => `बीपी ${s} बाय ${d}`, hb: h => `हीमोग्लोबिन ${h}`, weight: w => `वज़न ${w} किलो`,
        given: x => `${x} दी गई`, next: d => `अगली विज़िट ${d}`, missing: x => `${x} दर्ज नहीं` },
      months: ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
      dateFmt: (d, m) => `${d} ${m}`,
      field: { bp: 'बीपी', weight: 'वज़न', hb: 'हीमोग्लोबिन', pregnancyMonth: 'महीना', nextVisit: 'अगली विज़िट', vaccines: 'टीके',
        symptoms: 'लक्षण', medicines: 'दवा', td: 'टीडी टीका', visitType: 'विज़िट प्रकार' },
      sym: { swelling: 'पैरों में सूजन', bleeding: 'खून बहना', headache: 'सिरदर्द', severeHeadache: 'तेज़ सिरदर्द', blurredVision: 'धुंधला दिखना',
        convulsions: 'झटके', fever: 'बुखार', highFever: 'तेज़ बुखार', reducedMovement: 'बच्चे की हलचल कम', notFeeding: 'दूध नहीं पी रहा',
        fastBreathing: 'तेज़ सांस', coldBody: 'शरीर ठंडा', yellowSkin: 'पीलिया', vomiting: 'उल्टी', abdominalPain: 'पेट दर्द',
        severeAbdominalPain: 'तेज़ पेट दर्द' },
      med: { iron: 'आयरन', calcium: 'कैल्शियम', folicAcid: 'फोलिक एसिड', ors: 'ओआरएस', zinc: 'जिंक', albendazole: 'एल्बेंडाजोल' },
      dangerReason: { highBP: 'हाई बीपी', bpSwelling: 'हाई बीपी के साथ सूजन', severeAnaemia: 'गंभीर खून की कमी', bleeding: 'खून बहना',
        convulsions: 'झटके', severeHeadache: 'तेज़ सिरदर्द', blurredVision: 'धुंधला दिखना', highFever: 'तेज़ बुखार',
        reducedMovement: 'बच्चे की हलचल कम', fastBreathing: 'तेज़ सांस', severeAbdominalPain: 'तेज़ पेट दर्द',
        notFeeding: 'बच्चा दूध नहीं पी रहा', coldBody: 'बच्चे का शरीर ठंडा', yellowSkin: 'पीलिया', lowBirthWeight: 'बच्चे का वज़न 2 किलो से कम' },
      type: { pregnancy: 'गर्भवती', newborn: 'नवजात', child: 'बच्चे का टीकाकरण' },
      ui: { due: 'आज की विज़िट', tapRecord: 'माइक दबाकर विज़िट बताइए', start: 'दिन शुरू करें', home: 'होम', anm: 'ANM', report: 'रिपोर्ट',
        listeningNow: 'सुन रही हूँ… बोलने के बाद फिर दबाएँ', tapToSpeak: 'बोलने के लिए दबाएँ', typeInstead: 'टाइप करें', send: 'भेजें',
        cancel: 'रद्द', yes: 'हाँ', no: 'नहीं', save: 'सेव', edit: 'बदलें', skip: 'दर्ज नहीं', done: 'हो गया', newVisit: 'नई विज़िट',
        willSync: 'सिंक होगा', synced: 'सिंक हो गया', offline: 'ऑफ़लाइन', visited: 'विज़िट हो गई', pickPerson: 'व्यक्ति चुनें', newPersonBtn: 'नई महिला' }
    },
    en: {
      code: 'en-IN', name: 'English',
      greetN: (name, n) => `Namaste ${name}, you have ${n} visits due today.`,
      dueList: list => list.length ? `Today's visits: ${list.join(', ')}.` : 'No visits are due today.',
      describe: 'Tell me about the visit.',
      whoVisited: 'Whose house did you visit? Please say the name.',
      confirmPerson: b => [b.name, b.husband ? `wife of ${b.husband}` : '', b.village].filter(Boolean).join(', ') + '. Correct?',
      whichOne: (a, b) => `${a.name} of ${a.village}, or ${b.name} of ${b.village}? Please say the village.`,
      newPerson: n => (n ? `${n} is not in your list.` : 'This name is not in your list.') + ' Is this a new person?',
      askNewName: 'Please say her name.', askHusband: "Husband's name?", askVillage: 'Which village?',
      registered: n => `${n} has been added as a new person.`,
      ask: { bp: 'What was her BP?', weight: 'What was her weight?', weightBaby: "What was the baby's weight?", hb: 'What was her haemoglobin?',
        nextVisit: 'When is the next visit?', vaccines: 'Which vaccines were given?', pregnancyMonth: 'Which month of pregnancy?' },
      notHeard: "Sorry, I couldn't hear clearly. Please say it again, closer to the phone.",
      listening: "I'm listening, please speak.",
      paused: "OK, I've paused. Your draft is kept.",
      notNumber: "I didn't hear a number. Please say it again.",
      outOfRange: (f, v) => `I heard ${f} ${v}. Please say it again.`,
      shallSave: 'Shall I save?', whatChange: 'What should I change? For example, weight 55 kg.', notUnderstood: "I didn't understand. Say save, or tell me what to change.",
      danger: (reasons, name) => `${reasons} is a danger sign. ${name} should go to the Primary Health Centre today. I have informed the ANM.`,
      saved: n => `Saved. ${n} visits left today.`,
      notRecorded: 'not recorded', and: 'and',
      rb: { months: m => `${m} months`, bp: (s, d) => `BP ${s} by ${d}`, hb: h => `Haemoglobin ${h}`, weight: w => `Weight ${w} kg`,
        given: x => `${x} given`, next: d => `Next visit ${d}`, missing: x => `${x} not recorded` },
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      dateFmt: (d, m) => `${d} ${m}`,
      field: { bp: 'BP', weight: 'Weight', hb: 'Haemoglobin', pregnancyMonth: 'Month', nextVisit: 'Next visit', vaccines: 'Vaccines',
        symptoms: 'Symptoms', medicines: 'Medicines', td: 'Td injection', visitType: 'Visit type' },
      sym: { swelling: 'Swelling in feet', bleeding: 'Bleeding', headache: 'Headache', severeHeadache: 'Severe headache', blurredVision: 'Blurred vision',
        convulsions: 'Fits', fever: 'Fever', highFever: 'High fever', reducedMovement: 'Reduced baby movement', notFeeding: 'Not feeding',
        fastBreathing: 'Fast breathing', coldBody: 'Body cold', yellowSkin: 'Yellow skin', vomiting: 'Vomiting', abdominalPain: 'Stomach pain',
        severeAbdominalPain: 'Severe stomach pain' },
      med: { iron: 'Iron', calcium: 'Calcium', folicAcid: 'Folic acid', ors: 'ORS', zinc: 'Zinc', albendazole: 'Albendazole' },
      dangerReason: { highBP: 'High BP', bpSwelling: 'High BP with swelling', severeAnaemia: 'Severe anaemia', bleeding: 'Bleeding',
        convulsions: 'Fits', severeHeadache: 'Severe headache', blurredVision: 'Blurred vision', highFever: 'High fever',
        reducedMovement: 'Reduced baby movement', fastBreathing: 'Fast breathing', severeAbdominalPain: 'Severe stomach pain',
        notFeeding: 'Baby not feeding', coldBody: 'Baby body cold', yellowSkin: 'Yellow skin', lowBirthWeight: 'Baby weight under 2 kg' },
      type: { pregnancy: 'Pregnancy', newborn: 'Newborn', child: 'Child immunisation' },
      ui: { due: 'Visits due today', tapRecord: 'Tap the mic and describe the visit', start: 'Start my day', home: 'Home', anm: 'ANM', report: 'Report',
        listeningNow: 'Listening… tap again when done', tapToSpeak: 'Tap to speak', typeInstead: 'Type instead', send: 'Send',
        cancel: 'Cancel', yes: 'Yes', no: 'No', save: 'Save', edit: 'Change', skip: 'Not recorded', done: 'Done', newVisit: 'New visit',
        willSync: 'Will sync', synced: 'Synced', offline: 'Offline', visited: 'Visited', pickPerson: 'Choose the person', newPersonBtn: 'New person' }
    }
  };

  // ---------------------------------------------------------------- numbers as spoken words (for read-back)
  const KN_1_19 = ['', 'ಒಂದು', 'ಎರಡು', 'ಮೂರು', 'ನಾಲ್ಕು', 'ಐದು', 'ಆರು', 'ಏಳು', 'ಎಂಟು', 'ಒಂಬತ್ತು', 'ಹತ್ತು', 'ಹನ್ನೊಂದು', 'ಹನ್ನೆರಡು',
    'ಹದಿಮೂರು', 'ಹದಿನಾಲ್ಕು', 'ಹದಿನೈದು', 'ಹದಿನಾರು', 'ಹದಿನೇಳು', 'ಹದಿನೆಂಟು', 'ಹತ್ತೊಂಬತ್ತು'];
  const KN_TENS = ['', '', 'ಇಪ್ಪತ್ತು', 'ಮೂವತ್ತು', 'ನಲವತ್ತು', 'ಐವತ್ತು', 'ಅರವತ್ತು', 'ಎಪ್ಪತ್ತು', 'ಎಂಬತ್ತು', 'ತೊಂಬತ್ತು'];
  const KN_JOIN = { 1: 'ೊಂದು', 2: 'ೆರಡು', 5: 'ೈದು', 6: 'ಾರು', 7: 'ೇಳು', 8: 'ೆಂಟು', 9: 'ೊಂಬತ್ತು' };
  function kn2(n) { // 1–99, joined the way Kannada writes it: ಐವತ್ತೆಂಟು, ಇಪ್ಪತ್ಮೂರು
    if (n < 20) return KN_1_19[n];
    const t = KN_TENS[Math.floor(n / 10)], o = n % 10;
    if (!o) return t;
    if (o === 3 || o === 4) return t.slice(0, -2) + KN_1_19[o];
    return t.slice(0, -1) + KN_JOIN[o];
  }
  function knInt(n) {
    if (n === 0) return 'ಸೊನ್ನೆ';
    if (n < 100) return kn2(n);
    const h = Math.floor(n / 100), r = n % 100;
    const hw = { 1: ['ನೂರು', 'ನೂರ'], 2: ['ಇನ್ನೂರು', 'ಇನ್ನೂರ'], 3: ['ಮುನ್ನೂರು', 'ಮುನ್ನೂರ'] }[h];
    if (!hw || n >= 400) return String(n);
    return r ? hw[1] + ' ' + kn2(r) : hw[0];
  }
  const HI_WORDS = ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह', 'सोलह',
    'सत्रह', 'अठारह', 'उन्नीस', 'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस', 'तीस', 'इकतीस',
    'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस', 'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस',
    'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास', 'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन',
    'अट्ठावन', 'उनसठ', 'साठ', 'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर', 'सत्तर', 'इकहत्तर',
    'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उन्यासी', 'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी',
    'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी', 'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे',
    'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे'];
  function hiInt(n) {
    if (n === 0) return 'शून्य';
    if (n < 100) return HI_WORDS[n];
    const h = Math.floor(n / 100), r = n % 100;
    if (h > 9) return String(n);
    const hw = h === 1 ? 'सौ' : HI_WORDS[h] + ' सौ';
    return r ? (h === 1 ? 'एक सौ' : hw) + ' ' + HI_WORDS[r] : hw;
  }
  /** 150 → "ನೂರ ಐವತ್ತು"; 9.5 → "ಒಂಬತ್ತು ಪಾಯಿಂಟ್ ಐದು" / "साढ़े नौ" */
  function spoken(n, lg) {
    const x = Number(n);
    if (!isFinite(x) || x < 0 || x >= 1000 || lg === 'en') return String(n);
    const int = Math.floor(x), dec = Math.round((x - int) * 10);
    if (lg === 'kn') return dec ? knInt(int) + ' ಪಾಯಿಂಟ್ ' + knInt(dec) : knInt(int);
    if (lg === 'hi') {
      if (dec === 5 && int === 1) return 'डेढ़';
      if (dec === 5 && int === 2) return 'ढाई';
      if (dec === 5 && int >= 3) return 'साढ़े ' + hiInt(int);
      return dec ? hiInt(int) + ' दशमलव ' + hiInt(dec) : hiInt(int);
    }
    return String(n);
  }
  L.kn.num = n => spoken(n, 'kn');
  L.hi.num = n => spoken(n, 'hi');
  L.en.num = n => String(n);
  root.AV = root.AV || {};
  root.AV.L = L;
  if (typeof module === 'object' && module.exports) module.exports = { L, spoken };
})(typeof self !== 'undefined' ? self : this);
