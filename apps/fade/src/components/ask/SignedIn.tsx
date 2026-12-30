import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useAtomValue } from "@effect/atom-react";
import { StudioFrame } from "@shikanime-studio/design";
import { sectionAddress } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { problemOf } from "../../lib/ask/key-problem";
import { signedInAtom } from "../../lib/ask/sign-in";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";

const provider = OwnKey.providers.openrouter.name;

/** Where the provider leads back to, in the tab that the sign-in opened. */
export function SignedIn() {
  const t = useWords();
  const ended = useAtomValue(signedInAtom);
  return (
    <StudioFrame header={<Navbar search="" />} tabs={<TabBar />}>
      <div className="studio-shell studio-shell--narrow flex flex-col items-start gap-4 py-8">
        {AsyncResult.isSuccess(ended) ? (
          <Banner status="success" title={t("ask.isIn")} />
        ) : AsyncResult.isFailure(ended) ? (
          <Banner status="error" title={t(problemOf(ended.cause))} />
        ) : (
          <Spinner label={t("ask.signingIn", { provider })} />
        )}
        <Button
          href={sectionAddress("/settings", "", "ask")}
          label={t("ask.toSettings")}
          variant="secondary"
        />
      </div>
    </StudioFrame>
  );
}
