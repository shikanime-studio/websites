import { useId } from "react";
import { useStudioWords } from "../../i18n/words";
import { chooseTheme, useStudioTheme } from "../../settings/current-theme";
import { studioThemes } from "../../settings/theme";
import { Choices } from "./Choices";

/** Light, dark, or as the device is, in every app. */
export function ThemeChoices() {
  const words = useStudioWords();
  return (
    <Choices
      chosen={useStudioTheme()}
      labelOf={(theme) => words[`theme.${theme}`]}
      name={useId()}
      onChoose={chooseTheme}
      title={words.theme}
      values={studioThemes}
    />
  );
}
