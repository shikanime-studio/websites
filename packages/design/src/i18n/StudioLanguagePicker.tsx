import { StudioLanguageMenu } from "../components/StudioLanguageMenu";
import { chooseLanguage, useLanguage } from "./current";
import { languages } from "./languages";
import { useStudioWords } from "./words";

/** The switch in the header of every app. What it is set to, they all follow. */
export function StudioLanguagePicker() {
  return (
    <StudioLanguageMenu
      label={useStudioWords().language}
      languages={languages}
      onChange={chooseLanguage}
      value={useLanguage()}
    />
  );
}
