import type { Language } from "../../i18n/languages";
import { useStudioWords } from "../../i18n/words";
import { legalAddress, legalPages } from "../../legal/legal";
import {
  chooseMeasuring,
  useMeasuring,
} from "../../measuring/current-measuring";
import { measuringAnswers } from "../../measuring/measuring";
import { SettingsIcon } from "../icons/SettingsIcon";
import { StudioLeaving } from "../navigation/StudioLeaving";
import { Choices } from "./Choices";
import { LookChoices, LookKeys } from "./LookKeys";
import { PanelKey } from "./PanelKey";

/**
 * The end of the header of an app that has nothing of its own to set and whose
 * pages were written ahead of time: the theme, the language, and the settings,
 * which open over the page. `StudioSettings` is the page of the others.
 */
export function StudioSettingsPanel({
  language,
  page,
}: {
  /** The language of the page. */
  language: Language;
  /**
   * The address of the page, in any language. Left out by a site that is
   * written in one.
   */
  page?: string;
}) {
  const words = useStudioWords();
  const measuring = useMeasuring();
  const look =
    page === undefined
      ? { isTranslated: false }
      : { page: { language, path: page } };
  return (
    <>
      <LookKeys {...look} />
      <PanelKey
        icon={<SettingsIcon />}
        id="studio-settings"
        label={words.settings}
      >
        <LookChoices {...look} />
        <Choices
          chosen={measuring === "yes" ? "yes" : "no"}
          labelOf={(value) => words[`measuring.${value}`]}
          name="studio-measuring"
          onChoose={chooseMeasuring}
          title={words.measuring}
          values={measuringAnswers}
        />
        <nav aria-label={words.legal} className="studio-choices">
          <p aria-hidden="true" className="studio-label">
            {words.legal}
          </p>
          {legalPages.map((each) => (
            <a
              className="studio-choice"
              href={legalAddress(each, language)}
              key={each}
            >
              {words[`legal.${each}`]}
              <StudioLeaving to={legalAddress(each, language)} />
            </a>
          ))}
        </nav>
      </PanelKey>
    </>
  );
}
