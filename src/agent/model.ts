import { type CloudRow } from "../lib/cloud-domain";
import {
  type Draft,
  type Role,
  type Store,
  type Terms,
  termKeys,
} from "../lib/types";
import { changeTerm, sameValue, validTerms } from "../lib/rules";
export type AgentRow = CloudRow & { actorRole: Role };
export function demoRows(
  store: Store,
  role: Role,
  revisions: Pick<AgentRow, "id" | "revision">[] = [],
): AgentRow[] {
  const rows: AgentRow[] = store.promises.map((record) => ({
    id: record.id,
    created_by: "demo-worker",
    worker_id: "demo-worker",
    employer_id: "demo-employer",
    payload: {
      record,
      draft: store.draft?.sourceId === record.id ? store.draft : null,
    },
    revision: record.events.length,
    created_at: record.versions[0]?.createdAt ?? "",
    updated_at: "",
    actorRole: role,
  }));
  if (store.draft && !store.draft.sourceId)
    rows.unshift({
      id: store.draft.id,
      created_by: `demo-${role}`,
      worker_id: "demo-worker",
      employer_id: "demo-employer",
      payload: { record: null, draft: store.draft },
      revision: 0,
      created_at: "",
      updated_at: "",
      actorRole: role,
    });
  return rows.map((row) => ({
    ...row,
    revision:
      revisions.find((previous) => previous.id === row.id)?.revision ??
      row.revision,
  }));
}
export function storeDemoRow(store: Store, row: AgentRow): Store {
  const record = row.payload.record
    ? { ...row.payload.record, isDemo: true }
    : null;
  const matching =
    store.draft &&
    (store.draft.id === row.id || store.draft.sourceId === row.id);
  return {
    ...store,
    promises: record
      ? store.promises.some((p) => p.id === record.id)
        ? store.promises.map((p) => (p.id === record.id ? record : p))
        : [...store.promises, record]
      : store.promises,
    draft: row.payload.draft ?? (matching ? null : store.draft),
  };
}
export function dealProposal(
  previous: Draft,
  actor: Role,
  words: string,
  extracted: Partial<Terms>,
): Draft {
  if (!previous.consents.worker || !previous.consents.employer)
    throw Error("Both people must consent before saving speaking turns.");
  if (previous.final[actor])
    throw Error(
      "Your final approval is already locked. Propose a revision to change the deal.",
    );
  const draft = structuredClone(previous);
  const transcript = [draft.transcripts[actor], words]
    .filter(Boolean)
    .join("\n");
  if (transcript.length > 8000)
    throw Error(
      "This speaking turn is too long. Use a shorter summary, or open your records.",
    );
  draft.transcripts[actor] = transcript;
  for (const key of termKeys)
    if (extracted[key] !== null && extracted[key] !== undefined) {
      const value = extracted[key]!;
      if (!sameValue(draft.heard[actor][key], value)) {
        delete draft.confirmations[actor][key];
        draft.final[actor] = "";
      }
      draft.heard[actor][key] = value;
      if (
        (draft.terms[key] === null || actor === "employer") &&
        !sameValue(draft.terms[key], value)
      ) {
        const changed = changeTerm(
          draft.terms,
          draft.confirmations,
          key,
          value,
        );
        draft.terms = changed.terms;
        draft.confirmations = changed.confirmations;
        if (JSON.stringify(previous.terms[key]) !== JSON.stringify(value))
          draft.final = { worker: "", employer: "" };
      }
    }
  if (!validTerms(draft.terms))
    throw Error(
      "One value was unclear or outside the allowed range. Please say it again.",
    );
  return draft;
}

export function reportedIncome(rows: AgentRow[], demoRole?: Role) {
  return rows
    .filter((row) => (demoRole ?? row.actorRole) === "worker")
    .flatMap((row) => row.payload.record?.payments ?? []);
}
