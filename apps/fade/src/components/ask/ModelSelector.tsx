import type { SelectorProps } from "@astryxdesign/core/Selector";
import { Selector } from "@astryxdesign/core/Selector";
import { useModels } from "../../hooks/ask/useModels";
import { useWords } from "../../i18n/messages";
import { nameOf } from "../../lib/ask/model-options";

/** Beyond so many, one looks for a model by its name. */
const Few = 8;

type Look = Pick<
  SelectorProps,
  "isDisabled" | "placement" | "size" | "variant" | "width"
>;

/** Which model answers, and all the others to take in place of it. */
export function ModelSelector(look: Look) {
  const t = useWords();
  const { choices, options, chosen, choose } = useModels();
  return (
    <Selector
      {...look}
      hasSearch={choices.size > Few}
      isLabelHidden
      label={t("ask.model")}
      onChange={(value: string) => {
        const choice = choices.get(value);
        if (choice) choose(choice);
      }}
      options={options}
      placeholder={t("ai.none")}
      searchPlaceholder={t("ai.search")}
      {...(chosen ? { value: nameOf(chosen) } : {})}
    />
  );
}
