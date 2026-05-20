import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

const applyTheme = (theme: string) => {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  if (theme === 'dark') {
    root.classList.add('dark');
  } else if (theme === 'light') {
    root.classList.add('light');
  } else {
    // 跟随系统
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.add(isDark ? 'dark' : 'light');
  }
};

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
