import type { LucideIcon } from "lucide-react";
import { DoorOpen, LayoutDashboard, LogOut, Menu, Monitor, Moon, ScanLine, ShieldCheck, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useAuth, useCurrentUser } from "@/auth/auth-context";
import { Avatar } from "@/components/ui/avatar";
import { IconButton } from "@/components/ui/button";
import { LiveScansProvider } from "@/features/live/live-provider";
import { cn } from "@/lib/cn";
import { useTheme, type ThemePreference } from "@/theme/theme-context";

const NAV: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/rooms", label: "Rooms & schedules", icon: DoorOpen },
  { to: "/proof", label: "Proof trail", icon: ShieldCheck },
];

const THEMES: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light theme", icon: Sun },
  { value: "dark", label: "Dark theme", icon: Moon },
  { value: "system", label: "Use system theme", icon: Monitor },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-plate bg-brand text-on-brand">
        <ScanLine className="size-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <div className="font-display text-base font-bold text-fg">Cleaning Plan</div>
        <div className="text-xs text-fg-muted">Admin dashboard</div>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { preference, setPreference } = useTheme();

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <Brand />
      </div>

      <nav aria-label="Main" className="flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-bold transition-colors",
                isActive
                  ? "bg-brand-soft text-brand before:absolute before:inset-y-1.5 before:-left-3 before:w-1 before:rounded-r-sm before:bg-brand"
                  : "text-fg-muted hover:bg-surface-muted hover:text-fg",
              )
            }
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t border-line p-3">
        <div role="radiogroup" aria-label="Theme" className="flex rounded-md bg-surface-muted p-1">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={preference === value}
              aria-label={label}
              title={label}
              onClick={() => setPreference(value)}
              className={cn(
                "flex flex-1 items-center justify-center rounded-md py-1.5 transition-colors",
                preference === value ? "bg-surface text-fg ring-1 ring-line" : "text-fg-muted hover:text-fg",
              )}
            >
              <Icon className="size-4" aria-hidden />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 rounded-md px-2 py-1.5">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-fg">{user.name}</div>
            <div className="truncate text-xs text-fg-muted">{user.email ?? "Admin"}</div>
          </div>
          <IconButton icon={LogOut} label="Sign out" onClick={() => signOut("user")} />
        </div>
      </div>
    </div>
  );
}

/** Sidebar on desktop; a top bar with a slide-in drawer on tablets and smaller screens. */
export function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { state } = useAuth();
  // The layout only renders behind the sign-in guard, so the session is always there.
  const accessToken = state.status === "signedIn" ? state.session.accessToken : "";

  // Escape closes the drawer.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh">
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      <header className="no-print sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <IconButton icon={Menu} label="Open menu" onClick={() => setDrawerOpen(true)} />
        <Brand />
      </header>

      {drawerOpen ? (
        <div className="no-print fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-fg/50 backdrop-blur-[2px] dark:bg-black/60"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-line bg-surface shadow-overlay">
            <IconButton icon={X} label="Close menu" onClick={() => setDrawerOpen(false)} className="absolute top-4 right-3" />
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      ) : null}

      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <LiveScansProvider accessToken={accessToken}>
            <Outlet />
          </LiveScansProvider>
        </div>
      </main>
    </div>
  );
}
