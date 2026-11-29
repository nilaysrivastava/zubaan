import { useState } from "react";
import {
  AudioLines,
  Check,
  AlertTriangle,
  Wallet,
  HeartHandshake,
  Play,
  Users,
} from "lucide-react";
import { seedPromise } from "../lib/seed";
import { calculatePay } from "../lib/rules";
import { currency } from "../lib/types";
import { Listen } from "./VoiceInput";
export default function GuidedStory({ onExplore }: { onExplore: () => void }) {
  const [step, setStep] = useState(0),
    [resolved, setResolved] = useState(false),
    [approvals, setApprovals] = useState({ worker: false, employer: false });
  const p = seedPromise(),
    pay = calculatePay(p.versions[0].terms, p.entries, "2026-03");
  const steps = [
    "The spoken deal",
    "The misunderstanding",
    "The same understanding",
    "A disputed day",
    "An explained payday",
  ];
  return (
    <div className="guided-story">
      <div className="story-progress">
        {steps.map((s, i) => (
          <span key={s} className={i <= step ? "active" : ""} title={s} />
        ))}
      </div>
      <p className="eyebrow">FICTIONAL INTERACTIVE STORY · {step + 1} OF 5</p>
      <h3>{steps[step]}</h3>
      {step === 0 && (
        <>
          <div className="story-people">
            <span className="avatar worker">K</span>
            <AudioLines />
            <span className="avatar employer">S</span>
          </div>
          <blockquote>
            “Morning cooking and cleaning. ₹6,000 a month. Sunday off.”
          </blockquote>
          <p>
            Kamla speaks Kannada. Mrs Sharma speaks Hindi. They leave the same
            conversation remembering different leave allowances.
          </p>
          <Listen
            text="Kamla and Mrs Sharma agreed their work out loud. One speaks Kannada, the other Hindi. They remember different leave allowances."
            label="Hear the story"
          />
        </>
      )}
      {step === 1 && (
        <>
          <div className="story-mismatch">
            <div>
              <span>Mrs Sharma understood</span>
              <strong>2</strong>
              <small>paid leaves</small>
            </div>
            <AlertTriangle />
            <div>
              <span>Kamla understood</span>
              <strong>4</strong>
              <small>paid leaves</small>
            </div>
          </div>
          <p>
            The app flags the difference without deciding who is right. They
            talk, and propose three.
          </p>
          <button
            className="btn primary full"
            onClick={() => setResolved(true)}
          >
            {resolved ? (
              <>
                <Check size={18} />
                Proposed: 3 paid leaves
              </>
            ) : (
              "Propose 3 paid leaves"
            )}
          </button>
        </>
      )}
      {step === 2 && (
        <>
          <div className="story-agreed">
            3<small>paid leaves, heard by each person</small>
          </div>
          <p>
            Each hears the same value in their language. Try both approvals
            below. In real accounts, these require two different signed-in
            people.
          </p>
          <div className="equal-actions">
            {(["worker", "employer"] as const).map((role) => (
              <button
                key={role}
                aria-pressed={approvals[role]}
                className={`btn ${approvals[role] ? "success" : "secondary"}`}
                onClick={() =>
                  setApprovals((a) => ({ ...a, [role]: !a[role] }))
                }
              >
                <Check size={18} />
                {role === "worker" ? "Kamla: haudu" : "Mrs Sharma: haan"}
              </button>
            ))}
          </div>
        </>
      )}
      {step === 3 && (
        <>
          <div className="notice danger">
            <AlertTriangle size={22} />
            <div>
              <strong>Extra cooking · 20 March</strong>
              <p>
                Kamla logged work for guests. Mrs Sharma disagreed. It stays
                disputed and adds ₹0 to pay.
              </p>
            </div>
          </div>
          <p>
            A disagreement is not an instruction to change someone’s earnings.
            Both accounts keep the disputed entry visible.
          </p>
        </>
      )}
      {step === 4 && (
        <>
          <div className="story-pay">
            <span>₹6,000 base − ₹200 extra leave</span>
            <strong>{currency(pay.due!)}</strong>
            <small>Undisputed amount · disputed work excluded</small>
          </div>
          <p>
            Four confirmed leave days. Three paid days agreed. One extra leave
            at the agreed ₹200 rule. Every rupee has a reason.
          </p>
          <button className="btn primary full" onClick={onExplore}>
            <Wallet size={18} />
            Explore the actual payday screen
          </button>
        </>
      )}
      <div className="story-controls">
        <button
          className="btn secondary"
          disabled={step === 0}
          onClick={() => setStep((s) => s - 1)}
        >
          Back
        </button>
        <span>{step + 1} / 5</span>
        <button
          className="btn primary"
          disabled={
            step === 4 ||
            (step === 1 && !resolved) ||
            (step === 2 && (!approvals.worker || !approvals.employer))
          }
          onClick={() => setStep((s) => s + 1)}
        >
          Continue
        </button>
      </div>
      <p className="story-disclosure">
        This walkthrough uses fictional, explicitly labelled data. It is not a
        recording or evidence of real-world impact.
      </p>
    </div>
  );
}
