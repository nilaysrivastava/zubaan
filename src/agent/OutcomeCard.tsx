import { useEffect, useRef } from "react";
import {
  Check,
  Clock3,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import type { Outcome } from "./outcome";
export default function OutcomeCard({
  outcome,
  household,
  onOpen,
}: {
  outcome: Outcome;
  household: string;
  onOpen: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest(".task-outcome")?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [outcome.target.entryId, outcome.title]);
  return (
    <section
      className={`task-outcome ${outcome.tone}`}
      aria-label={outcome.title}
    >
      <div className="outcome-status">
        {outcome.tone === "pending" ? (
          <Clock3 size={17} />
        ) : outcome.tone === "disputed" ? (
          <AlertTriangle size={17} />
        ) : (
          <Check size={17} />
        )}
        <span>{outcome.status}</span>
        <span className="outcome-saved">
          <ShieldCheck size={14} /> Saved
        </span>
      </div>
      <div className="outcome-heading">
        <p className="eyebrow">YOUR UPDATED RECORD</p>
        <h2 ref={heading} tabIndex={-1}>
          {outcome.title}
        </h2>
        <p>With {household}</p>
      </div>
      <dl className="outcome-fields">
        {outcome.fields.map((field, i) => (
          <div key={i}>
            <dt>{field.label}</dt>
            <dd>{field.value}</dd>
          </div>
        ))}
      </dl>
      <p className="outcome-explanation">{outcome.explanation}</p>
      <div className="outcome-actions">
        <button className="btn primary" onClick={onOpen}>
          {outcome.actionLabel}
          <ArrowUpRight size={17} />
        </button>
        <span>Or ask your next question below.</span>
      </div>
    </section>
  );
}
