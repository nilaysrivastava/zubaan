import { useEffect } from "react";
import AuthProvider, { useAuth } from "./AuthProvider";
import AuthScreen from "./AuthScreen";
import App from "../App";
import CloudWorkspace from "../components/CloudWorkspace";
function Router() {
  const auth = useAuth();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [auth.user?.id]);
  const shared = new URLSearchParams(location.search).has("receipt");
  if (shared) return <App />;
  if (!auth.user) return <AuthScreen />;
  sessionStorage.setItem("zubaan-storage-scope", auth.user.id);
  if (!auth.user.isDemo) return <CloudWorkspace />;
  return <App key={auth.user.id} />;
}
export default function Root() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  );
}
