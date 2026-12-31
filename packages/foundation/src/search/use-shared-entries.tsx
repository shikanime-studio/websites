import type { StudioHeaderLink, StudioHome } from "@shikanime-studio/design";
import type { SearchEntry } from "./search";
import {
  AssistantIcon,
  BellIcon,
  GuideIcon,
  HomeIcon,
  SettingsIcon,
  studioApps,
  StudioMark,
  studioSite,
} from "@shikanime-studio/design";
import {
  chooseLanguage,
  languages,
  useStudioWords,
} from "@shikanime-studio/design/i18n";
import { chooseTheme, studioThemes } from "@shikanime-studio/design/settings";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { useNavigate } from "@tanstack/react-router";
import { AssistantSection } from "../assistant/section";
import { GuideAddress } from "../guide/guide";
import {
  AppsKey,
  greyedPage,
  page,
  SettingsKey,
} from "../pointing/whereabouts";
import { useSectionEntries } from "./use-section-entries";

interface AppPages {
  /** The name of the app. */
  readonly app: string;
  readonly home: StudioHome;
  readonly pages: readonly StudioHeaderLink[];
  /** The page of the settings, with its search. */
  readonly settings: string;
}

/** The pages in the header. One that is greyed is shown, and says why. */
function usePageEntries({ app, home, pages }: AppPages) {
  const words = useStudioWords();
  const navigate = useNavigate();
  const all: readonly StudioHeaderLink[] = [
    { label: words.home, icon: <HomeIcon />, ...home },
    ...pages,
  ];
  return all.map(({ href, label, icon, disabledMessage }): SearchEntry => ({
    ...{ id: `page:${href}`, group: app, label, icon },
    detail: disabledMessage,
    // On a phone some are behind the name of the app.
    where: [
      disabledMessage === undefined ? page(href) : greyedPage(href),
      AppsKey,
    ],
    run: () => {
      if (disabledMessage === undefined) void navigate({ href });
    },
  }));
}

/** The settings that every app has. */
function useSettingEntries({ settings }: AppPages): readonly SearchEntry[] {
  const words = useStudioWords();
  const navigate = useNavigate();
  const sections = useSectionEntries(
    [
      { id: "notifications", title: words.news, icon: <BellIcon /> },
      {
        ...{ id: AssistantSection, title: words.assistant },
        icon: <AssistantIcon />,
      },
      { id: "legal", title: words.legal, icon: <SettingsIcon /> },
    ],
    settings,
  );
  const choice = { group: words.settings, icon: <SettingsIcon /> };
  return [
    {
      ...{ ...choice, id: "settings", label: words.settingsAll },
      where: [SettingsKey],
      run: () => void navigate({ href: settings }),
    },
    ...sections,
    ...studioThemes.map((theme) => ({
      ...{ ...choice, id: `theme:${theme}`, isSearchedOnly: true },
      label: words.searchTheme.replace("{theme}", words[`theme.${theme}`]),
      where: [SettingsKey],
      run: () => chooseTheme(theme),
    })),
    ...languages.map(({ code, label }) => ({
      ...{ ...choice, id: `language:${code}`, isSearchedOnly: true },
      label: words.searchLanguage.replace("{language}", label),
      where: [SettingsKey],
      run: () => chooseLanguage(code),
    })),
  ];
}

/** The pages of the guide, by what they are about. */
function useGuideEntries(): readonly SearchEntry[] {
  const words = useStudioWords();
  const navigate = useNavigate();
  return Pages.all.map(({ path, title }) => ({
    ...{ id: `guide:${path}`, group: words.guide, label: title },
    icon: <GuideIcon />,
    isSearchedOnly: true,
    where: [page(GuideAddress), AppsKey],
    run: () => void navigate({ href: Spot.toAddress(GuideAddress, { path }) }),
  }));
}

/** The studio and its other apps, behind the name of this one. */
function useAppEntries({ app }: AppPages): readonly SearchEntry[] {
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

/** What the search finds in every app. */
export function useSharedEntries(app: AppPages): readonly SearchEntry[] {
  return [
    ...usePageEntries(app),
    ...useSettingEntries(app),
    ...useGuideEntries(),
    ...useAppEntries(app),
  ];
}
