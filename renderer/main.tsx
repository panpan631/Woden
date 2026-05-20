import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

function applyTheme(theme: "system" | "light" | "dark") {
  const html = document.documentElement;
  if (theme === "light") {
    html.classList.remove("dark");
    html.classList.add("light");
  } else if (theme === "dark") {
    html.classList.remove("light");
    html.classList.add("dark");
  } else {
    // system
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (prefersDark) {
      html.classList.remove("light");
      html.classList.add("dark");
    } else {
      html.classList.remove("dark");
      html.classList.add("light");
    }
  }
}

function listenSystemTheme() {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => {
    // Only apply system change if current setting is "system"
    window.workspace.settings.getAll().then((s) => {
      if (s?.theme === "system") {
        applyTheme("system");
      }
    }).catch(() => {});
  };
  mq.addEventListener("change", handler);
}

// Load settings and apply theme on startup
(async () => {
  try {
    const settings = await window.workspace.settings.getAll();
    if (settings?.theme) {
      applyTheme(settings.theme);
    }
    listenSystemTheme();
  } catch {
    applyTheme("system");
    listenSystemTheme();
  }
})();

createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
