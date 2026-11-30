import { useEffect, useState, lazy, Suspense } from "react";
import AuthProvider, { useAuth } from "./AuthProvider";
import AuthScreen from "./AuthScreen";
import VoiceWorkspace from "../agent/VoiceWorkspace";
import { AudioLines } from "lucide-react";
const App = lazy(() => import("../App"));
const CloudWorkspace = lazy(() => import("../components/CloudWorkspace"));
function Router() {
  const auth = useAuth();
  const [mode, setMode] = useState<"voice" | "records">("voice");
  useEffect(() => {
    setMode("voice");
  }, [auth.user?.id]);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [auth.user?.id]);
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
  if (!auth.user) return <AuthScreen />;
  sessionStorage.setItem("zubaan-storage-scope", auth.user.id);
  if (mode === "voice")
    return <VoiceWorkspace onExplore={() => setMode("records")} />;
  return (
    <>
      <button className="return-to-voice" onClick={() => setMode("voice")}>
        <AudioLines size={19} aria-hidden />
        Back to voice
      </button>
      {auth.user.isDemo ? <App key={auth.user.id} /> : <CloudWorkspace />}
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
