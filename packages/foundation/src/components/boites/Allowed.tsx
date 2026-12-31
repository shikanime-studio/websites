import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { allowedAtom, boitesPage } from "../../boites/permission";
import { useBoitesWords } from "../../boites/words";

/**
 * What the window at `boitesPage` shows. It leads to Accounts, where someone
 * lets the app use their files in Boites, and closes when they did.
 */
export function Allowed({
  app,
  home,
}: {
  /** The name of the app. */
  readonly app: string;
  /** Where to go on in a browser that keeps the window open. */
  readonly home: string;
}) {
  const t = useBoitesWords();
  const ended = useAtomValue(allowedAtom);
  if (AsyncResult.isSuccess(ended)) {
    return (
      <>
        <Heading level={1} type="display-3">
          {t("boites.allowed", { app })}
        </Heading>
        <Text color="secondary">{t("boites.allowedBody")}</Text>
        <Button href={home} label={t("boites.goOnHere")} variant="secondary" />
      </>
    );
  }
  if (!AsyncResult.isFailure(ended))
    return <Spinner label={t("boites.opening")} />;
  const isRefused = Predicate.isTagged(Cause.squash(ended.cause), "Refused");
  return (
    <>
      <Heading level={1} type="display-3">
        {t("boites.notAllowed")}
      </Heading>
      <div role="alert">
        <Text color="secondary">
          {isRefused ? t("boites.refused", { app }) : t("boites.away")}
        </Text>
      </div>
      {/* The page runs only once, so it is loaded again. */}
      <Button
        label={t("boites.again")}
        onClick={() => window.location.assign(boitesPage)}
        variant="primary"
      />
    </>
  );
}
