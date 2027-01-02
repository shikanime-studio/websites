import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { useModelsHere } from "../../hooks/ask/useModels";
import { useWords } from "../../i18n/messages";
import { modelProgressAtom } from "../../lib/ask/ask-model";
import { canGet, listsAtom } from "../../lib/ask/model-options";
import { BrowserId } from "../../lib/ask/own-answering";
import { GetModel } from "./GetModel";
import { ModelSelector } from "./ModelSelector";

/** Which model answers: that of the browser, or any at a provider. */
export function ModelChoice() {
  const t = useWords();
  const { on, state } = useModelsHere();
  const isGetting = useAtomValue(modelProgressAtom) !== null;
  const failed = useAtomValue(listsAtom).filter(({ hasFailed }) => hasFailed);
  const isToGet = (on.includes(BrowserId) && canGet(state)) || isGetting;

  return (
    <StudioSetting
      below={
        (failed.length > 0 || isToGet) && (
          <>
            {failed.map(({ provider }) => (
              <NotListed key={provider} provider={provider} />
            ))}
            {isToGet && <GetModel />}
          </>
        )
      }
      name={t("ask.model")}
    >
      <ModelSelector />
    </StudioSetting>
  );
}

function NotListed({ provider }: { provider: OwnKey.ProviderId }) {
  const t = useWords();
  return (
    <div role="status">
      <Text type="supporting">
        {t("ai.notListed", { provider: OwnKey.providers[provider].name })}
      </Text>
    </div>
  );
}
