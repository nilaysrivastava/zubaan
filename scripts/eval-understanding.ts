// Accuracy of request understanding on eval/utterances.json.
//   npm run eval          → rule parser (no keys needed)
//   npm run eval -- --ai  → the configured cloud model (needs GROQ_API_KEY or LLM_API_KEY)
import { readFileSync } from "node:fs";
import { parseIntent } from "../src/agent/intents";
import { proposalIntent } from "../src/agent/ai-intent";
import {
  jsonCompletion,
  understandPrompt,
  understandingSchema,
} from "../server/ai";

type Expect = {
  kind: string;
  type?: string;
  day?: number | null;
  amount?: number;
  status?: string;
};
const set = JSON.parse(readFileSync("eval/utterances.json", "utf8")) as {
  today: string;
  items: { lang: string; text: string; expect: Expect }[];
};
const shift = (d: number) => {
  const x = new Date(set.today + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + d);
  return x.toISOString().slice(0, 10);
};
function check(got: any, e: Expect) {
  const misses: string[] = [];
  if (got.kind !== e.kind) misses.push(`kind ${got.kind}`);
  if (e.type && got.type !== e.type) misses.push(`type ${got.type}`);
  if (e.day !== undefined) {
    const want = e.day === null ? undefined : shift(e.day);
    if (got.date !== want) misses.push(`date ${got.date ?? "none"}`);
  }
  if (e.amount !== undefined && got.amount !== e.amount)
    misses.push(`amount ${got.amount ?? "none"}`);
  if (e.status && got.status !== e.status) misses.push(`status ${got.status}`);
  return misses;
}
const useAi = process.argv.includes("--ai");
const byLang = new Map<string, { ok: number; all: number }>();
let ok = 0;
for (const item of set.items) {
  let got: any;
  if (useAi) {
    try {
      const plan = understandingSchema.parse(
        await jsonCompletion(understandPrompt, {
          text: item.text,
          today: set.today,
          language: item.lang.startsWith("kannada")
            ? "kn-IN"
            : item.lang === "english"
              ? "en-IN"
              : "hi-IN",
          context: { kind: "idle", prompt: "What would you like to do?" },
        }),
      );
      got = proposalIntent(plan, item.text);
      if (plan.action === "payment" || plan.action === "entry")
        got = { ...got, status: plan.status ?? undefined };
    } catch (e) {
      got = { kind: `error: ${(e as Error).message}` };
    }
  } else got = parseIntent(item.text, set.today);
  const misses = check(got, item.expect);
  const bucket = byLang.get(item.lang) ?? { ok: 0, all: 0 };
  bucket.all++;
  byLang.set(item.lang, bucket);
  if (!misses.length) {
    ok++;
    bucket.ok++;
  } else console.log(`✗ [${item.lang}] ${item.text} → ${misses.join(", ")}`);
}
console.log(
  `\n${useAi ? "Cloud model" : "Rule parser"}: ${ok}/${set.items.length} correct (${Math.round((ok / set.items.length) * 100)}%)`,
);
for (const [lang, b] of byLang)
  console.log(`  ${lang.padEnd(14)} ${b.ok}/${b.all}`);
