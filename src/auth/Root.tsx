import {
  useEffect,
  useState,
  useRef,
  useCallback,
  lazy,
  Suspense,
} from "react";
import AuthProvider, { useAuth } from "./AuthProvider";
import AuthScreen from "./AuthScreen";
import Landing from "../landing/Landing";
import VoiceWorkspace from "../agent/VoiceWorkspace";
import WorkspaceHeader from "../components/WorkspaceHeader";
import type { RecordTarget } from "../lib/navigation";
const App = lazy(() => import("../App"));
const CloudWorkspace = lazy(() => import("../components/CloudWorkspace"));
function Router() {
  const auth = useAuth();
  const [target, setTarget] = useState<RecordTarget | undefined>();
  const [preferencesRequest, setPreferencesRequest] = useState(0);
  const [switching, setSwitching] = useState(false);
  const [navigationError, setNavigationError] = useState("");
  const beforeLeave = useRef<null | (() => Promise<boolean>)>(null);
  const registerLeave = useCallback(
    (callback: (() => Promise<boolean>) | null) => {
      beforeLeave.current = callback;
    },
    [],
  );
  async function talk(settings = false) {
    setSwitching(true);
    setNavigationError("");
    try {
      if (beforeLeave.current && !(await beforeLeave.current())) {
        setNavigationError(
          "Your edits are not synced yet. Reconnect or retry before leaving this record.",
        );
        return;
      }
      setMode("voice");
      if (settings) setPreferencesRequest((n) => n + 1);
    } finally {
      setSwitching(false);
    }
  }
  const [mode, setMode] = useState<"voice" | "records">("voice");
  // Visitors see the landing page first; returning users and "#signin" links skip it.
  const [signingIn, setSigningIn] = useState(
    () =>
      location.hash === "#signin" ||
      sessionStorage.getItem("zubaan-signin") === "1",
  );
  useEffect(() => {
    setMode("voice");
    setTarget(undefined);
    setPreferencesRequest(0);
    setNavigationError("");
  }, [auth.user?.id]);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [auth.user?.id]);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [mode]);
  const shared = new URLSearchParams(location.search).has("receipt");
  if (shared) return <App />;
  if (
    !auth.user &&
    auth.loading &&
    localStorage.getItem("zubaan-private-session") === "1"
  )
    return (
      <div className="records-loading" role="status" aria-busy="true">
        Opening your space…
      </div>
    );
  if (!auth.user && !signingIn)
    return (
      <Landing
        onSignIn={() => {
          sessionStorage.setItem("zubaan-signin", "1");
          setSigningIn(true);
        }}
      />
    );
  if (!auth.user) return <AuthScreen />;
  sessionStorage.setItem("zubaan-storage-scope", auth.user.id);
  return (
    <>
      <div hidden={mode !== "voice"}>
        <VoiceWorkspace
          key={auth.user.id}
          active={mode === "voice"}
          preferencesRequest={preferencesRequest}
          onExplore={(next) => {
            setTarget(next);
            setMode("records");
          }}
        />
      </div>
      {mode === "records" && (
        <div className="connected-records">
          <WorkspaceHeader
            active="records"
            lang={auth.user?.language}
            busy={switching}
            onTalk={() => void talk()}
            onRecords={() => {}}
            onSettings={() => void talk(true)}
          />
          {navigationError && (
            <p className="notice danger" role="alert">
              {navigationError}
            </p>
          )}
          {auth.user.isDemo ? (
            <App key={auth.user.id} initialTarget={target} />
          ) : (
            <CloudWorkspace
              initialTarget={target}
              registerBeforeLeave={registerLeave}
            />
          )}
        </div>
      )}
    </>
  );
}
export default function Root() {
  return (
    <AuthProvider>
      <Suspense
        fallback={
          <div className="records-loading" role="status">
            Opening your records…
          </div>
        }
      >
        <Router />
      </Suspense>
    </AuthProvider>
  );
}
