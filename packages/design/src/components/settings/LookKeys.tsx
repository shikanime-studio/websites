import type { PageInLanguages } from "./LanguageChoices";
import { useEffect } from "react";
import { followBubbles } from "../../bubbles/bubbles";
import { useStudioWords } from "../../i18n/words";
import { Icon } from "../icons/Icon";
import { LanguageChoices } from "./LanguageChoices";
import { PanelKey } from "./PanelKey";
import { ThemeChoices } from "./ThemeChoices";

interface Look {
  /** The page, where it has an address in each language. */
  page?: PageInLanguages;
  /** `false` for a site in one language, which has none to choose. */
  isTranslated?: boolean;
}

/**
 * The theme and the language, each behind a key of the header. A phone has no
 * room for two more keys, and has them behind that of the settings.
 */
export function LookKeys({ page, isTranslated = true }: Look) {
  const words = useStudioWords();
  useEffect(followBubbles, []);
  return (
    <div className="studio-look-keys">
      <PanelKey
        icon={
          <Icon>
            <circle cx="8" cy="8" r="6" />
            <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
          </Icon>
        }
        id="studio-theme"
        label={words.theme}
      >
        <ThemeChoices />
      </PanelKey>
      {isTranslated && (
        <PanelKey
          icon={
            <Icon>
              <circle cx="8" cy="8" r="6" />
              <ellipse cx="8" cy="8" rx="2.5" ry="6" />
              <path d="M2 8h12" />
            </Icon>
          }
          id="studio-language"
          label={words.language}
        >
          <LanguageChoices {...(page ? { page } : {})} />
        </PanelKey>
      )}
    </div>
  );
}

/** The same two in the panel of the settings, on a phone. */
export function LookChoices({ page, isTranslated = true }: Look) {
  return (
    <div className="studio-look-choices">
      <ThemeChoices />
      {isTranslated && <LanguageChoices {...(page ? { page } : {})} />}
    </div>
  );
}
