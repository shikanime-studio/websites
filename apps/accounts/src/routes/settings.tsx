import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerOnlyFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { AccountCenterLayout } from "../components/AccountCenterLayout";
import { callRpc } from "../rpc/client";

const requestHeaders = createServerOnlyFn(() => getRequest().headers);

export const Route = createFileRoute("/settings")({
  beforeLoad: async () => {
    let signedIn = false;
    try {
      const headers = import.meta.env.SSR ? requestHeaders() : undefined;
      signedIn = await callRpc<boolean>("requireSession", undefined, headers);
    } catch {
      signedIn = false;
    }
    if (!signedIn) {
      throw redirect({ to: "/login" });
    }
  },
  component: SettingsLayoutComponent,
});

function SettingsLayoutComponent() {
  return <AccountCenterLayout />;
}
