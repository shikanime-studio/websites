import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { useToast } from "@astryxdesign/core/Toast";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SquareArrowOutUpRight } from "lucide-react";
import { SignInButton } from "../../components/SignInButton";
import { useWords } from "../../i18n/messages";
import { authClient } from "../../lib/auth-client";
import { ACCOUNTS_SITE } from "../../lib/config";

const rpcFetch = async <T,>(tag: string): Promise<T> => {
  if (import.meta.env.SSR) {
    const { getCategoriesRows, getSessionUserFor } =
      await import("../../rpc/handlers");
    const headers = new Headers();
    const value =
      tag === "getCategories"
        ? await getCategoriesRows()
        : await getSessionUserFor(headers);
    return value as T;
  }
  const res = await fetch("/rpc", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify([{ _tag: "Request", id: 1, tag, payload: undefined }]),
  });
  const batch: unknown = await res.json();
  const exit = (batch as Array<{ exit?: { value?: unknown } }>)[0]?.exit;
  return exit?.value as T;
};

type SessionRow = { name: string; email: string; image?: string | null } | null;

export const Route = createFileRoute("/user/")({
  loader: () => rpcFetch<SessionRow>("getSessionUser"),
  component: UserPage,
});

function UserPage() {
  const t = useWords();
  const user = Route.useLoaderData();
  const toast = useToast();

  const signOut = () => {
    authClient
      .signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.href = "/";
          },
        },
      })
      .catch(() => {
        toast({ body: t("signOut.failed"), type: "error" });
      });
  };

  return (
    <PageShell>
      <StudioPageHeader
        kicker={t("user.kicker")}
        lede={t("user.lead")}
        title={t("user.title")}
      />

      {user ? (
        <Card>
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} size="lg" src={user.image ?? ""} />
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-lg font-semibold">
                  {user.name}
                </span>
                <span className="text-secondary truncate text-sm">
                  {user.email}
                </span>
              </div>
            </div>

            <div className="border-border flex flex-col gap-3 border-t pt-5">
              <Button
                href={`${ACCOUNTS_SITE}/settings/profile`}
                icon={<SquareArrowOutUpRight className="size-4" />}
                label={t("user.manage")}
                variant="secondary"
              />
              <Button
                label={t("user.signOut")}
                onClick={signOut}
                variant="ghost"
              />
              <p className="text-secondary text-xs">
                {t("user.signOutHint")}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <Card>
          <div className="flex flex-col items-start gap-4">
            <p className="text-secondary text-sm">
              {t("user.signedOut")}
            </p>
            <SignInButton size="md" />
          </div>
        </Card>
      )}

      <Link
        className="text-secondary hover:text-secondary text-xs transition-colors"
        to="/privacy-notices"
      >
        {t("user.privacy")}
      </Link>
    </PageShell>
  );
}
