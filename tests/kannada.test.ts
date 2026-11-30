import { describe, it, expect } from "vitest";
import {
  parseIntent,
  spokenAmount,
  spokenDate,
  agentReply,
} from "../src/agent/intents";
import { classifyReply } from "../src/lib/understand";
import { extractConservative } from "../src/lib/extract";
import { detectLanguage } from "../src/lib/language";
const today = "2026-11-30";

describe("romanized and native-script Kannada without cloud AI", () => {
  it.each([
    ["naale barolla", "2026-12-01"],
    ["naale baralla", "2026-12-01"],
    ["naale raje beku", "2026-12-01"],
    ["nanage naale raje beku", "2026-12-01"],
    ["ನಾಳೆ ರಜೆ ಬೇಕು", "2026-12-01"],
    ["ನಾಳೆ ಬರುವುದಿಲ್ಲ", "2026-12-01"],
  ])("%s is a day off on %s", (words, date) => {
    expect(parseIntent(words, today)).toMatchObject({
      kind: "entry",
      type: "leave",
      date,
    });
  });

  it("understands pay questions and payment reports", () => {
    expect(parseIntent("sambala eshtu", today)).toEqual({ kind: "pay" });
    expect(parseIntent("ಎಷ್ಟು ಸಂಬಳ", today)).toEqual({ kind: "pay" });
    expect(parseIntent("sambala bandide", today)).toMatchObject({
      kind: "payment",
    });
    expect(parseIntent("ಹಣ ಬಂದಿದೆ", today)).toMatchObject({ kind: "payment" });
    expect(parseIntent("sambala barlilla", today)).toMatchObject({
      kind: "payment",
      status: "none",
    });
  });

  it.each(["haudu", "howdu", "sari", "ಹೌದು", "ಸರಿ"])("%s means yes", (word) => {
    expect(agentReply(word)).toBe("yes");
    expect(classifyReply(word)).toBe("yes");
  });

  it.each(["illa", "beda", "ಇಲ್ಲ", "ಬೇಡ"])("%s means no", (word) => {
    expect(agentReply(word)).toBe("no");
    expect(classifyReply(word)).toBe("no");
  });

  it("reads Kannada number words", () => {
    expect(spokenAmount("aaru saavira")).toBe(6000);
    expect(spokenAmount("aaru saavira rupayi")).toBe(6000);
    expect(spokenAmount("ಆರು ಸಾವಿರ")).toBe(6000);
    expect(spokenAmount("ಆರು ಸಾವಿರ ರೂಪಾಯಿ")).toBe(6000);
    expect(spokenAmount("eradu saavira")).toBe(2000);
    expect(spokenAmount("aidu nooru")).toBe(500);
  });

  it("reads tomorrow and yesterday", () => {
    expect(spokenDate("naale", today)).toBe("2026-12-01");
    expect(spokenDate("ನಾಳೆ", today)).toBe("2026-12-01");
    expect(spokenDate("ninne", today)).toBe("2026-11-29");
  });

  it("extracts salary and paid leave from a Kannada promise", () => {
    const { terms } = extractConservative(
      "sambala aaru saavira rupayi, mooru paid raje",
    );
    expect(terms.monthly_pay).toBe(6000);
    expect(terms.paid_leaves_per_month).toBe(3);
    // nothing else is guessed
    expect(terms.weekly_off).toBeNull();
    expect(terms.pay_date).toBeNull();
  });

  it("detects Kannada in romanized and native script", () => {
    expect(detectLanguage("naale barolla")).toBe("kn-IN");
    expect(detectLanguage("ನಾಳೆ ರಜೆ ಬೇಕು")).toBe("kn-IN");
  });
  it("ninne barlilla is a day off yesterday", () => {
    expect(parseIntent("ninne barlilla", today)).toMatchObject({
      kind: "entry",
      type: "leave",
      date: "2026-11-29",
    });
    expect(parseIntent("ನಿನ್ನೆ ಬರಲಿಲ್ಲ", today)).toMatchObject({
      kind: "entry",
      type: "leave",
      date: "2026-11-29",
    });
  });

  it("reads Kannada weekday names for the weekly off", () => {
    expect(extractConservative("bhanuvara raje").terms.weekly_off).toBe(
      "Sunday",
    );
    expect(extractConservative("ಭಾನುವಾರ ರಜೆ").terms.weekly_off).toBe("Sunday");
    expect(extractConservative("shanivara raje").terms.weekly_off).toBe(
      "Saturday",
    );
  });

  it("reads bare raje counts and amount-first salary in a promise", () => {
    const { terms } = extractConservative(
      "6000 sambala, naalku raje, bhanuvara raje",
    );
    expect(terms.monthly_pay).toBe(6000);
    expect(terms.paid_leaves_per_month).toBe(4);
    expect(terms.weekly_off).toBe("Sunday");
    expect(terms.pay_date).toBeNull();
  });

  it("still treats sambala barlilla as unpaid, not a day off", () => {
    expect(parseIntent("sambala barlilla", today)).toMatchObject({
      kind: "payment",
      status: "none",
    });
  });
});
