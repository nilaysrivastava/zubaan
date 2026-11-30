import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Mic,
  AlertTriangle,
  Volume2,
  Users,
  RefreshCw,
  Plus,
  LockKeyhole,
} from "lucide-react";
import {
  type Draft,
  type Role,
  type TermKey,
  type TermValue,
  roles,
  termKeys,
  labels,
  displayTerm,
  numericKeys,
  now,
  emptyTerms,
} from "../lib/types";
import { allConfirmed, changeTerm, sameValue, validTerms } from "../lib/rules";
import { classifyReply } from "../lib/understand";
import { normaliseNumbers, extractConservative } from "../lib/extract";
import { apiFetch } from "../lib/http";
import { demoTerms } from "../lib/seed";
import { languages, t, readTerm, summary } from "../lib/language";
import VoiceInput, { Listen, speak } from "./VoiceInput";
export default function PromiseFlow({
  draft: d,
  onChange,
  onSave,
  onClose,
  allowedRole,
}: {
  allowedRole?: Role;
  draft: Draft;
  onChange: (d: Draft) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [custom, setCustom] = useState(""),
    [chosen, setChosen] = useState<TermKey>("monthly_pay"),
    [sample, setSample] = useState(false),
    [aiConsent, setAiConsent] = useState(false);
  const set = (patch: Partial<Draft>) =>
    onChange({ ...d, ...patch, role: allowedRole ?? patch.role ?? d.role });
  const actor = allowedRole ?? d.role;
  useEffect(() => {
    if (allowedRole && d.role !== allowedRole)
      onChange({ ...d, role: allowedRole });
  }, [allowedRole, d.role]);
  const person = d.people[d.role],
    lang = person.language;
  const populated = termKeys.filter((k) => d.terms[k] !== null),
    key = populated[Math.min(d.index, Math.max(0, populated.length - 1))];
  const heard = key ? d.heard.worker[key] : null;
  const mismatch = key && heard !== null && !sameValue(heard, d.terms[key]);
  async function extract(text: string) {
    setBusy(true);
    setMessage("");
    let result;
    try {
      const r = await apiFetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, aiConsent }),
      });
      if (!r.ok) throw Error();
      result = await r.json();
    } catch {
      result = {
        ...extractConservative(text),
        mode: "Offline conservative parser",
      };
    }
    const terms = { ...d.terms },
      own = { ...d.heard[d.role] };
    for (const k of termKeys)
      if (result.terms[k] !== null && result.terms[k] !== undefined) {
        own[k] = result.terms[k];
        if (terms[k] === null || d.role === "employer")
          terms[k] = result.terms[k];
      }
    set({
      terms,
      heard: { ...d.heard, [d.role]: own },
      transcripts: {
        ...d.transcripts,
        [d.role]: `${d.transcripts[d.role]}\n${text}`.trim(),
      },
      confirmations: { worker: {}, employer: {} },
      final: { worker: "", employer: "" },
    });
    setMessage([result.mode, ...result.unclear].join(" · "));
    setBusy(false);
  }
  function manualTerm() {
    let v: TermValue = custom.trim();
    if (!v) {
      setMessage("Enter a value that was actually discussed.");
      return;
    }
    if (numericKeys.includes(chosen)) {
      v = Number(v);
      if (!Number.isFinite(v) || v < 0) {
        setMessage("Use a valid positive number.");
        return;
      }
    }
    if (chosen === "tasks")
      v = custom
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    const next = changeTerm(d.terms, d.confirmations, chosen, v);
    if (!validTerms(next.terms)) {
      setMessage(
        "Check the value. Payday must be a whole day from 1 to 31, and leaves cannot exceed 31.",
      );
      return;
    }
    set({
      ...next,
      heard: { ...d.heard, [d.role]: { ...d.heard[d.role], [chosen]: v } },
    });
    setCustom("");
    setMessage("Added for read-back. Both people still need to confirm it.");
  }
  function confirm() {
    if (!key || mismatch) return;
    const confirmations = {
      ...d.confirmations,
      [d.role]: {
        ...d.confirmations[d.role],
        [key]: { value: d.terms[key], at: now() },
      },
    };
    const remaining = populated.findIndex(
      (k) =>
        !confirmations[d.role][k] ||
        !sameValue(confirmations[d.role][k]!.value, d.terms[k]),
    );
    set({ confirmations, index: remaining < 0 ? d.index : remaining });
    if (remaining < 0) {
      const other = d.role === "employer" ? "worker" : "employer";
      if (
        populated.every(
          (k) =>
            confirmations[other][k] &&
            sameValue(confirmations[other][k]!.value, d.terms[k]),
        )
      )
        set({ confirmations, step: 4, index: 0 });
      else {
        set({ confirmations, role: other, index: 0 });
        if (allowedRole) {
          setMessage(
            "Your terms are confirmed. Your partner must now review them from their own account. You can close this flow; your progress is saved.",
          );
          return;
        }
      }
    }
    setMessage("");
  }
  function resolve(v: TermValue) {
    const next = changeTerm(d.terms, d.confirmations, key, v);
    if (!validTerms(next.terms)) {
      setMessage("Please enter a valid term value.");
      return;
    }
    set({
      ...next,
      heard: {
        employer: { ...d.heard.employer, [key]: v },
        worker: { ...d.heard.worker, [key]: v },
      },
    });
    setMessage(
      "Proposed value updated. Both people must hear it and confirm separately.",
    );
    setCustom("");
  }
  function response(text: string, final = false) {
    const reply = classifyReply(text);
    if (reply === "no") {
      if (final) {
        set({ step: 3, index: 0, final: { worker: "", employer: "" } });
        setMessage(
          "Choose the term to change. Your earlier terms are preserved.",
        );
      } else {
        const numbers = normaliseNumbers(text).match(/\b\d+(?:\.\d+)?\b/g);
        if (numericKeys.includes(key) && numbers?.length === 1) {
          resolve(Number(numbers[0]));
        } else setMessage("Not confirmed. Use “Change this term” below.");
      }
      return;
    }
    if (reply !== "yes") {
      setMessage("Please say yes / haan / sari, or no / nahi / illa.");
      return;
    }
    if (final) set({ final: { ...d.final, [d.role]: now() } });
    else confirm();
  }
  const steps = [
    "People & consent",
    "Names",
    "Speak the deal",
    "Hear every term",
    "Both say yes",
  ];
  return (
    <div className="flow">
      {allowedRole && (
        <div className="notice positive">
          <ShieldCheck size={18} />
          Signed in as {d.people[allowedRole].name}. Only your account can give
          your approvals. Your partner completes their part on their own device.
        </div>
      )}
      <div className="flow-top">
        <button
          className="btn ghost"
          onClick={() => {
            if (d.step > 0) set({ step: d.step - 1 });
            else onClose();
          }}
        >
          <ArrowLeft size={18} />
          Back
        </button>
        <span className="eyebrow">
          {d.sourceId ? "REVISE A PROMISE" : "A NEW PROMISE"}
        </span>
        <span className="saved-dot">Draft saved on device</span>
      </div>
      <div className="stepper" aria-label={`Step ${d.step + 1} of 5`}>
        {steps.map((name, i) => (
          <div
            key={name}
            className={i === d.step ? "current" : i < d.step ? "done" : ""}
          >
            <span>{i < d.step ? <Check size={14} /> : i + 1}</span>
            <small>{name}</small>
          </div>
        ))}
      </div>
      {d.step === 0 && (
        <>
          <div className="flow-heading">
            <span className="round-icon">
              <Users />
            </span>
            <p className="eyebrow">TWO PEOPLE. EQUAL SAY.</p>
            <h2>
              A promise starts
              <br />
              with both of you.
            </h2>
            <p>Choose the language each person is most comfortable speaking.</p>
          </div>
          <div className="two-col">
            {roles.map((role) => (
              <fieldset
                className="card person-fieldset"
                key={role}
                disabled={Boolean(allowedRole && role !== allowedRole)}
              >
                <span className={`avatar ${role}`}>
                  {role === "employer" ? "E" : "W"}
                </span>
                <h3>
                  {role === "worker"
                    ? "The person doing the work"
                    : "The person hiring"}
                </h3>
                <label>
                  Language
                  <select
                    value={d.people[role].language}
                    onChange={(e) =>
                      set({
                        people: {
                          ...d.people,
                          [role]: {
                            ...d.people[role],
                            language: e.target.value,
                          },
                        },
                        consents: { ...d.consents, [role]: "" },
                      } as Partial<Draft>)
                    }
                  >
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.native} · {l.name}
                      </option>
                    ))}
                  </select>
                </label>
                <Listen
                  text={t(
                    d.people[role].language,
                    "We will record your words so both of you can listen later. Audio stays on this device. Speech recognition may send audio to your speech provider. Do you agree?",
                    "आपकी बात रिकॉर्ड होगी ताकि आप दोनों बाद में सुन सकें। रिकॉर्डिंग इस फ़ोन पर रहेगी। आवाज़ पहचानने के लिए सेवा को भेजी जा सकती है। क्या आप सहमत हैं?",
                    "ನಿಮ್ಮ ಮಾತನ್ನು ದಾಖಲಿಸುತ್ತೇವೆ. ನಂತರ ಇಬ್ಬರೂ ಕೇಳಬಹುದು. ಧ್ವನಿ ಈ ಸಾಧನದಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಧ್ವನಿ ಗುರುತಿಸಲು ಸೇವೆಗೆ ಕಳುಹಿಸಬಹುದು. ನಿಮಗೆ ಒಪ್ಪಿಗೆಯೇ?",
                  )}
                  lang={d.people[role].language}
                  label="Hear recording consent"
                />
                <p className="muted">
                  Audio stays on this device. Recognition may process speech
                  through your browser provider, or Sarvam if configured.
                  Nothing records until both consent.
                </p>
                <button
                  className={`btn full ${d.consents[role] ? "success" : "secondary"}`}
                  onClick={() =>
                    set({
                      consents: {
                        ...d.consents,
                        [role]: d.consents[role] ? "" : now(),
                      },
                    })
                  }
                  aria-pressed={Boolean(d.consents[role])}
                >
                  {d.consents[role] ? (
                    <Check size={19} />
                  ) : (
                    <ShieldCheck size={19} />
                  )}{" "}
                  {d.consents[role] ? "Consent given" : "I agree to recording"}
                </button>
              </fieldset>
            ))}
          </div>
          <div className="flow-bottom">
            <p>
              <ShieldCheck size={16} />A shared memory, not a legal contract.
            </p>
            <button
              className="btn primary"
              disabled={!d.consents.worker || !d.consents.employer}
              onClick={() => set({ step: 1 })}
            >
              Meet each other
              <ArrowRight size={18} />
            </button>
          </div>
        </>
      )}
      {d.step === 1 && (
        <>
          <div className="flow-heading">
            <p className="eyebrow">LET’S GET YOUR NAMES RIGHT</p>
            <h2>Every voice has a name.</h2>
            <p>Say it, hear it back, and correct anything we missed.</p>
          </div>
          <div className="two-col">
            {roles.map((role) => (
              <fieldset
                className="card person-fieldset"
                key={role}
                disabled={Boolean(allowedRole && role !== allowedRole)}
              >
                <h3>{role === "worker" ? "Worker" : "Employer"}</h3>
                <VoiceInput
                  lang={d.people[role].language}
                  label="Say your name"
                  audioKey={`${d.id}/name/${role}`}
                  onText={(name) =>
                    set({
                      people: {
                        ...d.people,
                        [role]: { ...d.people[role], name: name.slice(0, 100) },
                      },
                    })
                  }
                />
                <label>
                  Name
                  <input
                    value={d.people[role].name}
                    maxLength={100}
                    onChange={(e) =>
                      set({
                        people: {
                          ...d.people,
                          [role]: { ...d.people[role], name: e.target.value },
                        },
                      })
                    }
                  />
                </label>
                <Listen
                  text={d.people[role].name}
                  lang={d.people[role].language}
                  label="Hear the name"
                />
              </fieldset>
            ))}
          </div>
          <div className="flow-bottom">
            <p>Check spelling together. Names are never auto-corrected.</p>
            <button
              className="btn primary"
              disabled={
                !d.people.worker.name.trim() || !d.people.employer.name.trim()
              }
              onClick={() =>
                set({ step: d.sourceId ? 3 : 2, role: "employer", index: 0 })
              }
            >
              {d.sourceId ? "Review changed terms" : "Speak the deal"}
              <ArrowRight size={18} />
            </button>
          </div>
        </>
      )}
      {d.step === 2 && (
        <>
          <div className="flow-heading">
            <p className="eyebrow">IN YOUR OWN WORDS</p>
            <h2>
              Say the deal.
              <br />
              We’ll hold the details.
            </h2>
            <p>
              Talk about the work, pay, hours, leave, and payday. Then pass the
              phone.
            </p>
          </div>
          <div className="speaker-tabs">
            {roles.map((role) => (
              <button
                key={role}
                className={d.role === role ? "active" : ""}
                disabled={Boolean(allowedRole && role !== allowedRole)}
                onClick={() => set({ role })}
              >
                <span className={`avatar small ${role}`}>
                  {d.people[role].name[0]}
                </span>
                {d.people[role].name}
                <small>
                  {
                    languages.find((l) => l.code === d.people[role].language)
                      ?.name
                  }
                </small>
              </button>
            ))}
          </div>
          <section className="card">
            {allowedRole && (
              <label className="agent-ai-consent">
                <input
                  type="checkbox"
                  checked={aiConsent}
                  onChange={(e) => setAiConsent(e.target.checked)}
                />{" "}
                Use AI to extract proposed terms · sends this transcript to the
                configured provider; both people still review every term
              </label>
            )}
            <VoiceInput
              key={d.role}
              lang={lang}
              audioKey={`${d.id}/deal/${d.role}`}
              onText={(text) => void extract(text)}
              label={`${person.name}, tell us your understanding`}
              hint="One person at a time · up to 30 seconds"
            />
            {busy && <p role="status">Picking out the details…</p>}
            {d.transcripts[d.role] && (
              <blockquote>{d.transcripts[d.role]}</blockquote>
            )}
            <div className="inline-actions">
              <button
                className="text-button"
                onClick={() => setSample(!sample)}
              >
                Try a sample deal
              </button>
              {sample && (
                <button
                  className="btn secondary"
                  onClick={() =>
                    void extract(
                      "Cooking and cleaning Monday to Saturday from 7 to 10, salary 6000 per month, Sunday off, 2 paid leaves, deduct 200, extra work 150, payday 5, starting 2026-03-01",
                    )
                  }
                >
                  Use sample · employer says 2 leaves
                </button>
              )}
              {sample && (
                <button
                  className="btn secondary"
                  onClick={() => {
                    set({
                      role: "worker",
                      heard: {
                        ...d.heard,
                        worker: { ...d.heard.worker, paid_leaves_per_month: 4 },
                      },
                      transcripts: {
                        ...d.transcripts,
                        worker: "I understood 4 paid leaves.",
                      },
                    });
                    setMessage(
                      "Sample mismatch added: worker understood 4 paid leaves.",
                    );
                  }}
                >
                  Add sample worker’s 4 leaves
                </button>
              )}
            </div>
          </section>
          <section className="card">
            <div className="section-title">
              <h3>What we heard</h3>
              <span className="badge neutral">
                {populated.length} terms · unconfirmed
              </span>
            </div>
            <div className="term-preview">
              {termKeys.map((k) => (
                <div key={k}>
                  <span>{labels[k]}</span>
                  <strong className={d.terms[k] === null ? "muted" : ""}>
                    {displayTerm(k, d.terms[k])}
                  </strong>
                </div>
              ))}
            </div>
            <details>
              <summary>Add a term that was missed</summary>
              <div className="inline-form">
                <label>
                  Term
                  <select
                    value={chosen}
                    onChange={(e) => setChosen(e.target.value as TermKey)}
                  >
                    {termKeys.map((k) => (
                      <option key={k} value={k}>
                        {labels[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  What was agreed
                  <input
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    placeholder={
                      numericKeys.includes(chosen)
                        ? "Number only"
                        : "Exact value"
                    }
                  />
                </label>
                <button className="btn secondary" onClick={manualTerm}>
                  <Plus size={18} />
                  Add term
                </button>
              </div>
            </details>
          </section>
          {!validTerms(d.terms) && (
            <p className="notice danger" role="alert">
              One extracted term has an invalid format. Correct times as HH:MM,
              dates as YYYY-MM-DD, payday as 1–31, and weekly off as an English
              weekday.
            </p>
          )}
          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
          <div className="flow-bottom">
            <p>Nothing is agreed until both people confirm.</p>
            <button
              className="btn primary"
              disabled={!populated.length || busy || !validTerms(d.terms)}
              onClick={() => set({ step: 3, index: 0, role: "employer" })}
            >
              Hear it back
              <ArrowRight size={18} />
            </button>
          </div>
        </>
      )}
      {d.step === 3 && (
        <>
          <div className="flow-heading">
            <p className="eyebrow">
              {allConfirmed(d.terms, d.confirmations)
                ? "ALL TERMS CONFIRMED"
                : "ONE TERM. TWO VOICES."}
            </p>
            <h2>
              {mismatch
                ? "One thing sounds different."
                : `${person.name}, is this right?`}
            </h2>
            <p>
              {mismatch
                ? "Neither person is wrong. Let’s find the same understanding."
                : `Hear this in ${languages.find((l) => l.code === lang)?.name}, then give your own answer.`}
            </p>
          </div>
          <div className="review-layout">
            <aside className="review-nav">
              {populated.map((k, i) => (
                <button
                  className={key === k ? "active" : ""}
                  key={k}
                  onClick={() => {
                    set({ index: i });
                    setCustom("");
                    setMessage("");
                  }}
                >
                  <span>
                    {d.confirmations.worker[k] &&
                    d.confirmations.employer[k] ? (
                      <Check size={16} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  {labels[k]}
                </button>
              ))}
            </aside>
            <section
              className={`card term-focus ${mismatch ? "mismatch" : ""}`}
            >
              <div className="section-title">
                <span className={`badge ${mismatch ? "amber" : "neutral"}`}>
                  {mismatch ? (
                    <AlertTriangle size={14} />
                  ) : (
                    <Volume2 size={14} />
                  )}{" "}
                  {mismatch
                    ? "Different understandings"
                    : `Term ${d.index + 1} of ${populated.length}`}
                </span>
                <span className="muted">{person.name}’s turn</span>
              </div>
              <h3>{labels[key]}</h3>
              <details className="notice">
                <summary>Review the original words</summary>
                <p>
                  These are the complete speaking turns, not verified quotations
                  for this individual term. Check the proposed value before
                  approving.
                </p>
                {roles.map((role) => (
                  <div key={role}>
                    <strong>{d.people[role].name}</strong>
                    <blockquote>
                      {d.transcripts[role] ||
                        "No transcript recorded. This value may have been entered manually."}
                    </blockquote>
                  </div>
                ))}
              </details>
              {mismatch ? (
                <>
                  <div className="mismatch-values">
                    <div>
                      <small>{d.people.employer.name} heard</small>
                      <strong>{displayTerm(key, d.terms[key])}</strong>
                    </div>
                    <span>≠</span>
                    <div>
                      <small>{d.people.worker.name} heard</small>
                      <strong>{displayTerm(key, heard)}</strong>
                    </div>
                  </div>
                  <Listen
                    lang={lang}
                    text={t(
                      lang,
                      `You understood different ${labels[key]}. Please agree a value together.`,
                      `आप दोनों की समझ अलग है। कृपया साथ में तय करें।`,
                      `ನೀವು ಬೇರೆ ಬೇರೆ ಅರ್ಥ ಮಾಡಿಕೊಂಡಿದ್ದೀರಿ. ಇಬ್ಬರೂ ಸೇರಿ ನಿರ್ಧರಿಸಿ.`,
                    )}
                    label="Hear the difference"
                  />
                  <p>
                    Propose a shared value, then each person confirms it
                    separately.
                  </p>
                  <div className="inline-actions">
                    <button
                      className="btn secondary"
                      onClick={() => resolve(d.terms[key])}
                    >
                      Use {displayTerm(key, d.terms[key])}
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() => resolve(heard)}
                    >
                      Use {displayTerm(key, heard)}
                    </button>
                    {key === "paid_leaves_per_month" && (
                      <button
                        className="btn primary"
                        onClick={() => resolve(3)}
                      >
                        Agree on 3 leaves
                      </button>
                    )}
                  </div>
                  <label>
                    Another value
                    <input
                      value={custom}
                      onChange={(e) => setCustom(e.target.value)}
                      placeholder="Say or type the shared value"
                    />
                  </label>
                  <button
                    className="btn secondary"
                    disabled={!custom.trim()}
                    onClick={() =>
                      resolve(
                        numericKeys.includes(key)
                          ? Number(custom)
                          : key === "tasks"
                            ? custom.split(",")
                            : custom,
                      )
                    }
                  >
                    Propose value
                  </button>
                  <VoiceInput
                    lang={lang}
                    onText={(text) => {
                      const num = Number(text.match(/\d+/)?.[0]);
                      if (numericKeys.includes(key) && Number.isFinite(num))
                        resolve(num);
                      else setCustom(text);
                    }}
                    label="Say the shared value"
                  />
                </>
              ) : (
                <>
                  <div className="term-big">
                    {displayTerm(key, d.terms[key])}
                  </div>
                  <p className="native-line">{readTerm(key, d.terms, lang)}</p>
                  <Listen
                    lang={lang}
                    text={readTerm(key, d.terms, lang)}
                    label="Read this to me"
                  />
                  <div className="confirmation-pair">
                    {roles.map((role) => (
                      <span
                        key={role}
                        className={
                          d.confirmations[role][key] ? "confirmed" : ""
                        }
                      >
                        <span className={`avatar tiny ${role}`}>
                          {d.people[role].name[0]}
                        </span>
                        {d.people[role].name}
                        {d.confirmations[role][key] ? (
                          <Check size={16} />
                        ) : (
                          <small>Waiting</small>
                        )}
                      </span>
                    ))}
                  </div>
                  <VoiceInput
                    lang={lang}
                    onText={(text) => response(text)}
                    audioKey={`${d.id}/term/${key}/${d.role}`}
                    label="Say haan / sari, or nahi / illa"
                  />
                  <div className="equal-actions">
                    <button
                      className="btn secondary"
                      onClick={() => {
                        setCustom(String(d.terms[key]));
                        setMessage(
                          "Edit the value below. Both approvals will be cleared.",
                        );
                      }}
                    >
                      No, change this term
                    </button>
                    <button className="btn primary" onClick={confirm}>
                      <Check size={18} />
                      Yes, this is right
                    </button>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => {
                      const next = changeTerm(
                        d.terms,
                        d.confirmations,
                        key,
                        null,
                      );
                      set({
                        ...next,
                        heard: {
                          employer: { ...d.heard.employer, [key]: null },
                          worker: { ...d.heard.worker, [key]: null },
                        },
                        index: 0,
                      });
                      setMessage(
                        "Marked not agreed. No value will be assumed.",
                      );
                    }}
                  >
                    This term was not agreed
                  </button>
                  <details open={Boolean(custom)}>
                    <summary>Change this term</summary>
                    <label>
                      New value
                      <input
                        value={custom}
                        onChange={(e) => setCustom(e.target.value)}
                      />
                    </label>
                    <button
                      className="btn secondary"
                      disabled={!custom.trim()}
                      onClick={() =>
                        resolve(
                          numericKeys.includes(key)
                            ? Number(custom)
                            : key === "tasks"
                              ? custom.split(",")
                              : custom,
                        )
                      }
                    >
                      Update & read back to both
                    </button>
                  </details>
                </>
              )}
              {message && (
                <p className="notice" role="status">
                  {message}
                </p>
              )}
              <button
                className="text-button"
                disabled={Boolean(allowedRole)}
                onClick={() =>
                  set({ role: d.role === "worker" ? "employer" : "worker" })
                }
              >
                Pass phone to{" "}
                {d.people[d.role === "worker" ? "employer" : "worker"].name}
                <ArrowRight size={16} />
              </button>
            </section>
          </div>
          {allConfirmed(d.terms, d.confirmations) && (
            <div className="flow-bottom">
              <p>
                <Check size={16} />
                Both people confirmed every term.
              </p>
              <button className="btn primary" onClick={() => set({ step: 4 })}>
                Final promise
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </>
      )}
      {d.step === 4 && (
        <>
          <div className="flow-heading">
            <span className="round-icon">
              <ShieldCheck />
            </span>
            <p className="eyebrow">YOUR WORD, KEPT.</p>
            <h2>
              One last “haan”.
              <br />
              From each of you.
            </h2>
            <p>
              Hear the complete promise. Say yes only when every detail feels
              right.
            </p>
          </div>
          {d.sourceId && (
            <section className="card">
              <label>
                Changes apply from work month
                <input
                  type="month"
                  min={new Date().toLocaleDateString("en-CA").slice(0, 7)}
                  value={d.effectiveFrom?.slice(0, 7) ?? ""}
                  onChange={(e) =>
                    set({
                      effectiveFrom: e.target.value
                        ? `${e.target.value}-01`
                        : undefined,
                      final: { worker: "", employer: "" },
                    })
                  }
                />
              </label>
              <p>
                Monthly calculations use this version from the selected month.
                Earlier months keep the earlier version. Both final approvals
                reset when this date changes.
              </p>
            </section>
          )}
          <div className="two-col">
            {roles.map((role) => (
              <fieldset
                className="card person-fieldset"
                key={role}
                disabled={Boolean(allowedRole && role !== allowedRole)}
              >
                <span className={`avatar ${role}`}>
                  {d.people[role].name[0]}
                </span>
                <h3>{d.people[role].name}</h3>
                <Listen
                  text={`${d.effectiveFrom ? `Effective ${d.effectiveFrom}. ` : ""}${summary(d.terms, d.people[role].language)}`}
                  lang={d.people[role].language}
                  label="Hear the full promise"
                />
                <div className="compact-terms">
                  {populated.map((k) => (
                    <p key={k}>
                      <span>{labels[k]}</span>
                      <strong>{displayTerm(k, d.terms[k])}</strong>
                    </p>
                  ))}
                </div>
                {d.sourceId && (
                  <p>
                    Changes effective:{" "}
                    {d.effectiveFrom ?? "Choose a month above"}
                  </p>
                )}
                {d.final[role] ? (
                  <div className="notice positive">
                    <Check size={18} />
                    Final confirmation saved
                  </div>
                ) : (
                  <>
                    <VoiceInput
                      lang={d.people[role].language}
                      audioKey={`${d.id}/final/${role}`}
                      onText={(text) => {
                        if (/\b(no|nahi|illa)\b|नहीं|ಇಲ್ಲ/i.test(text)) {
                          set({
                            step: 3,
                            role,
                            index: 0,
                            final: { worker: "", employer: "" },
                          });
                        } else if (
                          /\b(yes|haan|sari|agree|okay)\b|हाँ|ಹೌದು|ಸರಿ/i.test(text)
                        )
                          set({ final: { ...d.final, [role]: now() } });
                        else
                          setMessage(
                            "Say yes / haan / sari, or use the buttons.",
                          );
                      }}
                      label="Record your final haan"
                    />
                    <div className="equal-actions">
                      <button
                        className="btn secondary"
                        onClick={() =>
                          set({
                            step: 3,
                            role,
                            index: 0,
                            final: { worker: "", employer: "" },
                          })
                        }
                      >
                        No, change a term
                      </button>
                      <button
                        className="btn primary"
                        onClick={() =>
                          set({ final: { ...d.final, [role]: now() } })
                        }
                      >
                        <Check size={16} />I agree
                      </button>
                    </div>
                  </>
                )}
              </fieldset>
            ))}
          </div>
          {message && <p className="notice">{message}</p>}
          <div className="flow-bottom">
            <p>
              <LockKeyhole size={16} />
              Saved versions cannot be edited.
            </p>
            <button
              className="btn primary"
              disabled={
                !allConfirmed(d.terms, d.confirmations) ||
                !d.final.worker ||
                !d.final.employer ||
                Boolean(d.sourceId && !d.effectiveFrom)
              }
              onClick={onSave}
            >
              Keep our promise
              <ShieldCheck size={18} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
