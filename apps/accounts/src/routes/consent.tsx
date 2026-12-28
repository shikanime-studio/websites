import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { StudioPageLoading } from "@shikanime-studio/design";
import * as stylex from "@stylexjs/stylex";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { Cause, Effect, Exit, Schema } from "effect";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { AppWindow, Check } from "lucide-react";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { session as studio } from "../lib/auth-client";
import { scopeWords } from "../lib/scopes";

const styles = stylex.create({
  footnote: { marginBlockStart: spacingVars["--spacing-6"] },
});

const LEADING_QUESTION = /^\?/;

/** Where to go once the decision is recorded. */
const readDecision = Schema.decodeUnknownEffect(
  Schema.Struct({ redirect: Schema.Literal(true), url: Schema.String }),
);

interface ConsentSearch {
  client_id?: string;
  scope?: string;
}

function parseConsentSearch(search: Record<string, unknown>): ConsentSearch {
  // Bracket access is required here: the incoming shape is an index-signature
  // record, so dot access trips tsc's TS4111.
  const client_id = search["client_id"];
  const scope = search["scope"];
  const parsed: ConsentSearch = {};
  if (typeof client_id === "string") {
    parsed.client_id = client_id;
  }
  if (typeof scope === "string") {
    parsed.scope = scope;
  }
  return parsed;
}

export const Route = createFileRoute("/consent")({
  component: ConsentPage,
  validateSearch: parseConsentSearch,
});

function ConsentPage() {
  const t = useWords();
  const { client_id: clientId, scope } = useSearch({
    from: "/consent",
  });
  const asked = useAtomValue(studio.sessionAtom);
  const session = getOrElse(asked, () => null);
  const toast = useToast();

  const [pending, setPending] = useState(false);

  async function decide(accept: boolean) {
    setPending(true);

    const program = Effect.gen(function* () {
      // The consent page's own query string is the signed authorization
      // request; the provider verifies its signature before recording the
      // decision, so forward it verbatim.
      const oauthQuery = window.location.search.replace(LEADING_QUESTION, "");
      if (!oauthQuery) {
        return yield* Effect.fail(new Error("Missing authorization request"));
      }
      const res = yield* Effect.tryPromise({
        try: () =>
          fetch("/api/auth/oauth2/consent", {
            method: "POST",
            headers: { "content-type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ accept, oauth_query: oauthQuery }),
          }),
        catch: () => new Error("Consent request failed"),
      });
      if (!res.ok) {
        return yield* Effect.fail(new Error(`Consent failed (${res.status})`));
      }
      const body = yield* Effect.tryPromise({
        try: (): Promise<unknown> => res.json(),
        catch: () => new Error("Invalid consent response"),
      });
      const { url } = yield* Effect.mapError(
        readDecision(body),
        () => new Error("Missing redirect target"),
      );
      const target = new URL(url, window.location.origin);
      if (target.protocol !== "https:" && target.protocol !== "http:") {
        return yield* Effect.fail(new Error("Unsafe redirect target"));
      }
      window.location.assign(target.toString());
    });

    const exit = await Effect.runPromiseExit(
      program.pipe(Effect.ensuring(Effect.sync(() => setPending(false)))),
    );
    if (Exit.isFailure(exit)) {
      // The reason is for us: it says nothing to who reads it.
      console.error(Cause.squash(exit.cause));
      toast({ body: t("consent.failed"), type: "error" });
    }
  }

  const scopes = (scope ?? "").split(" ").filter(Boolean);
  const permissions = scopes.map((value) => {
    const words = scopeWords(value);
    return { value, label: words ? t(words) : value };
  });

  // Over asking someone to sign in who already is.
  if (isInitial(asked)) return <StudioPageLoading />;
  if (!session?.user) {
    return (
      <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-28">
        <Card padding={6}>
          <div className="flex flex-col items-center gap-4 text-center">
            <Heading level={1} type="display-3">
              {t("consent.signInTitle")}
            </Heading>
            <Text color="secondary">{t("consent.signInBody")}</Text>
            <Button
              label={t("consent.signIn")}
              variant="primary"
              onClick={() => {
                window.location.assign(`/login${window.location.search}`);
              }}
            />
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="studio-shell studio-shell--narrow flex flex-col py-20 sm:py-24">
      <Card padding={6}>
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex items-center gap-3">
            <Avatar
              name={session.user.name ?? session.user.email ?? t("yourAccount")}
              src={session.user.image ?? ""}
              size="lg"
            />
            <span className="text-secondary/40" aria-hidden>
              ·
            </span>
            <span className="border-border bg-surface text-secondary flex size-12 items-center justify-center border">
              <AppWindow size={20} aria-hidden />
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <Heading level={1} type="display-3">
              {t("consent.title")}
            </Heading>
            <Text color="secondary" textWrap="balance">
              {t("consent.body", { app: clientId ?? t("consent.anApp") })}
            </Text>
          </div>

          {permissions.length > 0 ? (
            <ul className="bg-body flex w-full flex-col gap-2 p-4 text-left">
              {permissions.map((permission) => (
                <li key={permission.value} className="flex items-start gap-2.5">
                  <Check
                    size={16}
                    aria-hidden
                    className="text-accent mt-0.5 shrink-0"
                  />
                  <Text size="sm">{permission.label}</Text>
                </li>
              ))}
            </ul>
          ) : null}

          <Divider />

          <div className="flex w-full flex-col gap-2">
            <Button
              label={t("consent.allow")}
              variant="primary"
              isDisabled={pending}
              onClick={() => {
                void decide(true);
              }}
            />
            <Button
              label={t("consent.deny")}
              variant="secondary"
              isDisabled={pending}
              onClick={() => {
                void decide(false);
              }}
            />
          </div>
        </div>
      </Card>
      <Text
        size="sm"
        color="secondary"
        justify="center"
        xstyle={styles.footnote}
      >
        {t("consent.footnote")}{" "}
        <Link
          to="/settings/security"
          className="hover:text-primary font-medium transition-colors"
        >
          {t("apps")}
        </Link>
      </Text>
    </div>
  );
}
