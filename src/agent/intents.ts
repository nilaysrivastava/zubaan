import { normaliseNumbers } from "../lib/extract";
import { type Entry, type Lang } from "../lib/types";
export type EntryKind = Entry["type"];
export type Intent =
  | {
      kind: "entry";
      type: EntryKind;
      date?: string;
      amount?: number;
      words: string;
    }
  | { kind: "payment"; amount?: number; status?: "full" | "partial" | "none" }
  | {
      kind:
        | "pay"
        | "income"
        | "pending"
        | "status"
        | "review"
        | "new"
        | "revise"
        | "export"
        | "share"
        | "records"
        | "help"
        | "repeat"
        | "refresh"
        | "cancel"
        | "pause"
        | "signout"
        | "unknown"
        | "multiple";
    }
  | { kind: "respond"; status: "confirmed" | "disputed" }
  | { kind: "language"; language: Lang };
export function agentReply(text: string): "yes" | "no" | "unknown" {
  const s = text
    .toLowerCase()
    .trim()
    .replace(/[,،]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[.!?।]+$/g, "")
    .trim();
  if (
    /^(yes(?: please| confirm| that is right| that.s right)?|that.s right|correct|confirm(?: it)?|okay|ok|haan|han|haudu|sari|हाँ|हां|जी हाँ|हाँ सही है|ठीक है|ಹೌದು|ಹೌದು ಸರಿಯಾಗಿದೆ|ಸರಿ)$/.test(
      s,
    )
  )
    return "yes";
  if (
    /^(no(?: thanks)?|cancel(?: it)?|nahi|nahin|illa|beda|नहीं|नही|रद्द|ಇಲ್ಲ|ಬೇಡ)$/.test(
      s,
    )
  )
    return "no";
  return "unknown";
}
export function spokenDate(text: string, today: string): string | undefined {
  const s = normaliseNumbers(text);
  const iso = s.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  if (iso)
    return !Number.isNaN(Date.parse(iso)) &&
      new Date(iso).toISOString().slice(0, 10) === iso
      ? iso
      : undefined;
  let offset: number | undefined;
  if (/day after tomorrow|परसों|ನಾಡಿದ್ದು/.test(s)) offset = 2;
  else if (/कल.*(?:था|थी|लिया)|kal.*(?:tha|thi|liya)/.test(s)) offset = -1;
  else if (
    /tomorrow|naale|ನಾಳೆ|आने वाले कल|कल (?:छुट्टी|नहीं आ|नही आ)|kal (?:chhutti|nahi aa)/.test(
      s,
    )
  )
    offset = 1;
  else if (/yesterday|ninne|ನಿನ್ನೆ|बीते कल/.test(s)) offset = -1;
  else if (/\btoday\b|aaj|आज|ಇಂದು|ivattu/.test(s)) offset = 0;
  else {
    const days = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ];
    const index = days.findIndex((d) => new RegExp(`\\b${d}\\b`).test(s));
    if (index >= 0) {
      const day = new Date(today + "T12:00:00Z").getUTCDay();
      offset = (index - day + 7) % 7;
      if (!offset || /next/.test(s)) offset = offset || 7;
    }
  }
  if (offset === undefined) return undefined; // Bare "kal" and absent dates are deliberately ambiguous.
  const d = new Date(today + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export function spokenAmount(text: string): number | undefined {
  const s = normaliseNumbers(text).replace(/\b\d{4}-\d{2}(?:-\d{2})?\b/g, "");
  const amounts = s.match(/\d+(?:\.\d+)?/g);
  if (amounts?.length !== 1) return undefined;
  const n = Number(amounts[0]);
  return Number.isFinite(n) && n >= 0 && n <= 1000000 ? n : undefined;
}
export function spokenMonth(
  text: string,
  fallback: string,
  today: string,
): string {
  const s = text.toLowerCase();
  const iso = s.match(/\b(\d{4}-(?:0[1-9]|1[0-2]))(?:-\d{2})?\b/)?.[1];
  if (iso) return iso;
  if (/this month|इस महीने|ಈ ತಿಂಗಳು/.test(s)) return today.slice(0, 7);
  if (/next month|अगले महीने|ಮುಂದಿನ ತಿಂಗಳು/.test(s)) {
    const d = new Date(today.slice(0, 7) + "-02T12:00:00Z");
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString().slice(0, 7);
  }
  const months = [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
  ];
  const n = months.findIndex((m) => new RegExp(`\\b${m}\\b`).test(s));
  if (n >= 0)
    return `${s.match(/\b20\d{2}\b/)?.[0] ?? today.slice(0, 4)}-${String(n + 1).padStart(2, "0")}`;
  return fallback;
}
export function parseIntent(text: string, today: string): Intent {
  const raw = text.toLowerCase().trim();
  const s = normaliseNumbers(raw);
  if (
    /^(stop|stop listening|stop talking|pause|be quiet|चुप|सुनना बंद|ನಿಲ್ಲಿಸು)[.!?]*$/.test(
      s,
    )
  )
    return { kind: "pause" };
  if (
    agentReply(text) === "no" ||
    /^(go back|start over|never mind)[.!?]*$/.test(s) ||
    /\b(don't|do not) (?:log|take|record|save|add|share|create)\b/.test(raw)
  )
    return { kind: "cancel" };
  if (/^(?:speak |use |switch to |talk in )?(hindi|हिंदी)(?: में)?$/.test(s))
    return { kind: "language", language: "hi-IN" };
  if (/^(?:speak |use |switch to |talk in )?(kannada|ಕನ್ನಡ)(?:ದಲ್ಲಿ)?$/.test(s))
    return { kind: "language", language: "kn-IN" };
  if (/^(?:speak |use |switch to |talk in )?english$/.test(s))
    return { kind: "language", language: "en-IN" };
  if (/\b(repeat|say that again)\b|फिर से बोल|ಮತ್ತೆ ಹೇಳು/.test(s))
    return { kind: "repeat" };
  if (/^(reconnect|reload|refresh|check again)[.!?]*$/.test(s))
    return { kind: "refresh" };
  if (
    /(?:status|update|what happened|was .*approved|has .*approved|स्थिति|स्टेटस|मंजूर हुई|ಸ್ಥಿತಿ)/i.test(
      s,
    ) &&
    /(?:leave|day off|request|advance|entry|chh?utti|chhuti|छुट्टी|रजा|रजे|रಜೆ)/i.test(s)
  )
    return { kind: "status" };
  if (/\b(help|what can you do)\b|मदद|ಸಹಾಯ/.test(s)) return { kind: "help" };
  if (/\b(sign out|log out)\b|लॉग आउट/.test(s)) return { kind: "signout" };
  if (
    /\b(explore|open records|browse|show (?:my )?records)\b|रिकॉर्ड दिखा/.test(s)
  )
    return { kind: "records" };
  if (
    /\b(new|make|create|start) (?:a |my |our )?(?:promise|agreement|deal)\b|नया (?:वादा|समझौता)|ಹೊಸ ಒಪ್ಪಂದ/.test(
      s,
    )
  )
    return { kind: "new" };
  if (
    /\b(revise|change|update) (?:my |our |the )?(?:promise|agreement|terms)\b|समझौता बदल/.test(
      s,
    )
  )
    return { kind: "revise" };
  if (
    /\b(review|continue|finish|approve) (?:my |our |the )?(?:promise|agreement|terms)\b|वादा (?:पक्का|पूरा)|ಒಪ್ಪಂದ ಮುಂದುವರಿಸು/.test(
      s,
    )
  )
    return { kind: "review" };
  if (/\b(export|download|back up|backup)\b|डाउनलोड/.test(s))
    return { kind: "export" };
  if (/\b(share|receipt link)\b|रसीद साझा/.test(s)) return { kind: "share" };
  if (/\b(dispute|disagree|reject)\b|सहमत नहीं|ಒಪ್ಪುವುದಿಲ್ಲ/.test(s))
    return { kind: "respond", status: "disputed" };
  if (
    /\b(confirm|approve|accept) (?:the |that |this |a )?(?:day|entry|leave|request|advance|extra work)\b|छुट्टी मंजूर|ರಜೆ ಒಪ್ಪಿಗೆ/.test(
      s,
    )
  )
    return { kind: "respond", status: "confirmed" };
  if (
    /\b(pending|waiting|needs my|need my|anything to (?:review|confirm))\b|क्या बाकी|मेरा जवाब|ಬಾಕಿ/.test(
      s,
    )
  )
    return { kind: "pending" };
  if (/\b(income|earned|earnings)\b|कमाई|ಆದಾಯ/.test(s))
    return { kind: "income" };
  if (
    /\b(received|got paid|haven't been paid|not been paid|didn't get paid|no salary)\b|पैसे मिले|वेतन मिला|वेतन नहीं मिला|ಹಣ ಬಂದಿದೆ/.test(
      s,
    )
  ) {
    const none = /haven't|not been|didn't|no salary|नहीं/.test(s);
    const full = /\b(full|all of it|everything)\b|पूरे|पूरा/.test(s);
    const amount = spokenAmount(s);
    return {
      kind: "payment",
      amount,
      status: none
        ? "none"
        : full
          ? "full"
          : amount !== undefined
            ? "partial"
            : undefined,
    };
  }
  if (
    /\b(payday|how much|explain.*pay|salary|pay breakdown|my pay|leaves left)\b|कितना (?:पैसा|वेतन)|वेतन बताओ|ಎಷ್ಟು ಸಂಬಳ/.test(
      s,
    )
  )
    return { kind: "pay" };
  const advance = /\badvance\b|अग्रिम|ಮುಂಗಡ/.test(s),
    extra =
      /\b(extra work|worked extra|extra cooking|worked for guests)\b|अतिरिक्त काम|ಹೆಚ್ಚು ಕೆಲಸ/.test(
        s,
      ),
    leave =
      /\b(leave|day off|not coming|not be coming|not come|absent|time off|holiday|won't (?:come|work|be coming)|can't (?:come|work)|half day)\b|छुट्टी|नहीं आ|नही आ|ರಜೆ|ಬರುವುದಿಲ್ಲ/.test(
        s,
      );
  if (Number(advance) + Number(extra) + Number(leave) > 1)
    return { kind: "multiple" };
  if (advance || extra || leave)
    return {
      kind: "entry",
      type: advance
        ? "advance"
        : extra
          ? "extra_work"
          : /half|आधा|ಅರ್ಧ/.test(s)
            ? "half_day"
            : "leave",
      date: spokenDate(s, today),
      amount: advance ? spokenAmount(s) : 0,
      words: text,
    };
  return { kind: "unknown" };
}
export function matchChoice(
  text: string,
  choices: { id: string; label: string }[],
): string | undefined {
  const s = text.toLowerCase().trim();
  const index = /^(?:the )?(first|1|one|पहला|ಮೊದಲ)/.test(s)
    ? 0
    : /^(?:the )?(second|2|two|दूसरा|ಎರಡನೇ)/.test(s)
      ? 1
      : /^(?:the )?(third|3|three|तीसरा|ಮೂರನೇ)/.test(s)
        ? 2
        : -1;
  if (index >= 0) return choices[index]?.id;
  const matches = choices.filter((c) => {
    const label = c.label.toLowerCase();
    return (
      label === s ||
      label
        .split(/[\s·&]+/)
        .some((word) => word.length > 2 && s.split(/\s+/).includes(word))
    );
  });
  return matches.length === 1 ? matches[0].id : undefined;
}
