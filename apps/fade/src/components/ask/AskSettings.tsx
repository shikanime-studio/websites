import { Text } from "@astryxdesign/core/Text";
import {
  sectionAddress,
  StudioSettingsRows,
  StudioSettingWay,
} from "@shikanime-studio/design/settings";
import { OwnKey } from "@shikanime-studio/harness";
import { useLocation } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { Account } from "./Account";
import { AskSkills } from "./AskSkills";
import { Companion } from "./Companion";
import { ModelChoice } from "./ModelChoice";

/** Which model answers, how to get to more of them, and other apps with one. */
export function AskSettings() {
  const t = useWords();
  const { pathname, searchStr } = useLocation();
  return (
    <div className="flex flex-col gap-6">
      <StudioSettingsRows>
        <ModelChoice />
      </StudioSettingsRows>
      <div className="flex flex-col gap-3">
        <Text type="label">{t("ai.more")}</Text>
        <StudioSettingsRows label={t("ai.more")}>
          {OwnKey.ProviderId.literals.map((provider) => (
            <Account key={provider} provider={provider} />
          ))}
          <Companion />
        </StudioSettingsRows>
      </div>
      <AskSkills />
      <StudioSettingsRows>
        <StudioSettingWay
          href={sectionAddress(pathname, searchStr, "assistant")}
          name={t("assistant.connectOne")}
        />
      </StudioSettingsRows>
    </div>
  );
}
