import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useLanguage } from "../../i18n/current";
import { useStudioWords } from "../../i18n/words";
import { legalAddress, legalPages } from "../../legal/legal";
import {
  chooseMeasuring,
  useMeasuring,
} from "../../measuring/current-measuring";
import { measuringAnswers, measuringOf } from "../../measuring/measuring";
import { StudioSetting } from "./StudioSetting";
import { StudioSettingsRows } from "./StudioSettingsRows";
import { StudioSettingWay } from "./StudioSettingWay";

/** Whether visits may be recorded, and the pages every app goes by. */
export function LegalSettings() {
  const words = useStudioWords();
  const language = useLanguage();
  const answer = useMeasuring();
  return (
    <StudioSettingsRows>
      <StudioSetting hint={words.measuringHint} name={words.measuring}>
        <SegmentedControl
          label={words.measuring}
          onChange={(value) => {
            const next = measuringOf(value);
            if (next) chooseMeasuring(next);
          }}
          value={answer === "yes" ? "yes" : "no"}
        >
          {measuringAnswers.map((each) => (
            <SegmentedControlItem
              key={each}
              label={words[`measuring.${each}`]}
              value={each}
            />
          ))}
        </SegmentedControl>
      </StudioSetting>
      {legalPages.map((page) => (
        <StudioSettingWay
          key={page}
          href={legalAddress(page, language)}
          name={words[`legal.${page}`]}
        />
      ))}
    </StudioSettingsRows>
  );
}
