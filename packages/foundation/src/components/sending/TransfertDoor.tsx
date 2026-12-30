import type { Door } from "../../sending/permission";
import type { Stage } from "../../sending/use-sending";
import { Button } from "@astryxdesign/core/Button";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useSendingWords } from "../../sending/words";
import { useOnlineOnly } from "../../use-online-only";
import { FailureNote } from "./FailureNote";

/** What has to be done elsewhere before anything can be sent. */
export function TransfertDoor({
  app,
  stage,
  onKnock,
  onBack,
}: {
  app: string;
  stage: Extract<Stage, { _tag: "Checking" | "Outside" }>;
  onKnock: (door: Door) => Promise<void>;
  onBack: () => Promise<void>;
}) {
  const t = useSendingWords();
  const { tryAgain } = useStudioWords();
  const onlineOnly = useOnlineOnly();
  if (stage._tag === "Checking") {
    return (
      <p className="text-secondary m-0 text-sm" role="status">
        {t("sending.opening")}
      </p>
    );
  }
  const { door, failure } = stage;
  if (door === null) {
    return (
      <div className="flex flex-col gap-4">
        <FailureNote failure={failure} />
        <Button
          label={tryAgain}
          {...onlineOnly}
          clickAction={onBack}
          variant="primary"
          width="100%"
        />
      </div>
    );
  }
  const isSigningIn = door === "NotSignedIn";
  return (
    <div className="flex flex-col gap-4">
      <p className="text-secondary m-0 text-sm">
        {t(isSigningIn ? "sending.signInHint" : "sending.allowHint", { app })}
      </p>
      {failure._tag === door ? null : <FailureNote failure={failure} />}
      <Button
        clickAction={() => onKnock(door)}
        label={t(isSigningIn ? "sending.signIn" : "sending.allow")}
        {...onlineOnly}
        variant="primary"
        width="100%"
      />
      <Button
        label={t("sending.goOn")}
        {...onlineOnly}
        clickAction={onBack}
        variant="secondary"
        width="100%"
      />
    </div>
  );
}
