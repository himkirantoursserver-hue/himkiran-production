import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.jsx";
import { SiteContext, createSiteContent } from "./content.js";
import "./style.css";

async function start() {
  const root = document.getElementById("root");
  const payload = document.getElementById("site-content");
  const snapshot = payload
    ? JSON.parse(payload.textContent)
    : await fetch("/api/site-content").then((r) => {
        if (!r.ok) throw new Error("Website content unavailable");
        return r.json();
      });
  const app = (
    <SiteContext.Provider value={createSiteContent(snapshot)}>
      <App path={location.pathname} />
    </SiteContext.Provider>
  );
  if (root.firstElementChild) hydrateRoot(root, app);
  else createRoot(root).render(app);
}
start().catch(() => {
  const root = document.getElementById("root");
  if (!root.firstElementChild)
    root.textContent = "Website temporarily unavailable. Please try again.";
});
