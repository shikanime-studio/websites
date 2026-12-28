import { createFileRoute, redirect } from "@tanstack/react-router";
import { ACCOUNTS_SITE } from "../../lib/config";

/** The account is in Accounts, for every app. Older links still lead there. */
export const Route = createFileRoute("/user/")({
  beforeLoad: () => {
    throw redirect({ href: `${ACCOUNTS_SITE}/settings` });
  },
});
