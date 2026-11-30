export type RecordTarget = {
  rowId?: string;
  section: "overview" | "activity" | "payday" | "receipt" | "draft" | "income";
  demoRole?: import("./types").Role;
  entryId?: string;
  month?: string;
};
