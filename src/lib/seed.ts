import {
  termKeys,
  uid,
  type PromiseRecord,
  type Terms,
  type Store,
  type Draft,
  emptyTerms,
  emptyConfirmations,
  now,
} from "./types";
export const demoTerms: Terms = {
  tasks: ["Cooking", "Cleaning"],
  days: "Monday–Saturday",
  start_time: "07:00",
  end_time: "10:00",
  monthly_pay: 6000,
  weekly_off: "Sunday",
  paid_leaves_per_month: 3,
  leave_deduction_per_day: 200,
  extra_work_rate: 150,
  pay_date: 5,
  start_date: "2026-03-01",
};
export function seedPromise(): PromiseRecord {
  const at = "2026-03-01T07:00:00.000Z";
  const confirmations = emptyConfirmations();
  for (const role of ["worker", "employer"] as const)
    for (const k of termKeys)
      confirmations[role][k] = { value: demoTerms[k], at };
  return {
    id: uid(),
    isDemo: true,
    people: {
      worker: { name: "Kamla", language: "kn-IN" },
      employer: { name: "Mrs Sharma", language: "hi-IN" },
    },
    versions: [
      {
        id: uid(),
        number: 1,
        terms: structuredClone(demoTerms),
        confirmations,
        final: { worker: at, employer: at },
        createdAt: at,
        effectiveFrom: "2026-03-01",
      },
    ],
    consents: { worker: at, employer: at },
    entries: [
      ...[6, 13, 21, 27].map((d) => ({
        id: uid(),
        type: "leave" as const,
        date: `2026-03-${d.toString().padStart(2, "0")}`,
        amount: 0,
        note: "Day off",
        createdBy: "worker" as const,
        status: "confirmed" as const,
      })),
      {
        id: uid(),
        type: "extra_work",
        date: "2026-03-20",
        amount: 0,
        note: "Cooking for guests",
        createdBy: "worker",
        status: "disputed",
        response: "Employer says this was part of regular cooking.",
      },
      {
        id: uid(),
        type: "leave",
        date: "2026-04-02",
        amount: 0,
        note: "Family appointment",
        createdBy: "worker",
        status: "pending",
      },
    ],
    payments: [
      {
        id: uid(),
        month: "2026-01",
        due: 6000,
        amount: 6000,
        status: "full",
        at: "2026-02-05T09:00:00Z",
        versionId: "previous-demo",
      },
      {
        id: uid(),
        month: "2026-02",
        due: 6000,
        amount: 6000,
        status: "full",
        at: "2026-03-05T09:00:00Z",
        versionId: "previous-demo",
      },
    ],
    events: [
      { id: uid(), at, label: "Both voices confirmed promise v1" },
      {
        id: uid(),
        at: "2026-03-20T10:00:00Z",
        label: "Extra work flagged as disputed. Pay unchanged.",
      },
    ],
  };
}
export function initialStore(): Store {
  return {
    schema: 1,
    promises: [seedPromise()],
    draft: null,
    language: "en-IN",
    onboarded: false,
  };
}
export function newDraft(): Draft {
  return {
    id: uid(),
    step: 0,
    people: {
      employer: { name: "", language: "hi-IN" },
      worker: { name: "", language: "kn-IN" },
    },
    consents: { worker: "", employer: "" },
    transcripts: { worker: "", employer: "" },
    terms: emptyTerms(),
    heard: { worker: emptyTerms(), employer: emptyTerms() },
    confirmations: emptyConfirmations(),
    final: { worker: "", employer: "" },
    index: 0,
    role: "employer",
  };
}
export function revisionDraft(p: PromiseRecord): Draft {
  const d = newDraft();
  return {
    ...d,
    people: structuredClone(p.people),
    sourceId: p.id,
    terms: structuredClone(p.versions.at(-1)!.terms),
    heard: {
      worker: structuredClone(p.versions.at(-1)!.terms),
      employer: structuredClone(p.versions.at(-1)!.terms),
    },
    step: 0,
    transcripts: { worker: "", employer: "" },
    error: undefined,
  };
}
export const addEvent = (label: string) => ({ id: uid(), at: now(), label });
