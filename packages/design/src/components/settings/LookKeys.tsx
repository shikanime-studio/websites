import type { PageInLanguages } from "./LanguageChoices";
import { useEffect } from "react";
import { followBubbles } from "../../bubbles/bubbles";
import { useStudioWords } from "../../i18n/words";
import { Icon } from "../icons/Icon";
import { LanguageChoices } from "./LanguageChoices";
import { PanelKey } from "./PanelKey";
import { ThemeChoices } from "./ThemeChoices";

/**
 * The theme and the language, each behind a key of the header. A phone has no
 * room for two more keys, and has them behind that of the settings.
 */
export function LookKeys({ page }: { page?: PageInLanguages }) {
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
    </div>
  );
}

/** The same two in the panel of the settings, on a phone. */
export function LookChoices({ page }: { page?: PageInLanguages }) {
  return (
    <div className="studio-look-choices">
      <ThemeChoices />
      <LanguageChoices {...(page ? { page } : {})} />
    </div>
  );
}
