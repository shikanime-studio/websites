import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useStudioWords } from "../../i18n/words";
import { chooseTheme, useStudioTheme } from "../../settings/current-theme";
import { studioThemes, themeOf } from "../../settings/theme";
import { Icon } from "../icons/Icon";
import { StudioSetting } from "./StudioSetting";

const themeIcons = {
  system: (
    <Icon>
      <path d="M2 3h12v8H2zM5.5 14h5M8 11v3" />
    </Icon>
  ),
  light: (
    <Icon>
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
    </Icon>
  ),
  dark: (
    <Icon>
      <path d="M13.5 9.5A6 6 0 0 1 6.5 2.5a6 6 0 1 0 7 7z" />
    </Icon>
  ),
};

/** Light, dark, or as the device is. */
export function ThemeSetting() {
  const words = useStudioWords();
  return (
    <StudioSetting hint={words.themeHint} name={words.theme}>
      <SegmentedControl
        label={words.theme}
        onChange={(value) => {
          const next = themeOf(value);
          if (next) chooseTheme(next);
        }}
        value={useStudioTheme()}
      >
        {studioThemes.map((theme) => (
          <SegmentedControlItem
            icon={themeIcons[theme]}
            key={theme}
            label={words[`theme.${theme}`]}
            value={theme}
          />
        ))}
      </SegmentedControl>
    </StudioSetting>
  );
}
