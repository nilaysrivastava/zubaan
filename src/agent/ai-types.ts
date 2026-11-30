// The model can propose a task and slots. It never returns executable commands or approvals.
export type AiUnderstanding = {
  action:
    | "entry"
    | "payment"
    | "pay"
    | "income"
    | "pending"
    | "status"
    | "review"
    | "new"
    | "revise"
    | "export"
    | "share"
    | "help"
    | "unknown"
    | "multiple";
  entryType: "leave" | "half_day" | "advance" | "extra_work" | null;
  date: string | null;
  amount: number | null;
  month: string | null;
  status: "full" | "partial" | "none" | null;
  clarification: string | null;
};
export type AiCapabilities = {
  understanding: boolean;
  speech: boolean;
  voice?: boolean;
  provider: string;
  model: string;
  speechModel: string;
};
