import { useEffect, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Check,
  CheckCheck,
  CircleAlert,
  Ear,
  Github,
  History,
  Languages,
  Loader2,
  Lock,
  Mic,
  PlayCircle,
  Receipt,
  Scale,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useAuth, demoAccounts } from "../auth/AuthProvider";
import "./landing.css";

const SOURCE = "https://github.com/nilaysrivastava/zubaan";

// "Your word" in the languages Zubaan is built around.
const yourWord = [
  { text: "ನಿಮ್ಮ ಮಾತು", lang: "kn" },
  { text: "आपकी ज़ुबान", lang: "hi" },
  { text: "আপনার কথা", lang: "bn" },
  { text: "ଆପଣଙ୍କ କଥା", lang: "or" },
  { text: "உங்கள் வார்த்தை", lang: "ta" },
  { text: "Your word", lang: "en" },
];

/** Cycles the hero card through the signature moment: heard, mismatch, agreed. */
function useStage(count: number, ms: number) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStage(count - 1);
      return;
    }
    const t = window.setInterval(() => setStage((s) => (s + 1) % count), ms);
    return () => window.clearInterval(t);
  }, [count, ms]);
  return stage;
}

function Wave({ bars = 18 }: { bars?: number }) {
  return (
    <span className="lp-wave" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <i key={i} style={{ animationDelay: `${(i % 9) * 0.11}s` }} />
      ))}
    </span>
  );
}

function PromiseCard() {
  const stage = useStage(3, 2600);
  const leave =
    stage === 0 ? null : stage === 1 ? "mismatch" : ("agreed" as const);
  return (
    <div
      className="lp-promise"
      aria-label="Example promise between Kamla and Mrs Sharma"
    >
      <div className="lp-promise-head">
        <span className="lp-chip">Promise · v1</span>
        <span className={`lp-status ${stage === 2 ? "ok" : "wait"}`}>
          {stage === 2 ? (
            <>
              <CheckCheck size={14} /> Both said “haan”
            </>
          ) : (
            <>
              <Ear size={14} /> Listening to both
            </>
          )}
        </span>
      </div>
      <dl className="lp-terms">
        <div>
          <dt>Monthly pay</dt>
          <dd>₹6,000</dd>
        </div>
        <div>
          <dt>Hours</dt>
          <dd>7:00 – 10:00</dd>
        </div>
        <div>
          <dt>Weekly off</dt>
          <dd>Sunday</dd>
        </div>
        <div className={`lp-leave ${leave ?? ""}`}>
          <dt>Paid leave / month</dt>
          <dd>
            {leave === "mismatch" ? (
              <span className="lp-split">
                <span>
                  <small>Mrs Sharma</small>2
                </span>
                <span className="lp-vs">≠</span>
                <span>
                  <small>Kamla</small>4
                </span>
              </span>
            ) : leave === "agreed" ? (
              <span className="lp-agreed">
                3 <Check size={16} />
              </span>
            ) : (
              "…"
            )}
          </dd>
        </div>
      </dl>
      <p className="lp-promise-foot" aria-live="polite">
        {stage === 0 && "Both people say the deal in their own language."}
        {stage === 1 &&
          "Zubaan heard two different numbers. It asks both, it never picks."}
        {stage === 2 &&
          "Read back to each person. Saved only when both confirm."}
      </p>
    </div>
  );
}

