import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { SitePath, siteSignIn } from "@shikanime-studio/accounts-sdk/visitor";
import { StudioMark } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { ownLegalPath } from "@shikanime-studio/design/legal";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useEffect, useState } from "react";
import { GoogleButton } from "../components/sign-in/GoogleButton";
import { useWords, wordIn } from "../i18n/messages";
import { session as studio } from "../lib/auth-client";
import { STUDIO_SITE } from "../lib/config";

const isSitePath = Schema.is(SitePath);

export const Route = createFileRoute("/login")({
  component: LoginPage,
  // The page of the studio's site that they came from. Nothing else is one, so
  // no link can lead them to another site from here. What is refused has to be
  // taken out by name, as the router keeps what it is not told about.
  validateSearch: ({
    site,
  }: {
    site?: unknown;
  }): { site?: string | undefined } => ({
    site: isSitePath(site) ? site : undefined,
  }),
  head: () => pageHead(wordIn(currentLanguage(), "login.title"), "Accounts"),
});

function LoginPage() {
  const t = useWords();
  const session = getOrElse(useAtomValue(studio.sessionAtom), () => null);
  const { site } = Route.useSearch();
  const [error, setError] = useState<string | null>(null);

  if (session?.user) {
    return site === undefined ? <SignedInNotice /> : <BackToSite path={site} />;
  }

  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-6 text-center">
          <StudioMark size={56} />
          <Heading level={1} type="display-3">
            {t("login.title")}
          </Heading>
          <GoogleButton
            onError={setError}
            {...(site === undefined ? {} : { returnTo: siteSignIn("", site) })}
          />
          {error ? (
            <Text color="accent" size="sm" weight="semibold" role="alert">
              {error}
            </Text>
          ) : null}
          <Agreement />
        </div>
      </Card>
    </div>
  );
}

/** What signing in agrees to, and what happens to their data. */
function Agreement() {
  const t = useWords();
  return (
    <Text color="secondary" size="sm">
      {t("login.agree")}{" "}
      <Link href={ownLegalPath("terms")}>{t("login.terms")}</Link>
      {" · "}
      <Link href={ownLegalPath("privacy")}>{t("login.privacy")}</Link>
    </Text>
  );
}

/** Leads back to the studio's site, which then knows them. */
function BackToSite({ path }: { path: string }) {
  useEffect(() => {
    window.location.replace(`${STUDIO_SITE}${path}`);
  }, [path]);
  return <SignedInNotice />;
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
