import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { chooseLanguage, useLanguage } from "../../i18n/current";
import { languageOf, languages } from "../../i18n/languages";
import { useStudioWords } from "../../i18n/words";
import { StudioSetting } from "./StudioSetting";

/** The language of every app. */
export function LanguageSetting() {
  const words = useStudioWords();
  const language = useLanguage();
  return (
    <StudioSetting name={words.language}>
      <SegmentedControl
        label={words.language}
        onChange={(value) => {
          const next = languageOf(value);
          if (next) chooseLanguage(next);
        }}
        value={language}
      >
        {languages.map(({ code, label }) => (
          <SegmentedControlItem key={code} label={label} value={code} />
        ))}
      </SegmentedControl>
    </StudioSetting>
  );
}
