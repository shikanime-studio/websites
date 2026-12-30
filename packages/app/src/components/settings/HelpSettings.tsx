import { Button } from "@astryxdesign/core/Button";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import {
  StudioSetting,
  StudioSettingsGroup,
} from "@shikanime-studio/design/settings";
import { GuideAddress } from "../../guide/guide";
import { WhatsNewAddress } from "../../whats-new/change";

/**
 * The way to the guide on a phone, where only the pages that people open often
 * are under the thumb.
 */
export function HelpSettings() {
  const words = useStudioWords();
  return (
    <StudioSettingsGroup title={words.help}>
      <StudioSetting hint={words.guideHint} name={words.guide}>
        <Button
          href={GuideAddress}
          label={words.guideOpen}
          size="sm"
          variant="secondary"
        />
      </StudioSetting>
      <StudioSetting hint={words.whatsNewHint} name={words.whatsNew}>
        <Button
          href={WhatsNewAddress}
          label={words.whatsNewOpen}
          size="sm"
          variant="secondary"
        />
      </StudioSetting>
    </StudioSettingsGroup>
  );
}
