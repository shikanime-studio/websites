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
import { StudioSettingsGroup } from "./StudioSettingsGroup";

/** Whether visits may be recorded, and the pages every app goes by. */
export function LegalSettings() {
  const words = useStudioWords();
  const language = useLanguage();
  const answer = useMeasuring();
  return (
    <StudioSettingsGroup title={words.legal}>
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
      <ul className="studio-legal">
        {legalPages.map((page) => (
          <li key={page}>
            <a href={legalAddress(page, language)}>{words[`legal.${page}`]}</a>
          </li>
        ))}
      </ul>
    </StudioSettingsGroup>
  );
}
