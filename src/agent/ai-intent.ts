import type { AiUnderstanding } from "./ai-types";
import type { Intent } from "./intents";
// No approve/respond/signout or arbitrary tool exists in the model's action surface.
export function proposalIntent(plan: AiUnderstanding, words: string): Intent {
  if (plan.action === "entry" && plan.entryType)
    return {
      kind: "entry",
      type: plan.entryType,
      words,
      ...(plan.date ? { date: plan.date } : {}),
      ...(plan.amount !== null ? { amount: plan.amount } : {}),
    };
  if (plan.action === "payment")
    return {
      kind: "payment",
      ...(plan.amount !== null ? { amount: plan.amount } : {}),
      ...(plan.status ? { status: plan.status } : {}),
    };
  if (
    [
      "pay",
      "income",
      "pending",
      "status",
      "review",
      "new",
      "revise",
      "export",
      "share",
      "help",
      "unknown",
      "multiple",
    ].includes(plan.action)
  )
    return { kind: plan.action } as Intent;
  return { kind: "unknown" };
}
export function aiMayInterpret(kind: string, intent: Intent, answer: string) {
  return (
    ["idle", "date", "amount", "effective"].includes(kind) &&
    answer === "unknown" &&
    ![
      "cancel",
      "pause",
      "repeat",
      "records",
      "language",
      "signout",
      "refresh",
      "respond",
      "status",
      "multiple",
    ].includes(intent.kind)
  );
}
