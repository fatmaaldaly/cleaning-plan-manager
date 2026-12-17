import { createBrowserRouter } from "react-router";
import { RedirectIfSignedIn, RequireAdmin } from "@/auth/guards";
import { AppLayout } from "@/components/layout/app-layout";
import { LoginPage } from "@/pages/login-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { OverviewPage } from "@/pages/overview-page";
import { PrintQrPage } from "@/pages/print-qr-page";
import { ProofTrailPage } from "@/pages/proof-trail-page";
import { RoomDetailPage } from "@/pages/room-detail-page";
import { RoomsPage } from "@/pages/rooms-page";

/** Created once, outside the React tree (React Router data mode). */
export const router = createBrowserRouter([
  {
    Component: RedirectIfSignedIn,
    children: [{ path: "/login", Component: LoginPage }],
  },
  {
    Component: RequireAdmin,
    children: [
      // The print sheet has no sidebar, so only the QR codes print.
      { path: "/rooms/print", Component: PrintQrPage },
      {
        Component: AppLayout,
        children: [
          { index: true, Component: OverviewPage },
          { path: "/rooms", Component: RoomsPage },
          { path: "/rooms/:id", Component: RoomDetailPage },
          { path: "/proof", Component: ProofTrailPage },
          { path: "*", Component: NotFoundPage },
        ],
      },
    ],
  },
]);
