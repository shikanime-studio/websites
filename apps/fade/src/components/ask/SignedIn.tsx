import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioFrame } from "@shikanime-studio/design";
import {
  sectionAddress,
  StudioSettingsRows,
} from "@shikanime-studio/design/settings";
import { OwnKey, SignIn } from "@shikanime-studio/harness";
import { Cause, Option } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { signedInAtom } from "../../lib/ask/sign-in";
import { problemOf } from "../../lib/ask/sign-in-problem";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { ModelChoice } from "./ModelChoice";

/**
 * Where the provider leads back to. The window closes by itself when all went
 * well, so this is for a failure, and for a browser that keeps it open.
 */
export function SignedIn() {
  return (
    <StudioFrame header={<Navbar search="" />} tabs={<TabBar />}>
      <div className="studio-shell studio-shell--narrow flex flex-col py-10 sm:py-20">
        <Card padding={6}>
          <div className="flex flex-col items-center gap-4 text-center">
            <Ending />
          </div>
        </Card>
      </div>
    </StudioFrame>
  );
}

function Ending() {
  const t = useWords();
  const ended = useAtomValue(signedInAtom);
  if (AsyncResult.isSuccess(ended)) return <IsIn provider={ended.value} />;
  if (AsyncResult.isFailure(ended)) return <NotIn cause={ended.cause} />;
  return <Spinner label={t("ask.signingIn")} />;
}

function IsIn({ provider }: { provider: OwnKey.ProviderId }) {
  const t = useWords();
  const { name } = OwnKey.providers[provider];
  return (
    <>
      <Heading level={1} type="display-3">
        {t("ask.isIn", { provider: name })}
      </Heading>
      <Text color="secondary">{t("ask.isInBody")}</Text>
      <div className="w-full text-start">
        <StudioSettingsRows>
          <ModelChoice />
        </StudioSettingsRows>
      </div>
      <Button href="/projects" label={t("ask.goOnHere")} variant="secondary" />
    </>
  );
}

function NotIn({ cause }: { cause: Cause.Cause<unknown> }) {
  const t = useWords();
  const failure = Option.getOrNull(Cause.findErrorOption(cause));
  const isCalledOff =
    failure instanceof SignIn.SignInFailed && failure.reason === "calledOff";
  return (
    <>
      <Heading level={1} type="display-3">
        {t(isCalledOff ? "ask.isCalledOff" : "ask.isNotIn")}
      </Heading>
      <div role="alert">
        <Text color="secondary">{t(problemOf(cause))}</Text>
      </div>
      <Button
        href={sectionAddress("/settings", "", "ai")}
        label={t("ask.toSettings")}
        variant="primary"
      />
    </>
  );
}
