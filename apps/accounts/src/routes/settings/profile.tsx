import { Avatar } from "@astryxdesign/core/Avatar";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomRefresh, useAtomSuspense } from "@effect/atom-react";
import { refusalOf } from "@shikanime-studio/app/auth-words";
import { StudioContentLoading } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Mail } from "lucide-react";
import { Suspense, useState } from "react";
import { useWords } from "../../i18n/messages";
import { authClient, session as studio } from "../../lib/auth-client";
import { nameDraftAtom } from "../../lib/draft";

const styles = stylex.create({
  clip: { overflow: "hidden" },
});

export const Route = createFileRoute("/settings/profile")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: ProfileSettingsPage,
});

function ProfileSettingsPage() {
  const t = useWords();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link
          to="/settings"
          className="text-secondary hover:text-primary flex w-fit items-center gap-1.5 text-sm font-medium transition-colors"
        >
          <ArrowLeft size={16} aria-hidden />
          {t("center")}
        </Link>
        <div className="flex flex-col gap-2">
          <h1 className="studio-heading">{t("details")}</h1>
          <Text size="sm" color="secondary">
            {t("profile.lead")}
          </Text>
        </div>
      </div>
      <Suspense fallback={<StudioContentLoading />}>
        <Profile />
      </Suspense>
    </div>
  );
}

function Profile() {
  const t = useWords();
  const session = useAtomSuspense(studio.sessionAtom).value;
  const userName = session?.user?.name ?? "";
  const refreshSession = useAtomRefresh(studio.sessionAtom);
  const [draft, setDraft] = useAtom(nameDraftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<string | null>(null);
  const name = draft ?? sent ?? userName;
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [refusal, setRefusal] = useState<string | null>(null);

  async function handleSave() {
    if (!name.trim() || name === userName) {
      return;
    }
    setStatus("saving");
    setRefusal(null);
    const { error } = await authClient.updateUser({ name: name.trim() });
    if (error) {
      setStatus("idle");
      setRefusal(refusalOf(error, t("profile.saveFailed")));
      return;
    }
    setSent(name.trim());
    setDraft(null);
    refreshSession();
    setStatus("saved");
  }

  const verified = session?.user?.emailVerified ?? false;
  const unchanged = !name.trim() || name === userName;

  return (
    <>
      <Card padding={0} xstyle={styles.clip}>
        <div className="flex items-center gap-4 px-5 py-5">
          <Avatar
            name={
              session?.user?.name ?? session?.user?.email ?? t("yourAccount")
            }
            src={session?.user?.image ?? ""}
            size="lg"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <Text size="lg" weight="semibold">
              {session?.user?.name ?? t("yourAccount")}
            </Text>
            <Text size="sm" color="secondary">
              {session?.user?.email ?? ""}
            </Text>
          </div>
        </div>
        <Divider />
        <div className="flex flex-col gap-1 px-5 py-4">
          <Text size="sm" weight="semibold">
            {t("profile.picture")}
          </Text>
          <Text size="sm" color="secondary">
            {t("profile.pictureHint")}
          </Text>
        </div>
      </Card>

      <Card padding={5}>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <Text weight="semibold">{t("overview.name")}</Text>
            <Text size="sm" color="secondary">
              {t("profile.nameHint")}
            </Text>
          </div>
          <TextInput
            label={t("profile.displayName")}
            value={name}
            onChange={setDraft}
            onEnter={handleSave}
          />
          {refusal !== null ? (
            <Text color="accent" size="sm" weight="semibold" role="alert">
              {refusal}
            </Text>
          ) : null}
          <div className="flex items-center justify-end gap-3">
            {status === "saved" ? (
              <Text size="sm" color="secondary">
                {t("profile.saved")}
              </Text>
            ) : null}
            <Button
              label={t(status === "saving" ? "profile.saving" : "profile.save")}
              variant="primary"
              isDisabled={status === "saving" || unchanged}
              onClick={handleSave}
            />
          </div>
        </div>
      </Card>

      <Card padding={0} xstyle={styles.clip}>
        <div className="flex items-start gap-4 px-5 py-4">
          <span className="border-border text-primary border mt-0.5 flex size-9 shrink-0 items-center justify-center">
            <Mail size={16} aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <Text weight="medium">{t("profile.email")}</Text>
              <Badge
                variant={verified ? "info" : "warning"}
                label={t(verified ? "profile.verified" : "profile.notVerified")}
              />
            </div>
            <Text size="sm" color="secondary">
              {session?.user?.email ?? ""}
            </Text>
            <Text size="sm" color="secondary">
              {t("profile.emailHint")}
            </Text>
          </div>
        </div>
      </Card>
    </>
  );
}
