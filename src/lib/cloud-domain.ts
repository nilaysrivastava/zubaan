import { z } from "zod";
import {
  type Draft,
  type PromiseRecord,
  type Role,
  type Terms,
  termKeys,
  uid,
  now,
  emptyConfirmations,
} from "./types";
import {
  sameValue,
  validTerms,
  canSeal,
  calculatePay,
  versionForMonth,
} from "./rules";
import { addEvent, newDraft, revisionDraft } from "./seed";
const role = z.enum(["worker", "employer"]),
  lang = z.enum(["en-IN", "hi-IN", "kn-IN", "ta-IN", "te-IN"]);
const termValue = z.union([
  z.string().max(300),
  z.number().finite().nonnegative(),
  z.array(z.string().max(300)).max(20),
  z.null(),
]);
export const termsSchema = z.object(
  Object.fromEntries(termKeys.map((k) => [k, termValue])) as Record<
    (typeof termKeys)[number],
    typeof termValue
  >,
);
const c = z.record(
  z.string(),
  z.object({ value: termValue, at: z.string().max(40) }),
);
export const draftSchema = z.object({
  id: z.uuid(),
  step: z.number().int().min(0).max(4),
  people: z.object({
    worker: z.object({ name: z.string().min(1).max(100), language: lang }),
    employer: z.object({ name: z.string().min(1).max(100), language: lang }),
  }),
  consents: z.object({
    worker: z.string().max(40),
    employer: z.string().max(40),
  }),
  transcripts: z.object({
    worker: z.string().max(12000),
    employer: z.string().max(12000),
  }),
  terms: termsSchema,
  heard: z.object({ worker: termsSchema, employer: termsSchema }),
  confirmations: z.object({ worker: c, employer: c }),
  final: z.object({ worker: z.string().max(40), employer: z.string().max(40) }),
  index: z.number().int().min(0).max(10),
  role,
  sourceId: z.string().optional(),
  effectiveFrom: z.string().optional(),
});
export interface CloudPayload {
  draft: Draft | null;
  record: PromiseRecord | null;
}
export interface CloudRow {
  id: string;
  created_by: string;
  worker_id: string | null;
  employer_id: string | null;
  payload: CloudPayload;
  revision: number;
  invite_email?: string | null;
  invite_hash?: string | null;
  invite_role?: Role | null;
  created_at: string;
  updated_at: string;
}
export function memberRole(row: CloudRow, userId: string): Role {
  if (row.worker_id === userId) return "worker";
  if (row.employer_id === userId) return "employer";
  throw Object.assign(Error("This promise is private to its participants."), {
    status: 403,
  });
}
// PostgreSQL JSONB can reorder object keys. Compare values, not serialization order.
const equal = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = Object.keys(a).sort(),
    right = Object.keys(b).sort();
  return (
    left.length === right.length &&
    left.every(
      (key, i) =>
        key === right[i] &&
        equal(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
        ),
    )
  );
};
export function applyDraftPatch(
  previous: Draft,
  input: unknown,
  actor: Role,
): Draft {
  const incoming = draftSchema.parse(input) as Draft;
  const other: Role = actor === "worker" ? "employer" : "worker";
  if (incoming.id !== previous.id || incoming.sourceId !== previous.sourceId)
    throw Error("Draft identity cannot change.");
  if (!validTerms(incoming.terms))
    throw Error("One or more term formats are invalid.");
  if (
    !equal(incoming.people[other], previous.people[other]) ||
    incoming.transcripts[other] !== previous.transcripts[other] ||
    incoming.consents[other] !== previous.consents[other]
  )
    throw Error(
      "Only the other participant can change their name, language, words or consent.",
    );
  const changed = termKeys.filter(
    (k) => !sameValue(previous.terms[k], incoming.terms[k]),
  );
  const d = structuredClone(previous);
  d.step = incoming.step;
  d.index = incoming.index;
  d.role = actor;
  d.people[actor] = incoming.people[actor];
  if (!equal(previous.people[actor], incoming.people[actor])) {
    d.confirmations = { worker: {}, employer: {} };
    d.final = { worker: "", employer: "" };
  }
  d.transcripts[actor] = incoming.transcripts[actor];
  if (incoming.consents[actor] !== previous.consents[actor])
    d.consents[actor] = incoming.consents[actor] ? now() : "";
  if (
    (incoming.transcripts[actor] !== previous.transcripts[actor] ||
      changed.length) &&
    (!d.consents.worker || !d.consents.employer)
  )
    throw Error(
      "Both people must consent before capturing or changing the deal.",
    );
  d.terms = incoming.terms;
  d.heard = structuredClone(incoming.heard);
  if (changed.length) {
    d.final = { worker: "", employer: "" };
    for (const k of changed) {
      delete d.confirmations.worker[k];
      delete d.confirmations.employer[k];
    }
  }
  if (incoming.effectiveFrom !== previous.effectiveFrom) {
    if (
      incoming.effectiveFrom &&
      (!/^\d{4}-(0[1-9]|1[0-2])-01$/.test(incoming.effectiveFrom) ||
        incoming.effectiveFrom.slice(0, 7) <
          new Date()
            .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
            .slice(0, 7))
    )
      throw Error("Choose a valid effective work month.");
    d.effectiveFrom = incoming.effectiveFrom;
    d.final = { worker: "", employer: "" };
  }
  for (const k of termKeys) {
    const otherBefore = previous.confirmations[other][k],
      otherAfter = incoming.confirmations[other][k];
    if (
      !equal(otherBefore, otherAfter) &&
      !(changed.includes(k) && !otherAfter)
    )
      throw Error(
        "You cannot approve or revoke the other participant’s answer.",
      );
    const approval = incoming.confirmations[actor][k];
    if (!equal(approval, previous.confirmations[actor][k])) {
      if (!approval) {
        delete d.confirmations[actor][k];
        d.final[actor] = "";
      } else {
        if (changed.includes(k))
          throw Error("Read the changed term back before confirming it.");
        if (d.terms[k] === null || !sameValue(approval.value, d.terms[k]))
          throw Error("Confirm exactly the value shown.");
        if (!d.consents[actor]) throw Error("Recording consent is required.");
        d.confirmations[actor][k] = { value: d.terms[k], at: now() };
      }
    }
  }
  if (
    incoming.final[other] !== previous.final[other] &&
    !(changed.length && !incoming.final[other]) &&
    !(
      incoming.effectiveFrom !== previous.effectiveFrom &&
      !incoming.final[other]
    )
  )
    throw Error(
      "The other participant must give their own final confirmation.",
    );
  if (incoming.final[actor] !== previous.final[actor]) {
    if (incoming.final[actor]) {
      if (
        !d.consents.worker ||
        !d.consents.employer ||
        !termKeys.every(
          (k) =>
            d.terms[k] === null ||
            (d.confirmations[actor][k] &&
              sameValue(d.confirmations[actor][k]!.value, d.terms[k])),
        )
      )
        throw Error("Hear and confirm each term before the final promise.");
      d.final[actor] = now();
    } else d.final[actor] = "";
  }
  return d;
}
export function sealDraft(row: CloudRow): CloudPayload {
  const d = row.payload.draft;
  if (
    !d ||
    !row.worker_id ||
    !row.employer_id ||
    row.worker_id === row.employer_id ||
    !d.consents.worker ||
    !d.consents.employer ||
    !validTerms(d.terms) ||
    !canSeal(d.terms, d.confirmations, d.final)
  )
    throw Error(
      "Two different participants must confirm every term and the final promise.",
    );
  if (d.sourceId && !d.effectiveFrom)
    throw Error("Choose an effective month for the revision.");
  const existing = row.payload.record;
  const v = {
    id: d.id,
    number: (existing?.versions.length ?? 0) + 1,
    terms: d.terms,
    confirmations: d.confirmations,
    final: d.final,
    createdAt: now(),
    effectiveFrom: d.sourceId
      ? d.effectiveFrom!
      : String(d.terms.start_date ?? now().slice(0, 10)),
  };
  return {
    draft: null,
    record: existing
      ? {
          ...existing,
          people: d.people,
          versions: [...existing.versions, v],
          events: [
            ...existing.events,
            addEvent(`Both accounts independently confirmed v${v.number}`),
          ],
        }
      : {
          id: row.id,
          people: d.people,
          versions: [v],
          entries: [],
          payments: [],
          events: [addEvent("Both accounts independently confirmed v1")],
          consents: d.consents,
          isDemo: false,
        },
  };
}
export const commandSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("draft"), draft: draftSchema }),
  z.object({ kind: z.literal("seal") }),
  z.object({ kind: z.literal("revise") }),
  z.object({
    kind: z.literal("entry"),
    type: z.enum(["leave", "half_day", "extra_work", "advance"]),
    date: z.iso.date(),
    amount: z.number().finite().nonnegative().max(1000000),
    note: z.string().min(1).max(1000),
  }),
  z.object({
    kind: z.literal("respond"),
    entryId: z.uuid(),
    status: z.enum(["confirmed", "disputed"]),
    note: z.string().max(1000).optional(),
  }),
  z.object({
    kind: z.literal("payment"),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    status: z.enum(["full", "partial", "none"]),
    amount: z.number().finite().nonnegative().optional(),
  }),
]);
export function applyCommand(
  row: CloudRow,
  input: unknown,
  actor: Role,
): CloudPayload {
  const cmd = commandSchema.parse(input);
  if (cmd.kind === "draft") {
    if (!row.payload.draft) throw Error("No open draft.");
    return {
      ...row.payload,
      draft: applyDraftPatch(row.payload.draft, cmd.draft, actor),
    };
  }
  if (cmd.kind === "seal") return sealDraft(row);
  const p = row.payload.record;
  if (!p) throw Error("Finish the promise first.");
  const next = structuredClone(p);
  if (cmd.kind === "revise") {
    if (row.payload.draft) throw Error("A revision is already open.");
    return { ...row.payload, draft: revisionDraft(p) };
  }
  if (cmd.kind === "entry") {
    if (
      p.entries.some(
        (e) =>
          e.type === cmd.type && e.date === cmd.date && e.status !== "disputed",
      )
    )
      throw Error("This entry type already exists for that date.");
    next.entries.push({
      id: uid(),
      type: cmd.type,
      date: cmd.date,
      amount: cmd.type === "advance" ? cmd.amount : 0,
      note: cmd.note,
      createdBy: actor,
      status: "pending",
    });
    next.events.push(
      addEvent(
        `${p.people[actor].name} logged ${cmd.type}; awaiting the other account`,
      ),
    );
  }
  if (cmd.kind === "respond") {
    const e = next.entries.find((e) => e.id === cmd.entryId);
    if (!e || e.status !== "pending" || e.createdBy === actor)
      throw Error("Only the other participant can respond to a pending entry.");
    e.status = cmd.status;
    e.response =
      cmd.note ?? `${p.people[actor].name} ${cmd.status} this entry.`;
    next.events.push(
      addEvent(`${p.people[actor].name} ${cmd.status} entry ${e.date}`),
    );
  }
  if (cmd.kind === "payment") {
    if (actor !== "worker")
      throw Error("Only the worker may report payment received.");
    if (p.payments.some((x) => x.month === cmd.month))
      throw Error("This month already has a payment record.");
    const version = versionForMonth(p.versions, cmd.month);
    if (!version) throw Error("No agreed version for that month.");
    const pay = calculatePay(version.terms, p.entries, cmd.month);
    if (pay.due === null || pay.due < 0)
      throw Error("A non-negative pay amount must be agreed first.");
    const amount =
      cmd.status === "none" ? 0 : cmd.status === "full" ? pay.due : cmd.amount;
    if (
      amount === undefined ||
      amount < 0 ||
      (cmd.status === "partial" && amount >= pay.due)
    )
      throw Error("Enter the actual partial amount, below the amount due.");
    next.payments.push({
      id: uid(),
      month: cmd.month,
      due: pay.due,
      amount,
      status: cmd.status,
      at: now(),
      versionId: version.id,
    });
    next.events.push(
      addEvent(
        `${p.people.worker.name} reported ${amount} received for ${cmd.month}`,
      ),
    );
  }
  return { ...row.payload, record: next };
}
