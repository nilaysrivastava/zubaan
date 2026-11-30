import { type Lang, type TermKey, type Terms, displayTerm } from "./types";
export const languages: {
  code: Lang;
  name: string;
  native: string;
  greeting: string;
}[] = [
  {
    code: "en-IN",
    name: "English",
    native: "English",
    greeting: "Your word, kept.",
  },
  {
    code: "hi-IN",
    name: "Hindi",
    native: "हिन्दी",
    greeting: "आपकी ज़ुबान, आपका वादा।",
  },
  {
    code: "kn-IN",
    name: "Kannada",
    native: "ಕನ್ನಡ",
    greeting: "ನಿಮ್ಮ ಮಾತು, ನಮ್ಮ ಭರವಸೆ.",
  },
];
export const t = (lang: Lang, en: string, hi: string, kn: string) =>
  lang === "hi-IN" ? hi : lang === "kn-IN" ? kn : en;
export const termNames: Record<Lang, Record<TermKey, string>> = {
  "en-IN": {
    tasks: "Work",
    days: "Working days",
    start_time: "Start time",
    end_time: "Finish time",
    monthly_pay: "Monthly salary",
    weekly_off: "Weekly day off",
    paid_leaves_per_month: "Paid leaves each month",
    leave_deduction_per_day: "Deduction for one extra leave",
    extra_work_rate: "Pay for one extra day of work",
    pay_date: "Payday",
    start_date: "Starting date",
  },
  "hi-IN": {
    tasks: "काम",
    days: "काम के दिन",
    start_time: "काम शुरू होने का समय",
    end_time: "काम खत्म होने का समय",
    monthly_pay: "महीने की तनख्वाह",
    weekly_off: "साप्ताहिक छुट्टी",
    paid_leaves_per_month: "हर महीने की वेतन सहित छुट्टियाँ",
    leave_deduction_per_day: "एक अतिरिक्त छुट्टी की कटौती",
    extra_work_rate: "एक दिन के अतिरिक्त काम की रकम",
    pay_date: "तनख्वाह की तारीख",
    start_date: "काम शुरू होने की तारीख",
  },
  "kn-IN": {
    tasks: "ಕೆಲಸ",
    days: "ಕೆಲಸದ ದಿನಗಳು",
    start_time: "ಕೆಲಸ ಪ್ರಾರಂಭವಾಗುವ ಸಮಯ",
    end_time: "ಕೆಲಸ ಮುಗಿಯುವ ಸಮಯ",
    monthly_pay: "ತಿಂಗಳ ಸಂಬಳ",
    weekly_off: "ವಾರದ ರಜೆ",
    paid_leaves_per_month: "ತಿಂಗಳಲ್ಲಿ ಸಂಬಳ ಸಹಿತ ರಜೆಗಳು",
    leave_deduction_per_day: "ಹೆಚ್ಚುವರಿ ರಜೆಗೆ ಕಡಿತ",
    extra_work_rate: "ಹೆಚ್ಚುವರಿ ಕೆಲಸದ ದಿನಕ್ಕೆ ಹಣ",
    pay_date: "ಸಂಬಳದ ದಿನ",
    start_date: "ಕೆಲಸ ಪ್ರಾರಂಭದ ದಿನಾಂಕ",
  },
};
const translations: Record<string, [string, string]> = {
  Cooking: ["खाना बनाना", "ಅಡುಗೆ"],
  Cleaning: ["सफाई", "ಸ್ವಚ್ಛತೆ"],
  Dishes: ["बर्तन", "ಪಾತ್ರೆ ತೊಳೆಯುವುದು"],
  Sunday: ["रविवार", "ಭಾನುವಾರ"],
  Monday: ["सोमवार", "ಸೋಮವಾರ"],
  Tuesday: ["मंगलवार", "ಮಂಗಳವಾರ"],
  Wednesday: ["बुधवार", "ಬುಧವಾರ"],
  Thursday: ["गुरुवार", "ಗುರುವಾರ"],
  Friday: ["शुक्रवार", "ಶುಕ್ರವಾರ"],
  Saturday: ["शनिवार", "ಶನಿವಾರ"],
  "Monday–Saturday": ["सोमवार से शनिवार", "ಸೋಮವಾರದಿಂದ ಶನಿವಾರ"],
};
export function readTerm(key: TermKey, terms: Terms, lang: Lang) {
  let value = terms[key];
  const translate = (s: string) =>
    translations[s]?.[lang === "hi-IN" ? 0 : 1] ?? s;
  if (lang !== "en-IN") {
    if (Array.isArray(value)) value = value.map(translate);
    else if (typeof value === "string") value = translate(value);
  }
  let formatted = displayTerm(key, value);
  if (value === null)
    formatted = t(lang, "Not agreed", "तय नहीं हुआ", "ಒಪ್ಪಿಗೆ ಆಗಿಲ್ಲ");
  return `${termNames[lang][key]}: ${formatted}. ${t(lang, "Is that right?", "सही है?", "ಸರಿ ನಾ?")}`;
}
export function summary(terms: Terms, lang: Lang) {
  return Object.keys(terms)
    .filter((k) => terms[k as TermKey] !== null)
    .map((k) => readTerm(k as TermKey, terms, lang))
    .join(" ");
}
export const ui: Record<
  Lang,
  {
    home: string;
    records: string;
    help: string;
    newPromise: string;
    hello: string;
    subtitle: string;
    yourPromises: string;
    talk: string;
    recordsTab: string;
    shared: string;
    waiting: string;
    income: string;
    monthlyPay: string;
    logDay: string;
    paydayTitle: string;
    leaveDeduction: string;
    extraWork: string;
    advances: string;
    moneyArrived: string;
  }