export default function Landing({ onSignIn }: { onSignIn: () => void }) {
  const auth = useAuth();
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");

  async function demo(role: "worker" | "employer") {
    const account = demoAccounts.find((a) => a.role === role);
    if (!account) return;
    setBusy(role);
    setError("");
    try {
      await auth.login(account.email, account.password);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The demo could not open.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="lp">
      <a className="skip" href="#lp-main">
        Skip to content
      </a>
      <header className="lp-nav">
        <a className="lp-brand" href="#top" aria-label="Zubaan home">
          <span className="lp-logo">
            <AudioLines size={20} />
          </span>
          zubaan.
        </a>
        <nav aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#trust">Fairness</a>
          <a href="#payday">Payday</a>
        </nav>
        <div className="lp-nav-cta">
          <button className="lp-link" onClick={onSignIn}>
            Sign in
          </button>
          <button className="lp-btn small" onClick={() => void demo("worker")}>
            Try the demo
          </button>
        </div>
      </header>

      <main id="lp-main">
        <section className="lp-hero" id="top">
          <div className="lp-glow" aria-hidden="true" />
          <div className="lp-hero-copy">
            <p className="lp-eyebrow">
              <span className="lp-dot" /> Voice-first · two languages · equal
              say
            </p>
            <h1>
              A spoken promise,
              <br />
              <em>kept.</em>
            </h1>
            <p className="lp-lede">
              Domestic work in India is agreed out loud, at the door, often in
              two languages. Zubaan lets a worker and her employer say the deal
              in their own words, catches where they understood it differently,
              and keeps one promise both of them can replay.
            </p>
            <div className="lp-cta">
              <button
                className="lp-btn"
                disabled={!!busy}
                onClick={() => void demo("worker")}
              >
                {busy === "worker" ? (
                  <Loader2 className="spin" size={18} />
                ) : (
                  <PlayCircle size={18} />
                )}
                Try as Kamla, the worker
              </button>
              <button
                className="lp-btn ghost"
                disabled={!!busy}
                onClick={() => void demo("employer")}
              >
                {busy === "employer" ? (
                  <Loader2 className="spin" size={18} />
                ) : (
                  <ArrowRight size={18} />
                )}
                Try as Mrs Sharma
              </button>
            </div>
            <p className="lp-fine">
              Opens a fictional demo instantly. No sign-up, no microphone until
              you tap it.
            </p>
            {error && (
              <p className="lp-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="lp-stage" aria-hidden="false">
            <div className="lp-voice left">
              <span className="lp-avatar sharma">S</span>
              <div>
                <small>Mrs Sharma · हिन्दी</small>
                <p>
                  “Kamla ji subah 7 se 10, ₹6,000 mahina, Sunday chhutti, do
                  paid leave.”
                </p>
                <Wave />
              </div>
            </div>
            <PromiseCard />
            <div className="lp-voice right">
              <span className="lp-avatar kamla">K</span>
              <div>
                <small>Kamla · ಕನ್ನಡ</small>
                <p>
                  “Tingala sambala aaru saavira, bhanuvara raje, naalku raje.”
                </p>
                <Wave />
              </div>
            </div>
          </div>
        </section>

        <div className="lp-marquee" aria-label="'Your word' in six languages">
          <div className="lp-marquee-track">
            {[...yourWord, ...yourWord, ...yourWord].map((w, i) => (
              <span key={i} lang={w.lang}>
                {w.text}
              </span>
            ))}
          </div>
        </div>

        <section className="lp-section lp-problem">
          <p className="lp-eyebrow dark">The problem</p>
          <h2>
            Agreed at the door.
            <br />
            <em>Disputed on payday.</em>
          </h2>
          <div className="lp-cards three">
            <article>
              <Mic size={22} />
              <h3>Nothing is written</h3>
              <p>
                Pay, hours, tasks and leave are settled in a two-minute
                conversation. The terms live only in two memories.
              </p>
            </article>
            <article>
              <Languages size={22} />
              <h3>Two languages, two deals</h3>
              <p>
                She hears Kannada, he speaks Hindi. Both leave sure of the deal,
                and sometimes they genuinely remember different ones.
              </p>
            </article>
            <article>
              <Scale size={22} />
              <h3>Word against word</h3>
              <p>
                When pay is cut for “too many leaves”, there is no record. The
                person with less power usually loses.
              </p>
            </article>
          </div>
        </section>

        <section className="lp-section" id="how">
          <p className="lp-eyebrow dark">How it works</p>
          <h2>
            Four steps, <em>all by voice.</em>
          </h2>
          <ol className="lp-steps">
            <li>
              <span className="lp-num">01</span>
              <h3>Both people speak</h3>
              <p>
                Each says the deal in their own language and mix of words, with
                separate consent first. No forms, no typing.
              </p>
            </li>
            <li>
              <span className="lp-num">02</span>
              <h3>Zubaan finds the gaps</h3>
              <p>
                It compares both versions term by term. “Two paid leaves” vs
                “four” becomes one clear question for both, never a silent pick.
              </p>
            </li>
            <li>
              <span className="lp-num">03</span>
              <h3>Every number read back</h3>
              <p>
                Salary, days, hours and leave are spoken back to each person.
                Nothing is saved until both say “haan”.
              </p>
            </li>
            <li>
              <span className="lp-num">04</span>
              <h3>A promise both can replay</h3>
              <p>
                A versioned receipt with both confirmations. Leaves, extra work
                and payday are logged against it, by voice.
              </p>
            </li>
          </ol>
        </section>

        <section className="lp-section lp-dark" id="payday">
          <div className="lp-split-grid">
            <div>
              <p className="lp-eyebrow">Explainable payday</p>
              <h2>
                Pay you can <em>hear</em>, line by line.
              </h2>
              <p className="lp-lede light">
                Only confirmed terms and confirmed entries count. A disputed day
                stays visible but never quietly cuts pay. The arithmetic is
                ordinary code, never the AI.
              </p>
              <ul className="lp-ticks">
                <li>
                  <Check size={16} /> No agreed rule, no deduction
                </li>
                <li>
                  <Check size={16} /> Weekly offs never counted as leave
                </li>
                <li>
                  <Check size={16} /> Partial payments keep a balance
                </li>
              </ul>
            </div>
            <div
              className="lp-slip"
              aria-label="Example payday breakdown for March"
            >
              <div className="lp-slip-head">
                <span>
                  <Wallet size={16} /> March · Kamla
                </span>
                <span className="lp-chip light">Demo data</span>
              </div>
              <div className="lp-row">
                <span>Monthly pay</span>
                <b>₹6,000</b>
              </div>
              <div className="lp-row minus">
                <span>1 leave beyond 3 paid</span>
                <b>− ₹200</b>
              </div>
              <div className="lp-row">
                <span>Confirmed extra work</span>
                <b>₹0</b>
              </div>
              <div className="lp-row disputed">
                <span>
                  <CircleAlert size={14} /> Disputed extra day, not counted
                </span>
                <b>₹150</b>
              </div>
              <div className="lp-row total">
                <span>Confirmed amount due</span>
                <b>₹5,800</b>
              </div>
              <div className="lp-row note">
                <span>Kamla: “kam mila, paanch hazaar”</span>
                <b>₹800 open</b>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section" id="trust">
          <p className="lp-eyebrow dark">Built to be fair</p>
          <h2>
            A neutral witness, <em>not a judge.</em>
          </h2>
          <div className="lp-cards">
            <article>
              <Scale size={22} />
              <h3>Never picks a winner</h3>
              <p>
                Different understandings are shown side by side and resolved
                together.
              </p>
            </article>
            <article>
              <CircleAlert size={22} />
              <h3>Disputed is not deducted</h3>
              <p>
                An entry the other person rejects is kept, flagged, and left out
                of pay.
              </p>
            </article>
            <article>
              <History size={22} />
              <h3>Versions, never overwrites</h3>
              <p>
                Any change needs both approvals again. Old promises stay
                replayable.
              </p>
            </article>
            <article>
              <Receipt size={22} />
              <h3>Her own copy</h3>
              <p>
                Each person has independent access to the receipt and its
                history.
              </p>
            </article>
            <article>
              <Lock size={22} />
              <h3>Consent first</h3>
              <p>
                Separate consent, push-to-talk only, and either person can
                decline or exit.
              </p>
            </article>
            <article>
              <ShieldCheck size={22} />
              <h3>AI reads, code decides</h3>
              <p>
                Language models interpret speech. Approvals and money use plain,
                tested rules.
              </p>
            </article>
          </div>
        </section>

        <section className="lp-final">
          <h2>
            Hear both sides of <em>one promise.</em>
          </h2>
          <p>
            Try the fictional demo as the worker or the employer. It takes a
            minute.
          </p>
          <div className="lp-cta center">
            <button
              className="lp-btn"
              disabled={!!busy}
              onClick={() => void demo("worker")}
            >
              <PlayCircle size={18} /> Try as Kamla
            </button>
            <button
              className="lp-btn ghost dark"
              disabled={!!busy}
              onClick={() => void demo("employer")}
            >
              Try as Mrs Sharma
            </button>
            <button className="lp-link" onClick={onSignIn}>
              Sign in or create an account <ArrowRight size={16} />
            </button>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <span>
          <AudioLines size={16} /> zubaan. A shared record of understanding, not
          a legal contract.
        </span>
        <span>
          Built for “India Runs on Voice”, Scaler × Wispr Flow ·{" "}
          <a href={SOURCE} target="_blank" rel="noreferrer">
            <Github size={14} /> Source
          </a>
        </span>
      </footer>
    </div>
  );
}
