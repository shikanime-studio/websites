import { Selector } from "@astryxdesign/core/Selector";
import { StudioSetting } from "@shikanime-studio/design/settings";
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
    <StudioSetting name={t("ask.model")}>
      <Selector
        isLabelHidden
        label={t("ask.model")}
        onChange={onChange}
        options={OwnKey.providers[provider].models.map(({ id, name }) => ({
          ...{ value: id, label: name },
        }))}
        value={model}
      />
    </StudioSetting>
  );
}
