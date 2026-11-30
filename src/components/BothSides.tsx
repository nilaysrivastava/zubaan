import type { Entry, Role } from "../lib/types";
// A disputed day shows each person's own words next to each other. Zubaan
// doesn't judge who is right; it keeps both sides visible until they agree.
export default function BothSides({
  entry,
  names,
}: {
  entry: Entry;
  names: Record<Role, string>;
}) {
  const other: Role = entry.createdBy === "worker" ? "employer" : "worker";
  const generic = /^.+ (?:disputed|confirmed) this entry\.$/.test(
    entry.response ?? "",
  );
  return (
    <div className="both-sides" aria-label="What each person said">
      <div>
        <small>{names[entry.createdBy]} said</small>
        <p>“{entry.note}”</p>
      </div>
      <div>
        <small>{names[other]} said</small>
        <p>
          {entry.response && !generic
            ? `“${entry.response}”`
            : "Disagreed, without giving a reason."}
        </p>
      </div>
    </div>
  );
}
