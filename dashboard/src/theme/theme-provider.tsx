import { useEffect, useState, type ReactNode } from "react";
import { ThemeContext, type ThemePreference } from "./theme-context";

/** Same key as the inline script in index.html, which applies the theme before first paint. */
const KEY = "cpm.theme";
const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

function readPreference(): ThemePreference {
  const saved = localStorage.getItem(KEY);
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [systemDark, setSystemDark] = useState(() => darkQuery().matches);

  useEffect(() => {
    const query = darkQuery();
    const onChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const isDark = preference === "system" ? systemDark : preference === "dark";

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  const setPreference = (next: ThemePreference) => {
    if (next === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
    setPreferenceState(next);
  };

  return <ThemeContext value={{ preference, isDark, setPreference }}>{children}</ThemeContext>;
}
