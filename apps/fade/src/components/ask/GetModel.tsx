import { Button } from "@astryxdesign/core/Button";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { getModelAtom, modelProgressAtom } from "../../lib/ask/ask-model";
import { Needing } from "../attention/Needing";

/** The browser can have a model, but it is large: the person decides. */
export function GetModel() {
  const t = useWords();
  const language = useLanguage();
  const [result, get] = useAtom(getModelAtom);
  const progress = useAtomValue(modelProgressAtom);
  if (progress !== null) {
    return (
      <ProgressBar
        hasValueLabel
        label={t("ask.getting")}
        max={1}
        value={progress}
      />
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Text type="supporting">{t("ask.toGet")}</Text>
      {AsyncResult.isFailure(result) && (
        <div role="alert">
          <Text>{t("ask.notGot")}</Text>
        </div>
      )}
      <Needing of="connection">
        {(off) => (
          <Button
            {...off}
            isLoading={result.waiting}
            label={t("ask.get")}
            onClick={() => get(language)}
            size="sm"
            variant="secondary"
          />
        )}
      </Needing>
    </div>
  );
}
