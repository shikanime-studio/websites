import type { Permission } from "../../access/permission";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useAccessWords } from "../../access/words";

/**
 * What the window of a permission shows. It leads to Accounts, where someone
 * gives it to the app, and closes when they did.
 */
export function Allowed({
  permission: { page, other, allowedAtom },
  app,
  home,
}: {
  readonly permission: Permission;
  /** The name of the app. */
  readonly app: string;
  /** Where to go on in a browser that keeps the window open. */
  readonly home: string;
}) {
  const t = useAccessWords();
  const ended = useAtomValue(allowedAtom);
  if (AsyncResult.isSuccess(ended)) {
    return (
      <>
        <Heading level={1} type="display-3">
          {t("access.allowed", { app, other })}
        </Heading>
        <Text color="secondary">{t("access.allowedBody")}</Text>
        <Button href={home} label={t("access.goOnHere")} variant="secondary" />
      </>
    );
  }
  if (!AsyncResult.isFailure(ended))
    return <Spinner label={t("access.opening", { other })} />;
  const isRefused = Predicate.isTagged(Cause.squash(ended.cause), "Refused");
  return (
    <>
      <Heading level={1} type="display-3">
        {t("access.notAllowed", { other })}
      </Heading>
      <div role="alert">
        <Text color="secondary">
          {isRefused ? t("access.refused", { app }) : t("access.away")}
        </Text>
      </div>
      {/* The page runs only once, so it is loaded again. */}
      <Button
        label={t("access.again")}
        onClick={() => window.location.assign(page)}
        variant="primary"
      />
    </>
  );
}
