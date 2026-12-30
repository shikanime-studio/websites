import type { Language } from "../../i18n/languages";
import { languageCookie } from "../../i18n/cookie";
import { languages } from "../../i18n/languages";
import { pathIn } from "../../i18n/paths";
import { useStudioWords } from "../../i18n/words";
import { legalAddress, legalPages } from "../../legal/legal";
import {
  chooseMeasuring,
  useMeasuring,
} from "../../measuring/current-measuring";
import { measuringAnswers } from "../../measuring/measuring";
import { RouterLink } from "../../router/RouterLink";
import { chooseTheme, useStudioTheme } from "../../settings/current-theme";
import { studioThemes } from "../../settings/theme";
import { Icon } from "../icons/Icon";

/** One of a few answers, the chosen one with its light on. */
function Choices<Value extends string>({
  name,
  title,
  values,
  chosen,
  labelOf,
  onChoose,
}: {
  name: string;
  title: string;
  values: readonly Value[];
  chosen: Value;
  labelOf: (value: Value) => string;
  onChoose: (value: Value) => void;
}) {
  return (
    <fieldset className="studio-choices">
      <legend className="studio-label">{title}</legend>
      {values.map((value) => (
        <label className="studio-choice" key={value}>
          <input
            checked={value === chosen}
            name={name}
            onChange={() => onChoose(value)}
            type="radio"
            value={value}
          />
          {labelOf(value)}
        </label>
      ))}
    </fieldset>
  );
}

function LanguageLinks({
  language,
  page,
}: {
  language: Language;
  page: string;
}) {
  const words = useStudioWords();
  return (
    <nav aria-label={words.language} className="studio-choices">
      <p aria-hidden="true" className="studio-label">
        {words.language}
      </p>
      {languages.map(({ code, label }) => (
        <RouterLink
          aria-current={code === language ? "true" : undefined}
          className="studio-choice"
          href={pathIn(code, page)}
          hrefLang={code}
          key={code}
          lang={code}
          // The link leads there by itself. This keeps the choice, for every
          // app.
          onClick={({ currentTarget }) => {
            document.cookie = languageCookie(code, window.location);
            currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
          }}
        >
          {label}
        </RouterLink>
      ))}
    </nav>
  );
}

/**
 * The settings that all apps share, for an app that has nothing of its own to
 * set and whose pages have an address in each language: they open over the page.
 * `StudioSettings` is the page of the others. The browser opens and closes it,
 * so it works before the page's scripts have run.
 */
export function StudioSettingsPanel({
  language,
  page,
}: {
  /** The language of the page. */
  language: Language;
  /** The address of the page, in any language. */
  page: string;
}) {
  const words = useStudioWords();
  const theme = useStudioTheme();
  const measuring = useMeasuring();
  return (
    <>
      <button
        aria-label={words.settings}
        className="studio-settings-key"
        data-bubble={words.settings}
        popoverTarget="studio-settings"
        type="button"
      >
        <Icon>
          <path d="M2 4.5h6M12 4.5h2M2 11.5h2M8 11.5h6" />
          <circle cx="10" cy="4.5" r="2" />
          <circle cx="6" cy="11.5" r="2" />
        </Icon>
      </button>
      <section
        aria-label={words.settings}
        className="studio-settings-panel"
        id="studio-settings"
        popover="auto"
      >
        <Choices
          chosen={theme}
          labelOf={(value) => words[`theme.${value}`]}
          name="studio-theme"
          onChoose={chooseTheme}
          title={words.theme}
          values={studioThemes}
        />
        <LanguageLinks language={language} page={page} />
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
            </a>
          ))}
        </nav>
      </section>
    </>
  );
}
