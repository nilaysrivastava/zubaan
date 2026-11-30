import { normaliseNumbers } from "./extract";
import { type Entry } from "./types";
export function classifyReply(text: string): "yes" | "no" | "unknown" {
  const s = text.toLowerCase().trim();
  if (/\b(no|nahi|nahin|illa|galat|beda|disagree)\b|नहीं|नही|ಇಲ್ಲ|ಬೇಡ/.test(s))
    return "no";
  if (/\b(yes|haan|han|sari|okay|ok|agree|theek|haudu|howdu)\b|हाँ|हां|ಸರಿ|ಹೌದು/.test(s))
    return "yes";
  return "unknown";
}
export function parseLogSpeech(
  text: string,
  today: string,
): { type: Entry["type"]; date: string; amount: number } {
  const s = normaliseNumbers(text);
  const type: Entry["type"] = /advance|अग्रिम|ಮುಂಗಡ/.test(s)
    ? "advance"
    : /half|aadha|आधा|ಅರ್ಧ/.test(s)
      ? "half_day"
      : /extra|guest|ಹೆಚ್ಚು|ಅತಿಥಿ/.test(s)
        ? "extra_work"
        : "leave";
  let date = today;
  const explicit = s.match(/\b(\d{4}-\d{2}-\d{2})\b/)?.[1];
  if (
    explicit &&
    !Number.isNaN(Date.parse(explicit)) &&
    new Date(explicit).toISOString().slice(0, 10) === explicit
  )
    date = explicit;
  else {
    let offset = 0;
    if (/tomorrow|naale|ನಾಳೆ|कल (?:नहीं|छुट्टी)|kal (?:nahi|chhutti)/.test(s))
      offset = 1;
    else if (/yesterday|ninne|ನಿನ್ನೆ|बीते कल/.test(s)) offset = -1;
    const d = new Date(today + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + offset);
    date = d.toISOString().slice(0, 10);
  }
  const amount =
    type === "advance"
      ? Number(
          s.match(/(?:₹|rs\.?|rupees|rupaye|advance)\s*(\d+(?:\.\d+)?)/)?.[1] ??
            s.match(/(\d+(?:\.\d+)?)\s*(?:rupees|rupaye|रुपये)/)?.[1] ??
            0,
        )
      : 0;
  return { type, date, amount };
}
