import { it, expect } from "vitest";
import { maskReply, recentContext } from "../src/agent/conversation";
import { validPhrasedReply, conversationContextSchema } from "../server/ai";
import { parseIntent } from "../src/agent/intents";
it("routes leave-status follow-ups to the record, not agreement review", () => {
  for (const text of [
    "show the status of my leave",
    "What is the status of the leave?",
    "meri chhutti ka status batao",
    "मेरी छुट्टी का स्टेटस बताओ",
  ]) {
    expect(parseIntent(text, "2026-11-30").kind).toBe("status");
  }
});
it("retains an actual question and recent turns for context", () => {
  const recent = recentContext([
    { who: "You", text: "I need a day off tomorrow" },
    { who: "Zubaan", text: "Saved as pending" },
    { who: "You", text: "What is its status?" },
  ]);
  expect(
    conversationContextSchema.parse({
      kind: "idle",
      prompt: "Saved as pending",
      recent,
      task: "leave awaiting partner",
    }).recent,
  ).toHaveLength(3);
});
it("masks private names and numbers and restores their exact original values", () => {
  const source = "Kamla received ₹5,800 on 2026-12-01.";
  const masked = maskReply(source, ["Kamla"]);
  expect(masked.text).not.toContain("Kamla");
  expect(masked.text).not.toContain("5,800");
  expect(masked.restore(masked.text)).toBe(source);
  expect(validPhrasedReply(masked.text, masked.text)).toBe(true);
});
it("rejects dropped, duplicated or invented numeric facts in phrased answers", () => {
  const source = "Pay is [[F0]], pending.";
  for (const reply of [
    "Pay is confirmed.",
    "Pay [[F0]] [[F0]].",
    "Pay [[F0]], plus 500.",
    "Pay [[F0]] at https://bad.example",
  ])
    expect(validPhrasedReply(source, reply)).toBe(false);
  expect(
    validPhrasedReply(source, "आपका वेतन [[F0]] है, अभी जवाब का इंतज़ार है।"),
  ).toBe(true);
});
