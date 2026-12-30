import { Selector } from "@astryxdesign/core/Selector";
import { OwnKey } from "@shikanime-studio/harness";
import { useWords } from "../../i18n/messages";

interface ModelChoiceProps {
  provider: OwnKey.ProviderId;
  model: string;
  onChange: (model: string) => void;
}

export function ModelChoice({ provider, model, onChange }: ModelChoiceProps) {
  const t = useWords();
  return (
    <Selector
      label={t("ask.model")}
      onChange={onChange}
      options={OwnKey.providers[provider].models.map(({ id, name }) => ({
        ...{ value: id, label: name },
      }))}
      value={model}
    />
  );
}
