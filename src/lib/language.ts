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
  {
    code: "ta-IN",
    name: "Tamil",
    native: "தமிழ்",
    greeting: "உங்கள் சொல், காக்கப்படும்.",
  },
  {
    code: "te-IN",
    name: "Telugu",
    native: "తెలుగు",
    greeting: "మీ మాట, నిలబెట్టబడుతుంది.",
  },
];
// Tamil/Telugu fall back to English where a line isn't translated yet.
export const t = (
  lang: Lang,
  en: string,
  hi: string,
  kn: string,
  ta?: string,
  te?: string,
) =>
  lang === "hi-IN"
    ? hi
    : lang === "kn-IN"
      ? kn
      : lang === "ta-IN"
        ? (ta ?? en)
        : lang === "te-IN"
          ? (te ?? en)
          : en;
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
  "ta-IN": {
    tasks: "வேலை",
    days: "வேலை நாட்கள்",
    start_time: "வேலை தொடங்கும் நேரம்",
    end_time: "வேலை முடியும் நேரம்",
    monthly_pay: "மாத சம்பளம்",
    weekly_off: "வார விடுமுறை",
    paid_leaves_per_month: "மாதத்திற்கு சம்பளத்துடன் விடுப்பு",
    leave_deduction_per_day: "கூடுதல் விடுப்புக்கு பிடித்தம்",
    extra_work_rate: "ஒரு நாள் கூடுதல் வேலைக்கு பணம்",
    pay_date: "சம்பள நாள்",
    start_date: "வேலை தொடங்கும் தேதி",
  },
  "te-IN": {
    tasks: "పని",
    days: "పని దినాలు",
    start_time: "పని మొదలయ్యే సమయం",
    end_time: "పని ముగిసే సమయం",
    monthly_pay: "నెల జీతం",
    weekly_off: "వారపు సెలవు",
    paid_leaves_per_month: "నెలకు జీతంతో కూడిన సెలవులు",
    leave_deduction_per_day: "అదనపు సెలవుకు కోత",
    extra_work_rate: "ఒక రోజు అదనపు పనికి డబ్బు",
    pay_date: "జీతం రోజు",
    start_date: "పని మొదలయ్యే తేదీ",
  },
};
const translations: Record<string, [string, string, string, string]> = {
  Cooking: ["खाना बनाना", "ಅಡುಗೆ", "சமையல்", "వంట"],
  Cleaning: ["सफाई", "ಸ್ವಚ್ಛತೆ", "சுத்தம்", "శుభ్రం"],
  Dishes: ["बर्तन", "ಪಾತ್ರೆ ತೊಳೆಯುವುದು", "பாத்திரம் கழுவுதல்", "గిన్నెలు కడగడం"],
  Sunday: ["रविवार", "ಭಾನುವಾರ", "ஞாயிறு", "ఆదివారం"],
  Monday: ["सोमवार", "ಸೋಮವಾರ", "திங்கள்", "సోమవారం"],
  Tuesday: ["मंगलवार", "ಮಂಗಳವಾರ", "செவ்வாய்", "మంగళవారం"],
  Wednesday: ["बुधवार", "ಬುಧವಾರ", "புதன்", "బుధవారం"],
  Thursday: ["गुरुवार", "ಗುರುವಾರ", "வியாழன்", "గురువారం"],
  Friday: ["शुक्रवार", "ಶುಕ್ರವಾರ", "வெள்ளி", "శుక్రవారం"],
  Saturday: ["शनिवार", "ಶನಿವಾರ", "சனி", "శనివారం"],
  "Monday–Saturday": [
    "सोमवार से शनिवार",
    "ಸೋಮವಾರದಿಂದ ಶನಿವಾರ",
    "திங்கள் முதல் சனி வரை",
    "సోమవారం నుండి శనివారం",
  ],
};
export function readTerm(key: TermKey, terms: Terms, lang: Lang) {
  let value = terms[key];
  const translate = (s: string) =>
    translations[s]?.[
      { "hi-IN": 0, "kn-IN": 1, "ta-IN": 2, "te-IN": 3 }[lang as "hi-IN"] ?? 0
    ] ?? s;
  if (lang !== "en-IN") {
    if (Array.isArray(value)) value = value.map(translate);
    else if (typeof value === "string") value = translate(value);
  }
  let formatted = displayTerm(key, value);
  if (value === null)
    formatted = t(
      lang,
      "Not agreed",
      "तय नहीं हुआ",
      "ಒಪ್ಪಿಗೆ ಆಗಿಲ್ಲ",
      "ஒப்புக்கொள்ளப்படவில்லை",
      "అంగీకరించలేదు",
    );
  return `${termNames[lang][key]}: ${formatted}. ${t(lang, "Is that right?", "सही है?", "ಸರಿ ನಾ?", "சரியா?", "సరేనా?")}`;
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
    subtitle:
      "What you both agreed, what’s waiting, and what you’ve been paid.",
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
  "ta-IN": {
    home: "என் ஒப்பந்தங்கள்",
    records: "வருமானப் பதிவு",
    help: "உதவி & தனியுரிமை",
    newPromise: "புதிய ஒப்பந்தம்",
    hello: "உங்கள் ஒப்பந்தங்கள்",
    subtitle: "நீங்கள் இருவரும் ஒப்புக்கொண்டது, நிலுவையில் உள்ளது, பெற்ற பணம்.",
    yourPromises: "உங்கள் ஒப்பந்தங்கள்",
    talk: "பேசுங்கள்",
    recordsTab: "பதிவுகள்",
    shared: "பகிர்ந்த ஒப்பந்தங்கள்",
    waiting: "பதிலுக்குக் காத்திருக்கிறது",
    income: "பதிவான வருமானம்",
    monthlyPay: "மாத சம்பளம்",
    logDay: "நாளைப் பதிவு செய்",
    paydayTitle: "ஒவ்வொரு ரூபாய்க்கும் கணக்கு.",
    leaveDeduction: "விடுப்பு பிடித்தம்",
    extraWork: "உறுதியான கூடுதல் வேலை",
    advances: "உறுதியான முன்பணம்",
    moneyArrived: "பணம் வந்ததா?",
  },
  "te-IN": {
    home: "నా ఒప్పందాలు",
    records: "ఆదాయ రికార్డు",
    help: "సహాయం & గోప్యత",
    newPromise: "కొత్త ఒప్పందం",
    hello: "మీ ఒప్పందాలు",
    subtitle: "మీ ఇద్దరూ అంగీకరించింది, పెండింగ్‌లో ఉన్నది, అందిన డబ్బు.",
    yourPromises: "మీ ఒప్పందాలు",
    talk: "మాట్లాడండి",
    recordsTab: "రికార్డులు",
    shared: "ఉమ్మడి ఒప్పందాలు",
    waiting: "సమాధానం కోసం వేచి ఉంది",
    income: "నమోదైన ఆదాయం",
    monthlyPay: "నెల జీతం",
    logDay: "రోజు నమోదు చేయండి",
    paydayTitle: "ప్రతి రూపాయికి లెక్క.",
    leaveDeduction: "సెలవు కోత",
    extraWork: "నిర్ధారించిన అదనపు పని",
    advances: "నిర్ధారించిన అడ్వాన్సులు",
    moneyArrived: "డబ్బు అందిందా?",
  },
};

