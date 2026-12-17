import Storage from "expo-sqlite/kv-store";
import { createContext, use, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { darkColors, lightColors, type ColorScheme } from "./tokens";

export type ThemePreference = "system" | "light" | "dark";

interface ThemeContextValue {
  colors: ColorScheme;
  isDark: boolean;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

const PREFERENCE_KEY = "theme.preference";
const ThemeContext = createContext<ThemeContextValue | null>(null);

function readPreference(): ThemePreference {
  const stored = Storage.getItemSync(PREFERENCE_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);

  const isDark = preference === "system" ? system === "dark" : preference === "dark";

  const setPreference = (next: ThemePreference) => {
    Storage.setItemSync(PREFERENCE_KEY, next);
    setPreferenceState(next);
  };

  return (
    <ThemeContext value={{ colors: isDark ? darkColors : lightColors, isDark, preference, setPreference }}>
      {children}
    </ThemeContext>
  );
}

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext);
  if (context === null) throw new Error("useTheme must be used inside <ThemeProvider>");
  return context;
}
