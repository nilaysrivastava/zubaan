import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { type Role, type Lang } from "../lib/types";
import { api, setCsrfToken } from "../lib/http";
export interface Identity {
  id: string;
  username: string;
  name: string;
  isDemo: boolean;
  role: Role;
  language: Lang;
}
export const demoAccounts = [
  {
    email: "kamla_demo",
    password: "VoiceDemo!2026",
    name: "Kamla",
    role: "worker" as Role,
    language: "kn-IN" as Lang,
  },
  {
    email: "sharma_demo",
    password: "VoiceDemo!2026",
    name: "Mrs Sharma",
    role: "employer" as Role,
    language: "hi-IN" as Lang,
  },
];
interface Auth {
  user: Identity | null;
  loading: boolean;
  cloudReady: boolean;
  error: string;
  login: (username: string, password: string) => Promise<void>;
  signup: (
    name: string,
    username: string,
    password: string,
    role: Role,
    language: Lang,
  ) => Promise<string>;
  signout: () => Promise<void>;
  retry: () => void;
}
const C = createContext<Auth | null>(null);
export const useAuth = () => {
  const c = useContext(C);
  if (!c) throw Error("Missing authentication context");
  return c;
};
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Identity | null>(() => {
      try {
        return JSON.parse(
          sessionStorage.getItem("zubaan-demo-identity") ?? "null",
        );
      } catch {
        return null;
      }
    }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [cloudReady, setCloudReady] = useState(false);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch("/api/config", { signal: AbortSignal.timeout(15000) })
      .then((r) => {
        if (!r.ok) throw Error("UNCONFIGURED");
        return r.json();
      })
      .then(async (config) => {
        if (!alive) return;
        setCloudReady(config.accounts);
        if (!config.accounts)
          setError(
            "Cloud accounts are being connected to persistent storage. The isolated demo is ready to explore.",
          );
        if (!sessionStorage.getItem("zubaan-demo-identity")) {
          try {
            const data = await api<{ user: Identity; csrfToken: string }>(
              "/api/auth/session",
            );
            if (alive && !sessionStorage.getItem("zubaan-demo-identity")) {
              localStorage.setItem("zubaan-private-session", "1");
              setUser(data.user);
              setCsrfToken(data.csrfToken);
            }
          } catch (e) {
            if ((e as Error & { status?: number }).status === 401)
              localStorage.removeItem("zubaan-private-session");
          }
        }
        if (config.accounts) setError("");
      })
      .catch((e) => {
        if (alive)
          setError(
            e.message === "UNCONFIGURED"
              ? "Private cloud accounts are not connected in this deployment yet. The isolated demo is ready to explore."
              : "The free server may be waking up. Demo accounts work immediately; retry cloud connection shortly.",
          );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);
  async function login(username: string, password: string) {
    const demo = demoAccounts.find(
      (a) =>
        a.email === username.toLowerCase().trim() && a.password === password,
    );
    if (demo) {
      const u = {
        id: `demo-${demo.role}`,
        username: demo.email,
        name: demo.name,
        role: demo.role,
        language: demo.language,
        isDemo: true,
      };
      sessionStorage.setItem("zubaan-demo-identity", JSON.stringify(u));
      setCsrfToken("");
      setUser(u);
      return;
    }
    if (username.endsWith("_demo"))
      throw Error("Use the public demo username and password shown below.");
    const result = await api<{ user: Identity; csrfToken: string }>(
      "/api/auth/login",
      { username, password },
    );
    sessionStorage.removeItem("zubaan-demo-identity");
    setCsrfToken(result.csrfToken);
    localStorage.setItem("zubaan-private-session", "1");
    setUser(result.user);
  }
  async function signup(
    name: string,
    username: string,
    password: string,
    role: Role,
    language: Lang,
  ) {
    const result = await api<{ user: Identity; csrfToken: string }>(
      "/api/auth/signup",
      { name, username, password, role, language },
    );
    sessionStorage.removeItem("zubaan-demo-identity");
    setCsrfToken(result.csrfToken);
    localStorage.setItem("zubaan-private-session", "1");
    setUser(result.user);
    return "Your account is ready.";
  }
  async function signout() {
    if (user && !user.isDemo) {
      await api("/api/auth/logout", {});
      localStorage.removeItem(`zubaan-v2:${user.id}`);
      localStorage.removeItem("zubaan-private-session");
    }
    sessionStorage.removeItem("zubaan-demo-identity");
    setCsrfToken("");
    setUser(null);
  }
  return (
    <C.Provider
      value={{
        user,
        loading,
        cloudReady,
        error,
        login,
        signup,
        signout,
        retry: () => setAttempt((n) => n + 1),
      }}
    >
      {children}
    </C.Provider>
  );
}