// Guess the language a person actually spoke or typed, so replies follow them.
// Returns undefined when the text is too short or mixed to be sure.
const romanHindi =
  /\b(?:main|mai|mujhe|mera|meri|mere|hai|hain|nahi|nahin|kal|aaj|parso|aaungi|aaunga|chhutti|chutti|kitna|kitne|kitni|paise|paisa|mila|mili|milega|tankhwah|pagaar|kya|kyun|haan|ji|bhi|wala|wali|dijiye|karo|kaam|aadha|udhaar|baaki|samjhauta|vaada)\b/g;
const romanKannada =
  /\b(?:naanu|nanage|nanna|naale|ninne|ivattu|illa|beku|beda|barolla|baralla|raje|sambala|eshtu|kelasa|haudu|howdu|barlilla|bhanuvara|maadi|hogi|banni|ide|alla|mungada)\b/g;
const englishWords =
  /\b(?:i|am|is|the|my|me|will|not|coming|tomorrow|today|yesterday|what|how|much|pay|leave|day|off|please|explain|received|salary|make|new|promise|show)\b/g;
const romanTamil =
  /\b(?:naalai|naalaikku|netru|indru|vara maatten|varamaatten|leevu|viduppu|sambalam|evvalavu|venum|vendum|illai|aamaa|panam|munpanam)\b/g;
const romanTelugu =
  /\b(?:repu|ninna|eeroju|ellundi|raanu|raledu|selavu|jeetham|jeetam|entha|kaavali|kavali|ledu|avunu|dabbu|panilo)\b/g;
export function detectLanguage(text: string): Lang | undefined {
  const s = text.toLowerCase();
  const tamil = (s.match(/[\u0B80-\u0BFF]/g) ?? []).length,
    telugu = (s.match(/[\u0C00-\u0C7F]/g) ?? []).length;
  if (tamil >= 2) return "ta-IN";
  if (telugu >= 2) return "te-IN";
  const kannada = (s.match(/[ಀ-೿]/g) ?? []).length,
    devanagari = (s.match(/[ऀ-ॿ]/g) ?? []).length;
  if (kannada >= 2 && kannada >= devanagari) return "kn-IN";
  if (devanagari >= 2) return "hi-IN";
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length < 2) return undefined;
  const hi = (s.match(romanHindi) ?? []).length,
    kn = (s.match(romanKannada) ?? []).length,
    en = (s.match(englishWords) ?? []).length;
  const ta = (s.match(romanTamil) ?? []).length,
    te = (s.match(romanTelugu) ?? []).length;
  if (ta >= 1 && ta > hi && ta > kn && ta >= te) return "ta-IN";
  if (te >= 1 && te > hi && te > kn) return "te-IN";
  if (kn >= 1 && kn > hi) return "kn-IN";
  if (hi >= 2 || (hi >= 1 && en === 0)) return "hi-IN";
  if (en >= 2 && hi === 0 && kn === 0 && ta === 0 && te === 0) return "en-IN";
  return undefined;
}
