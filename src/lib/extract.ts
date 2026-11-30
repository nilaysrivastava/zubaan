import { emptyTerms, type Terms, type TermKey } from "./types";
// Deliberately conservative fallback: extracts only explicit, supported phrases.
// All values remain unconfirmed until each participant hears and approves them.
export function normaliseNumbers(input: string) {
  let s = input
    .toLowerCase()
    .replace(/[०-९]/g, (c) => String("०१२३४५६७८९".indexOf(c)))
    .replace(/[೦-೯]/g, (c) => String("೦೧೨೩೪೫೬೭೮೯".indexOf(c)))
    .replace(/[௦-௯]/g, (c) => String("௦௧௨௩௪௫௬௭௮௯".indexOf(c)))
    .replace(/[౦-౯]/g, (c) => String("౦౧౨౩౪౫౬౭౮౯".indexOf(c)));
  const phrases: Record<string, string> = {
    "six thousand": "6000",
    "chhe hazaar": "6000",
    "छह हजार": "6000",
    "aaru saavira": "6000",
    "ಆರು ಸಾವಿರ": "6000",
    "six thousand five hundred": "6500",
    "two hundred": "200",
    "one hundred fifty": "150",
    डेढ़: "1.5",
    dedh: "1.5",
    dhai: "2.5",
    ढाई: "2.5",
    three: "3",
    four: "4",
    two: "2",
    five: "5",
    six: "6",
    seven: "7",
    ten: "10",
    do: "2",
    teen: "3",
    chaar: "4",
    naalku: "4",
    mooru: "3",
    eradu: "2",
    ಎರಡು: "2",
    ಮೂರು: "3",
    ನಾಲ್ಕು: "4",
    // Romanized Hindi/Hinglish and Kannada number words, as speech-to-text often returns them.
    ek: "1",
    paanch: "5",
    panch: "5",
    chhe: "6",
    chhah: "6",
    saat: "7",
    aath: "8",
    nau: "9",
    das: "10",
    bees: "20",
    pachaas: "50",
    pachas: "50",
    ondu: "1",
    aidu: "5",
    aaru: "6",
    hattu: "10",
    एक: "1",
    दो: "2",
    तीन: "3",
    चार: "4",
    पांच: "5",
    पाँच: "5",
    छह: "6",
    सात: "7",
    आठ: "8",
    नौ: "9",
    दस: "10",
    ஒன்று: "1",
    இரண்டு: "2",
    மூன்று: "3",
    நான்கு: "4",
    ஐந்து: "5",
    ஆறு: "6",
    ஏழு: "7",
    எட்டு: "8",
    ஒன்பது: "9",
    பத்து: "10",
    ఒకటి: "1",
    రెండు: "2",
    మూడు: "3",
    నాలుగు: "4",
    ఐదు: "5",
    ఆరు: "6",
    ఏడు: "7",
    ఎనిమిది: "8",
    తొమ్మిది: "9",
    పది: "10",
    rendu: "2",
    moonu: "3",
    anju: "5",
    aidhu: "5",
  };
  for (const [a, b] of Object.entries(phrases).sort(
    (a, b) => b[0].length - a[0].length,
  ))
    s = s.replace(new RegExp(`(?<![\\p{L}])${a}(?![\\p{L}])`, "gu"), b);
  // "5 hazaar 8 sau" → 5800, "2 sau" → 200 (Hindi/Kannada multipliers).
  s = s
    .replace(
      /(\d+(?:\.\d+)?)\s*(?:hazaar|hazar|hajar|हज़ार|हजार|saavira|savira|ಸಾವಿರ|thousand|ஆயிரம்|aayiram|వేయి|వెయ్యి|veyyi|velu|వేలు)(?:\s*(?:and\s*)?(\d+)\s*(?:sau|सौ|nooru|ನೂರು|hundred|நூறு|vandha|వంద))?(?![\p{L}])/gu,
      (_, n, m) => String(Number(n) * 1000 + (m ? Number(m) * 100 : 0)),
    )
    .replace(
      /(\d+)\s*(?:sau|सौ|nooru|ನೂರು|hundred|நூறு|vandha|వంద)(?![\p{L}])/gu,
      (_, n) => String(Number(n) * 100),
    );
  return s
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/(\d+(?:\.\d+)?)\s*k\b/g, (_, n) => String(Number(n) * 1000));
}
export function extractConservative(input: string): {
  terms: Terms;
  unclear: string[];
} {
  const s = normaliseNumbers(input);
  const terms = emptyTerms();
  const put = (k: TermKey, re: RegExp) => {
    const m = s.match(re);
    if (m) terms[k] = Number(m[1]);
  };
  put(
    "monthly_pay",
    /(?:salary|pay|sambala|सैलरी|वेतन|ಸಂಬಳ)\s*(?:is|of|hai|ಹಣ)?\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)/,
  );
  if (terms.monthly_pay === null)
    put(
      "monthly_pay",
      /(\d+(?:\.\d+)?)\s*(?:rupees|rupaye|रुपये|ರೂಪಾಯಿ)?\s*(?:per month|a month|monthly|mahina|महीना)/,
    );
  if (terms.monthly_pay === null)
    put(
      "monthly_pay",
      /(\d+(?:\.\d+)?)\s*(?:rupees|rupaye|rupayi|ರೂಪಾಯಿ)?\s*(?:salary|sambala|ಸಂಬಳ)/,
    );
  put(
    "paid_leaves_per_month",
    /(\d+(?:\.\d+)?)\s*(?:paid leaves?|paid chhutti|paid raje|ವೇತನ ಸಹಿತ ರಜೆ)/,
  );
  // in a promise, a bare "naalku raje" (four leaves) means paid leaves a month
  if (terms.paid_leaves_per_month === null)
    put("paid_leaves_per_month", /(\d+(?:\.\d+)?)\s*(?:raje|ರಜೆ)/);
  put(
    "leave_deduction_per_day",
    /(?:deduct(?:ion)?|kat(?:ega)?|कटेगा)\s*(?:of|is)?\s*(?:₹|rs)?\s*(\d+(?:\.\d+)?)/,
  );
  put(
    "extra_work_rate",
    /(?:extra work|extra kelasa)\s*(?:pay|rate|is|at|ke)?\s*(?:₹|rs)?\s*(\d+(?:\.\d+)?)/,
  );
  put(
    "pay_date",
    /(?:payday|salary date|paid on|salary on|pay on)\s*(?:the)?\s*(\d{1,2})/,
  );
  const time = s.match(
    /(?:from|subah|ಬೆಳಗ್ಗೆ)\s*(\d{1,2})(?::(\d{2}))?\s*(?:am|baje)?\s*(?:to|se|ರಿಂದ|–|-)\s*(\d{1,2})(?::(\d{2}))?/,
  );
  if (time && Number(time[1]) < 24 && Number(time[3]) < 24) {
    terms.start_time = `${time[1].padStart(2, "0")}:${time[2] ?? "00"}`;
    terms.end_time = `${time[3].padStart(2, "0")}:${time[4] ?? "00"}`;
  }
  const tasks: string[] = [];
  if (/cook|khana|खाना|ಅಡುಗೆ/.test(s)) tasks.push("Cooking");
  if (/clean|safai|सफाई|ಸ್ವಚ್ಛ/.test(s)) tasks.push("Cleaning");
  if (/bartan|dishes|बर्तन/.test(s)) tasks.push("Dishes");
  if (tasks.length) terms.tasks = tasks;
  const weekdays = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  for (const day of weekdays)
    if (
      new RegExp(
        `${day.toLowerCase()}\\s*(?:off|chhutti|holiday)|(?:off on)\\s*${day.toLowerCase()}`,
      ).test(s)
    )
      terms.weekly_off = day;
  // Kannada weekday names: "bhanuvara raje" is Sunday off
  const kannadaDays = [
    "bhanuvara|bhanuvaara|ಭಾನುವಾರ",
    "somavara|somavaara|ಸೋಮವಾರ",
    "mangalavara|mangalavaara|ಮಂಗಳವಾರ",
    "budhavara|budhavaara|ಬುಧವಾರ",
    "guruvara|guruvaara|ಗುರುವಾರ",
    "shukravara|shukravaara|ಶುಕ್ರವಾರ",
    "shanivara|shanivaara|ಶನಿವಾರ",
  ];
  kannadaDays.forEach((names, i) => {
    if (new RegExp(`(?:${names})\\s*(?:raje|ರಜೆ|off|chhutti)`).test(s))
      terms.weekly_off = weekdays[i];
  });
  if (/mon(?:day)?\s*(?:to|-)\s*sat(?:urday)?/.test(s))
    terms.days = "Monday–Saturday";
  const date = s.match(
    /(?:start(?:ing)?(?: date)?|begins?)\s*(?:on|is)?\s*(\d{4}-\d{2}-\d{2})/,
  );
  if (date) terms.start_date = date[1];
  return {
    terms,
    unclear: [
      ...(/sometimes|kabhi|ಕಡೆ/.test(s)
        ? ["How often is the extra work expected?"]
        : []),
      ...(Object.values(terms).every((v) => v === null)
        ? ["No supported terms were clearly heard. Add individual terms below."]
        : []),
    ],
  };
}