> = {
  "en-IN": {
    home: "My promises",
    records: "Income records",
    help: "Help & privacy",
    newPromise: "Make a new promise",
    hello: "Your agreements",
    subtitle: "What you both agreed, what’s waiting, and what you’ve been paid.",
    yourPromises: "Your promises",
    talk: "Talk",
    recordsTab: "Records",
    shared: "Shared promises",
    waiting: "Waiting for a response",
    income: "Recorded income",
    monthlyPay: "Monthly pay",
    logDay: "Log a day",
    paydayTitle: "Every rupee, explained.",
    leaveDeduction: "Leave deduction",
    extraWork: "Confirmed extra work",
    advances: "Confirmed advances",
    moneyArrived: "Did the money arrive?",
  },
  "hi-IN": {
    home: "मेरे वादे",
    records: "आय का हिसाब",
    help: "मदद और गोपनीयता",
    newPromise: "नया वादा करें",
    hello: "आपके समझौते",
    subtitle: "आप दोनों ने क्या तय किया, क्या बाकी है, और कितना पैसा मिला।",
    yourPromises: "आपके वादे",
    talk: "बात करें",
    recordsTab: "रिकॉर्ड",
    shared: "साझा वादे",
    waiting: "जवाब का इंतज़ार",
    income: "दर्ज आय",
    monthlyPay: "महीने की तनख्वाह",
    logDay: "दिन दर्ज करें",
    paydayTitle: "हर रुपये का हिसाब।",
    leaveDeduction: "छुट्टी की कटौती",
    extraWork: "पक्का अतिरिक्त काम",
    advances: "पक्के एडवांस",
    moneyArrived: "क्या पैसा मिला?",
  },
  "kn-IN": {
    home: "ನನ್ನ ಮಾತುಗಳು",
    records: "ಆದಾಯದ ದಾಖಲೆ",
    help: "ಸಹಾಯ ಮತ್ತು ಗೌಪ್ಯತೆ",
    newPromise: "ಹೊಸ ಮಾತು ಕೊಡಿ",
    hello: "ನಿಮ್ಮ ಒಪ್ಪಂದಗಳು",
    subtitle: "ನೀವಿಬ್ಬರೂ ಒಪ್ಪಿದ್ದು, ಬಾಕಿ ಇರುವುದು ಮತ್ತು ಬಂದ ಹಣ.",
    yourPromises: "ನಿಮ್ಮ ಒಪ್ಪಂದಗಳು",
    talk: "ಮಾತನಾಡಿ",
    recordsTab: "ದಾಖಲೆಗಳು",
    shared: "ಹಂಚಿದ ಒಪ್ಪಂದಗಳು",
    waiting: "ಉತ್ತರಕ್ಕೆ ಕಾಯುತ್ತಿದೆ",
    income: "ದಾಖಲಾದ ಆದಾಯ",
    monthlyPay: "ತಿಂಗಳ ಸಂಬಳ",
    logDay: "ದಿನ ದಾಖಲಿಸಿ",
    paydayTitle: "ಪ್ರತಿ ರೂಪಾಯಿಯ ಲೆಕ್ಕ.",
    leaveDeduction: "ರಜೆ ಕಡಿತ",
    extraWork: "ಖಚಿತ ಹೆಚ್ಚುವರಿ ಕೆಲಸ",
    advances: "ಖಚಿತ ಮುಂಗಡ",
    moneyArrived: "ಹಣ ಬಂತೇ?",
  },
};

// Guess the language a person actually spoke or typed, so replies follow them.
// Returns undefined when the text is too short or mixed to be sure.
const romanHindi =
  /\b(?:main|mai|mujhe|mera|meri|mere|hai|hain|nahi|nahin|kal|aaj|parso|aaungi|aaunga|chhutti|chutti|kitna|kitne|kitni|paise|paisa|mila|mili|milega|tankhwah|pagaar|kya|kyun|haan|ji|bhi|wala|wali|dijiye|karo|kaam|aadha|udhaar|baaki|samjhauta|vaada)\b/g;
const romanKannada =
  /\b(?:naanu|nanage|nanna|naale|ninne|ivattu|illa|beku|beda|barolla|baralla|raje|sambala|eshtu|kelasa|haudu|maadi|hogi|banni|ide|alla|mungada)\b/g;
const englishWords =
  /\b(?:i|am|is|the|my|me|will|not|coming|tomorrow|today|yesterday|what|how|much|pay|leave|day|off|please|explain|received|salary|make|new|promise|show)\b/g;
export function detectLanguage(text: string): Lang | undefined {
  const s = text.toLowerCase();
  const kannada = (s.match(/[ಀ-೿]/g) ?? []).length,
    devanagari = (s.match(/[ऀ-ॿ]/g) ?? []).length;
  if (kannada >= 2 && kannada >= devanagari) return "kn-IN";
  if (devanagari >= 2) return "hi-IN";
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length < 2) return undefined;
  const hi = (s.match(romanHindi) ?? []).length,
    kn = (s.match(romanKannada) ?? []).length,
    en = (s.match(englishWords) ?? []).length;
  if (kn >= 1 && kn > hi) return "kn-IN";
  if (hi >= 2 || (hi >= 1 && en === 0)) return "hi-IN";
  if (en >= 2 && hi === 0 && kn === 0) return "en-IN";
  return undefined;
}
