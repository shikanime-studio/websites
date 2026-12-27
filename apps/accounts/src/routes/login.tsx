import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioMark } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { OneTap } from "../components/OneTap";
import { useWords } from "../i18n/messages";
import { sessionAtom } from "../lib/atoms";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const t = useWords();
  const session = getOrElse(useAtomValue(sessionAtom), () => null);
  const [error, setError] = useState<string | null>(null);

  if (session?.user) {
    return <SignedInNotice />;
  }

  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-6 text-center">
          <StudioMark size={56} />
          <div className="flex flex-col gap-2">
            <Heading level={1} type="display-3">
              {t("login.title")}
            </Heading>
            <Text color="secondary">
              {t("login.body")}
            </Text>
          </div>
          {error ? (
            <Text color="accent" size="sm" weight="semibold" role="alert">
              {error}
            </Text>
          ) : null}
          <OneTap onError={setError} />
        </div>
      </Card>
    </div>
  );
}

function SignedInNotice() {
  const t = useWords();
  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-4 text-center">
          <StudioMark size={48} />
          <Heading level={1} type="display-3">
            {t("login.doneTitle")}
          </Heading>
          <Text color="secondary">
            {t("login.doneBody")}
          </Text>
          <Button
            href="/settings"
            label={t("login.openCenter")}
            variant="secondary"
          />
        </div>
      </Card>
    </div>
  );
}
