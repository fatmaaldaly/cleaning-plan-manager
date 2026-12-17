import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "./auth-context";
import { safeNext } from "./safe-next";

/** Renders child routes only for a signed-in admin; otherwise sends them to the login page. */
export function RequireAdmin() {
  const { state } = useAuth();
  const location = useLocation();
  if (state.status !== "signedIn") {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login${next === "/" ? "" : `?next=${encodeURIComponent(next)}`}`} replace />;
  }
  return <Outlet />;
}

/** The login page is only for signed-out visitors. */
export function RedirectIfSignedIn() {
  const { state } = useAuth();
  const location = useLocation();
  if (state.status === "signedIn") {
    return <Navigate to={safeNext(new URLSearchParams(location.search).get("next"))} replace />;
  }
  return <Outlet />;
}
