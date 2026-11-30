/*
 * ASHA Vaani – demo data: one ASHA (Savitri) and the 10 households she serves.
 * Due dates are relative to today so the demo always has visits due.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.AV = root.AV || {}; root.AV.seed = api; }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ASHA = { id: 'asha-savitri', name: 'Savitri', name_kn: 'ಸಾವಿತ್ರಿ', name_hi: 'सावित्री', area: 'Hosahalli & Kodihalli', phc: 'PHC Hosahalli, Mysuru' };

  const H = { village: 'Hosahalli', village_kn: 'ಹೊಸಹಳ್ಳಿ', village_hi: 'होसहल्ली' };
  const K = { village: 'Kodihalli', village_kn: 'ಕೋಡಿಹಳ್ಳಿ', village_hi: 'कोडिहल्ली' };

  // dueIn = days from today; month = pregnancy month (pregnant women); ageDays for babies
  const BENEFICIARIES = [
    { id: 'b01', name: 'Lakshmi', name_kn: 'ಲಕ್ಷ್ಮಿ', name_hi: 'लक्ष्मी', aliases: ['lakshmamma'], husband: 'Ramesh', husband_kn: 'ರಮೇಶ್', husband_hi: 'रमेश', ...H, type: 'pregnancy', month: 7, dueIn: 0 },
    { id: 'b02', name: 'Laxmi', name_kn: 'ಲಕ್ಷ್ಮಿ', name_hi: 'लक्ष्मी', aliases: ['laxmiamma'], husband: 'Suresh', husband_kn: 'ಸುರೇಶ್', husband_hi: 'सुरेश', ...K, type: 'pregnancy', month: 5, dueIn: 3 },
    { id: 'b03', name: 'Sunita', name_kn: 'ಸುನೀತಾ', name_hi: 'सुनीता', aliases: ['sunitha', 'ಸುನಿತಾ', 'सुनिता'], husband: 'Rajesh', husband_kn: 'ರಾಜೇಶ್', husband_hi: 'राजेश', ...H, type: 'pregnancy', month: 4, dueIn: 0 },
    { id: 'b04', name: 'Kavya', name_kn: 'ಕಾವ್ಯ', name_hi: 'काव्या', aliases: ['kavyashree', 'ಕಾವ್ಯಾ'], husband: 'Manjunath', husband_kn: 'ಮಂಜುನಾಥ್', husband_hi: 'मंजुनाथ', ...H, type: 'newborn', ageDays: 9, dueIn: 0 },
    { id: 'b05', name: 'Pooja', name_kn: 'ಪೂಜಾ', name_hi: 'पूजा', aliases: ['puja'], husband: 'Anil', husband_kn: 'ಅನಿಲ್', husband_hi: 'अनिल', ...H, type: 'pregnancy', month: 8, dueIn: 0 },
    { id: 'b06', name: 'Radha', name_kn: 'ರಾಧಾ', name_hi: 'राधा', aliases: ['ರಾಧ'], husband: 'Mahesh', husband_kn: 'ಮಹೇಶ್', husband_hi: 'महेश', ...K, type: 'child', ageDays: 300, dueIn: 1 },
    { id: 'b07', name: 'Meena', name_kn: 'ಮೀನಾ', name_hi: 'मीना', aliases: ['mina'], husband: 'Prakash', husband_kn: 'ಪ್ರಕಾಶ್', husband_hi: 'प्रकाश', ...H, type: 'pregnancy', month: 3, dueIn: 5 },
    { id: 'b08', name: 'Shanthi', name_kn: 'ಶಾಂತಿ', name_hi: 'शांति', aliases: ['shanti'], husband: 'Gopal', husband_kn: 'ಗೋಪಾಲ್', husband_hi: 'गोपाल', ...K, type: 'newborn', ageDays: 20, dueIn: 2 },
    { id: 'b09', name: 'Geetha', name_kn: 'ಗೀತಾ', name_hi: 'गीता', aliases: ['geeta', 'gita'], husband: 'Nagaraj', husband_kn: 'ನಾಗರಾಜ್', husband_hi: 'नागराज', ...H, type: 'pregnancy', month: 6, dueIn: 7 },
    { id: 'b10', name: 'Rekha', name_kn: 'ರೇಖಾ', name_hi: 'रेखा', aliases: [], husband: 'Venkatesh', husband_kn: 'ವೆಂಕಟೇಶ್', husband_hi: 'वेंकटेश', ...K, type: 'child', ageDays: 75, dueIn: 4 }
  ];

  return { ASHA, BENEFICIARIES };
});
