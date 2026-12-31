import type { SearchEntry } from "./search";
import {
  SettingsIcon,
  studioApps,
  StudioMark,
  studioSite,
} from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { chooseTheme, studioThemes } from "@shikanime-studio/design/settings";
import { AppsKey, SettingsKey } from "../pointing/whereabouts";

/** The themes, which every app and site has. */
export function useThemeEntries(): readonly SearchEntry[] {
  const words = useStudioWords();
  return studioThemes.map((theme) => ({
    ...{ id: `theme:${theme}`, group: words.settings, icon: <SettingsIcon /> },
    label: words.searchTheme.replace("{theme}", words[`theme.${theme}`]),
    isSearchedOnly: true,
    where: [SettingsKey],
    run: () => chooseTheme(theme),
  }));
}

/** The studio and its other apps, behind the name of this one. */
export function useAppEntries(app: string): readonly SearchEntry[] {
  const words = useStudioWords();
  return [studioSite, ...studioApps]
    .filter(({ name }) => name !== app)
    .map(({ name, href }) => ({
      ...{ id: `app:${name}`, group: words.studioApps, label: name },
      detail: words[`purpose.${name}`],
      icon: <StudioMark app={name} size={16} />,
      isSearchedOnly: true,
      leadsTo: href,
      where: [AppsKey],
      run: () => window.location.assign(href),
    }));
}
