import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import {
  SignInButton,
  useSignOut,
  useStudioUser,
} from "@shikanime-studio/app/auth/client";
import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SquareArrowOutUpRight } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";

export const Route = createFileRoute("/user/")({
  component: UserPage,
});

function UserPage() {
  const t = useWords();
  const user = useStudioUser();
  const signOut = useSignOut();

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
                onClick={() => void signOut()}
                variant="ghost"
              />
              <p className="text-secondary text-xs">{t("user.signOutHint")}</p>
            </div>
          </div>
        </Card>
      ) : user === null ? (
        <Card>
          <div className="flex flex-col items-start gap-4">
            <p className="text-secondary text-sm">{t("user.signedOut")}</p>
            <SignInButton size="md" />
          </div>
        </Card>
      ) : (
        <StudioContentLoading />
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
