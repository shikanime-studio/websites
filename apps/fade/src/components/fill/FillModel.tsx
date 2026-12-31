import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useAtomRefresh, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { fillModelAtom, fillModelsAtom } from "../../lib/fill/fill-atoms";
import { settingActionAtom } from "../../lib/settings";

/** Beyond so many, one looks for a model by its name. */
const Few = 8;

/** Which model fills the part, of those that the provider has now. */
export function FillModel() {
  const t = useWords();
  const result = useAtomValue(fillModelsAtom);
  const again = useAtomRefresh(fillModelsAtom);
  const chosen = useAtomValue(fillModelAtom);
  const setSetting = useAtomSet(settingActionAtom);
  const models = AsyncResult.getOrElse(result, () => []);
  if (AsyncResult.isFailure(result) && models.length === 0) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2">
        <Text type="supporting">{t("fill.noModels")}</Text>
        <Button
          isLoading={result.waiting}
          label={t("people.again")}
          onClick={again}
          size="sm"
          variant="secondary"
        />
      </div>
    );
  }
  return (
    <Selector
      hasSearch={models.length > Few}
      isDisabled={models.length === 0}
      label={t("ask.model")}
      onChange={(value: string) =>
        setSetting({ _tag: "set", id: "fillModel", value })
      }
      options={models.map(({ id, name }) => ({ value: id, label: name }))}
      placeholder={t("ai.none")}
      searchPlaceholder={t("ai.search")}
      size="sm"
      {...(chosen ? { value: chosen.id } : {})}
    />
  );
}
