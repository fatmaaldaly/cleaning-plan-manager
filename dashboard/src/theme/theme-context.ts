import { createContext, use } from "react";

export type ThemePreference = "system" | "light" | "dark";

export interface ThemeContextValue {
  preference: ThemePreference;
  isDark: boolean;
  setPreference: (preference: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext);
  if (context === null) throw new Error("useTheme must be used inside <ThemeProvider>");
  return context;
}
