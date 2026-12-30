import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { Cause, Predicate } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { allowedAtom, boitesPage } from "../../lib/boites/permission";
import { WindowPage } from "../navigation/WindowPage";

/** Leads to Accounts, where someone lets Fade keep files in Boites. */
export function AllowBoites() {
  return (
    <WindowPage>
      <Ending />
    </WindowPage>
  );
}

function Ending() {
  const t = useWords();
  const ended = useAtomValue(allowedAtom);
  if (AsyncResult.isSuccess(ended)) {
    return (
      <>
        <Heading level={1} type="display-3">
          {t("boites.allowed")}
        </Heading>
        <Text color="secondary">{t("boites.allowedBody")}</Text>
        <Button
          href="/projects"
          label={t("ask.goOnHere")}
          variant="secondary"
        />
      </>
    );
  }
  if (!AsyncResult.isFailure(ended)) {
    return <Spinner label={t("boites.opening")} />;
  }
  const isRefused = Predicate.isTagged(Cause.squash(ended.cause), "Refused");
  return (
    <>
      <Heading level={1} type="display-3">
        {t("boites.notAllowed")}
      </Heading>
      <div role="alert">
        <Text color="secondary">
          {t(isRefused ? "boites.refused" : "boites.away")}
        </Text>
      </div>
      {/* The page runs only once, so it is loaded again. */}
      <Button
        label={t("fade.tryAgain")}
        onClick={() => window.location.assign(boitesPage)}
        variant="primary"
      />
    </>
  );
}
