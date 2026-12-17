import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/theme/theme-context";

/** Toast notifications, following the light/dark theme. */
export function Toaster() {
  const { isDark } = useTheme();
  return <Sonner
      theme={isDark ? "dark" : "light"}
      position="bottom-right"
      richColors
      closeButton
      toastOptions={{ className: "!rounded-lg !font-sans !shadow-overlay" }}
    />;
}
