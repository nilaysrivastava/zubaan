import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/fraunces/latin-400.css";
import "@fontsource/fraunces/latin-500.css";
import "./styles.css";
import Root from "./auth/Root";
// The scroll story at /story/ is the front door. Its "Enter the live demo"
// buttons link to /?app=1, which opens the app for the rest of the visit.
// Invitation/receipt links (query or hash), signed-in people and anyone
// already in the demo go straight to the app.
function goesToStory() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has("app")) {
      sessionStorage.setItem("zubaan-entered", "1");
      history.replaceState(null, "", "/");
      return false;
    }
    return (
      location.pathname === "/" &&
      !location.search &&
      !location.hash &&
      sessionStorage.getItem("zubaan-entered") !== "1" &&
      !sessionStorage.getItem("zubaan-demo-identity") &&
      localStorage.getItem("zubaan-private-session") !== "1"
    );
  } catch {
    return false;
  }
}
if (goesToStory()) location.replace("/story/");
else
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <Root />
    </React.StrictMode>,
  );
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
