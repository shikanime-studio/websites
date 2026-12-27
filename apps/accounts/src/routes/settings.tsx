import { createFileRoute, redirect } from "@tanstack/react-router";
import { AccountCenterLayout } from "../components/AccountCenterLayout";
import { isSignedIn } from "../lib/signed-in";

export const Route = createFileRoute("/settings")({
  beforeLoad: async () => {
    // Closed when in doubt.
    const signedIn = await isSignedIn().catch(() => false);
    if (!signedIn) {
      throw redirect({ to: "/login" });
    }
  },
  component: SettingsLayoutComponent,
});

function SettingsLayoutComponent() {
  return <AccountCenterLayout />;
}
