import { useState } from "react";
import {
  AudioLines,
  ShieldCheck,
  Eye,
  EyeOff,
  Check,
  Mic,
  Languages,
  ArrowRight,
  Users,
  LockKeyhole,
  Mail,
  Loader2,
  PlayCircle,
} from "lucide-react";
import { useAuth, demoAccounts } from "./AuthProvider";
import { languages } from "../lib/language";
import { type Role, type Lang } from "../lib/types";
export default function AuthScreen() {
  const auth = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [role, setRole] = useState<Role>("worker"),
    [language, setLanguage] = useState<Lang>("en-IN"),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (
      mode === "signup" &&
      (password.length < 12 ||
        !/[a-z]/.test(password) ||
        !/[A-Z]/.test(password) ||
        !/[0-9]/.test(password))
    ) {
      setError(
        "Use at least 12 characters with uppercase, lowercase, and a number.",
      );
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") await auth.login(email, password);
      else setMessage(await auth.signup(name, email, password, role, language));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-story">
        <a className="brand auth-brand" href="/" aria-label="Zubaan home">
          <span className="brand-mark">
            <AudioLines size={24} />
          </span>
          <span>zubaan.</span>
        </a>
        <div className="auth-story-content">
          <span className="auth-kicker">TWO VOICES. EQUAL SAY.</span>
          <h1>
            A promise
            <br />
            means more
            <br />
            when you both
            <br />
            <em>understand it.</em>
          </h1>
          <p>
            Say the work. Hear the details.
            <br />
            Keep the same promise, in your own language.
          </p>
          <div className="auth-voice-art" aria-hidden>
            <div>
              <span className="avatar worker">K</span>
              <span>
                Kamla<small>ಕನ್ನಡ</small>
              </span>
              <Check size={17} />
            </div>
            <div className="voice-thread">
              {Array.from({ length: 23 }, (_, i) => (
                <i
                  key={i}
                  style={{ height: 8 + Math.abs(Math.sin(i * 0.8)) * 30 }}
                />
              ))}
            </div>
            <div>
              <span className="avatar employer">S</span>
              <span>
                Mrs Sharma<small>हिन्दी</small>
              </span>
              <Check size={17} />
            </div>
          </div>
        </div>
        <div className="auth-story-footer">
          <ShieldCheck size={17} />A shared memory. A little more trust.
        </div>
      </section>
      <section className="auth-main">
        <div className="auth-mobile-logo">
          <AudioLines />
          zubaan.
        </div>
        <div className="auth-top-note">
          <span className="status-dot" />
          Built for the way India makes a promise
        </div>
        <div className="auth-form-wrap">
          <section className="demo-first" aria-labelledby="demo-first-title">
            <span className="eyebrow">
              <PlayCircle size={14} />
              NO SIGN-UP · TRY IT IN 10 SECONDS
            </span>
            <h2 id="demo-first-title">
              Just speak. <span lang="hi">हिन्दी</span>,{" "}
              <span lang="kn">ಕನ್ನಡ</span>, <span lang="ta">தமிழ்</span>,{" "}
              <span lang="te">తెలుగు</span> or English.
            </h2>
            <p>
              Pick a side of a fictional household agreement and talk to
              Zubaan. Try “kal main nahi aaungi” or “मार्च की तनख्वाह बताओ”.
            </p>
            <div className="demo-first-actions">
              {demoAccounts.map((a) => (
                <button
                  key={a.email}
                  disabled={busy}
                  className={`demo-first-btn ${a.role}`}
                  onClick={() => {
                    setError("");
                    void auth
                      .login(a.email, a.password)
                      .catch((e) => setError(e.message));
                  }}
                >
                  <span className={`avatar small ${a.role}`}>{a.name[0]}</span>
                  <span>
                    <strong>Talk as {a.name}</strong>
                    <small>
                      {a.role === "worker" ? "Worker" : "Employer"} ·{" "}
                      {languages.find((l) => l.code === a.language)?.native}
                    </small>
                  </span>
                  <Mic size={20} />
                </button>
              ))}
            </div>
            <details className="demo-credentials">
              <summary>Demo usernames and password</summary>
              {demoAccounts.map((a) => (
                <p key={a.email}>
                  {a.name}: <code>{a.email}</code> / <code>{a.password}</code>
                </p>
              ))}
            </details>
          </section>
          <div className="auth-divider">
            <span>Have a private account?</span>
          </div>
          <h2 className="auth-signin-title">
            {mode === "login"
              ? "Sign in to your space"
              : "A better beginning, together."}
          </h2>
          <p>
            {mode === "login"
              ? "Your promises, your voice, your peace of mind."
              : "Create your account. Invite your partner. Agree independently."}
          </p>
          <div className="auth-tabs" role="tablist" aria-label="Account action">
            <button
              role="tab"
              disabled={busy}
              aria-selected={mode === "login"}
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setPassword("");
                setVisible(false);
                setError("");
                setMessage("");
              }}
            >
              Sign in
            </button>
            <button
              role="tab"
              disabled={busy}
              aria-selected={mode === "signup"}
              className={mode === "signup" ? "active" : ""}
              onClick={() => {
                setMode("signup");
                setPassword("");
                setVisible(false);
                setError("");
                setMessage("");
              }}
            >
              Create account
            </button>
          </div>
          <form onSubmit={submit}>
            {mode === "signup" && (
              <label>
                Your name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  placeholder="What should we call you?"
                />
              </label>
            )}
            <label>
              Private username
              <div className="input-with-icon">
                <Mail size={18} />
                <input
                  type="text"
                  autoComplete="username"
                  pattern="[a-zA-Z0-9_]{3,40}"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. kamla_bengaluru"
                />
              </div>
            </label>
            {mode === "signup" && (
              <p className="auth-username-note">
                Choose a private username with 3–40 letters, numbers or
                underscores. Keep your password safe: automated recovery is not
                available yet.
              </p>
            )}
            <label>
              Password
              <div className="password-field">
                <input
                  required
                  type={visible ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  minLength={mode === "signup" ? 12 : 1}
                  maxLength={128}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "signup"
                      ? "12+ characters, mixed case and a number"
                      : "Your password"
                  }
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {mode === "signup" && (
              <div className="two-col">
                <label>
                  I’m joining as
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                  >
                    <option value="worker">A person doing the work</option>
                    <option value="employer">A person hiring</option>
                  </select>
                </label>
                <label>
                  My language
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as Lang)}
                  >
                    {languages.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.native}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {error && (
              <p className="notice danger" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="notice positive" role="status">
                {message}
              </p>
            )}
            <button className="btn primary full" disabled={busy}>
              {busy ? (
                <Loader2 className="spin" size={18} />
              ) : (
                <LockKeyhole size={18} />
              )}{" "}
              {busy
                ? "One moment…"
                : mode === "login"
                  ? "Sign in to your space"
                  : "Create my account"}
            </button>
          </form>
          <div className="auth-trust">
            <ShieldCheck size={15} />
            <span>Private records. Equal voices. No payment transfers.</span>
          </div>
          {auth.error && (
            <div className="auth-server-note">
              <p>{auth.error}</p>
              <button className="text-button" onClick={auth.retry}>
                Retry cloud connection
              </button>
            </div>
          )}
        </div>
        <footer>A shared record of understanding. Not a legal contract.</footer>
      </section>
    </div>
  );
}
