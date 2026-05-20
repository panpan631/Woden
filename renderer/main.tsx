import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

type ThemeMode = "system" | "light" | "dark";

const themeQuery = window.matchMedia("(prefers-color-scheme: dark)");

function normalizeTheme(theme?: string | null): ThemeMode {
  return theme === "light" || theme === "dark" || theme === "system" ? theme : "system";
}

function resolveTheme(theme: ThemeMode) {
  return theme === "system" ? (themeQuery.matches ? "dark" : "light") : theme;
}

function applyTheme(theme: ThemeMode) {
  const resolvedTheme = resolveTheme(theme);
  const root = document.documentElement;

  root.classList.remove("light", "dark");
  root.classList.add(resolvedTheme);
  root.dataset.theme = resolvedTheme;
  root.dataset.themeMode = theme;
  root.style.colorScheme = resolvedTheme;
}

async function readTheme(): Promise<ThemeMode> {
  try {
    return normalizeTheme((await window.workspace.settings.getAll())?.theme);
  } catch {
    return "system";
  }
}

async function applySavedTheme() {
  applyTheme(await readTheme());
}

themeQuery.addEventListener("change", () => {
  void readTheme().then((theme) => {
    if (theme === "system") applyTheme("system");
  });
});

void applySavedTheme();

createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
