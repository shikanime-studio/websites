import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioLeavingLink, StudioMark } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { legalAddress } from "@shikanime-studio/design/legal";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { GoogleButton } from "../components/sign-in/GoogleButton";
import { useWords } from "../i18n/messages";
import { session as studio } from "../lib/auth-client";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const t = useWords();
  const session = getOrElse(useAtomValue(studio.sessionAtom), () => null);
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
            <Text color="secondary">{t("login.body")}</Text>
          </div>
          {error ? (
            <Text color="accent" size="sm" weight="semibold" role="alert">
              {error}
            </Text>
          ) : null}
          <GoogleButton onError={setError} />
          <Agreement />
        </div>
      </Card>
    </div>
  );
}

/** What signing in agrees to, and what happens to their data. */
function Agreement() {
  const t = useWords();
  const language = useLanguage();
  return (
    <Text color="secondary" size="sm">
      {t("login.agree")}{" "}
      <StudioLeavingLink href={legalAddress("terms", language)}>
        {t("login.terms")}
      </StudioLeavingLink>
      {" · "}
      <StudioLeavingLink href={legalAddress("privacy", language)}>
        {t("login.privacy")}
      </StudioLeavingLink>
    </Text>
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
          <Text color="secondary">{t("login.doneBody")}</Text>
          <Button
            href="/settings"
            label={t("login.openAccounts")}
            variant="secondary"
          />
        </div>
      </Card>
    </div>
  );
}
