import { describe, it, expect, vi, afterEach } from "vitest";
import { parseIntent, spokenAmount, spokenDate } from "../src/agent/intents";
import { detectLanguage } from "../src/lib/language";
import { jsonCompletion } from "../server/ai";
const today = "2026-11-30";

describe("romanized Hinglish and Kannada without cloud AI", () => {
  it.each([
    ["kal main nahi aaungi", "leave", "2026-12-01"],
    ["kal nahi aa paungi", "leave", "2026-12-01"],
    ["mujhe kal chhutti chahiye", "leave", "2026-12-01"],
    ["parso chutti chahiye", "leave", "2026-12-02"],
    ["kal main nahi aayi thi", "leave", "2026-11-29"],
    ["aaj aadha din kaam karungi", "half_day", "2026-11-30"],
    ["naale barolla", "leave", "2026-12-01"],
    ["main kal nahi aaungi", "leave", "2026-12-01"],
  ])("%s → %s on %s", (words, type, date) => {
    expect(parseIntent(words, today)).toMatchObject({
      kind: "entry",
      type,
      date,
    });
  });
  it("understands advances, pay questions and received salary", () => {
    expect(parseIntent("mujhe 2 hazaar advance chahiye", today)).toMatchObject({
      kind: "entry",
      type: "advance",
      amount: 2000,
    });
    expect(parseIntent("paanch sau udhaar liya", today)).toMatchObject({
      kind: "entry",
      type: "advance",
      amount: 500,
    });
    expect(parseIntent("meri salary kitni hai", today)).toEqual({
      kind: "pay",
    });
    expect(parseIntent("is mahine kitna paisa milega", today)).toEqual({
      kind: "pay",
    });
    expect(parseIntent("poore paise mil gaye", today)).toMatchObject({
      kind: "payment",
      status: "full",
    });
    expect(parseIntent("salary nahi mili", today)).toMatchObject({
      kind: "payment",
      status: "none",
    });
    expect(parseIntent("naya vaada banana hai", today)).toEqual({
      kind: "new",
    });
  });
  it("reads Hindi number words with multipliers", () => {
    expect(spokenAmount("paanch hazaar aath sau")).toBe(5800);
    expect(spokenAmount("दो हजार")).toBe(2000);
    expect(spokenAmount("2 sau")).toBe(200);
  });
  it("keeps bare kal ambiguous", () => {
    expect(spokenDate("kal", today)).toBeUndefined();
  });
});

describe("reply language follows the speaker", () => {
  it.each([
    ["मैं कल नहीं आऊँगी", "hi-IN"],
    ["ನಾಳೆ ರಜೆ ಬೇಕು", "kn-IN"],
    ["kal main nahi aaungi", "hi-IN"],
    ["meri salary kitni hai", "hi-IN"],
    ["naale nanage raje beku", "kn-IN"],
    ["I am not coming tomorrow", "en-IN"],
    ["explain my pay please", "en-IN"],
  ])("%s → %s", (words, lang) => {
    expect(detectLanguage(words)).toBe(lang);
  });
  it("does not guess from a single word", () => {
    expect(detectLanguage("yes")).toBeUndefined();
    expect(detectLanguage("5000")).toBeUndefined();
  });
});

describe("AI model fallback", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("retries once on the stable fallback model when the preview model fails", async () => {
    vi.stubEnv("GROQ_API_KEY", "test-only");
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"reply":"ok"}' } }],
        }),
      });
    vi.stubGlobal("fetch", fetch);
    expect(await jsonCompletion("rules", {})).toEqual({ reply: "ok" });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetch.mock.calls[1][1].body).model).toBe(
      "openai/gpt-oss-120b",
    );
  });
});

describe("Hindi pay question in Devanagari", () => {
  it("मार्च की तनख्वाह बताओ → pay", () => {
    expect(parseIntent("मार्च की तनख्वाह बताओ", today)).toEqual({ kind: "pay" });
  });
});

describe("parso means two days either way", () => {
  it.each([
    ["parso mujhe chhutti chahiye, beti ki school meeting hai", "2026-12-02"],
    ["परसों छुट्टी चाहिए", "2026-12-02"],
    ["parso main nahi aaungi", "2026-12-02"],
    ["parso chhutti li thi", "2026-11-28"],
    ["परसों मैं नहीं आई थी", "2026-11-28"],
  ])("%s → %s", (words, date) => {
    expect(spokenDate(words, today)).toBe(date);
  });
  it("asks when no verb settles it", () => {
    expect(spokenDate("parso chhutti", today)).toBeUndefined();
  });
});

describe("Tamil and Telugu", () => {
  it.each([
    ["நாளை விடுப்பு வேண்டும்", "ta-IN"],
    ["naalai leevu venum", "ta-IN"],
    ["రేపు సెలవు కావాలి", "te-IN"],
    ["repu selavu kavali", "te-IN"],
  ])("%s → %s", (words, lang) => {
    expect(detectLanguage(words)).toBe(lang);
  });
});
