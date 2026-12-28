import type { ReactNode } from "react";
import type { StudioPathLevel } from "../components/StudioPath";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useId } from "react";
import { MoonIcon, ScreenIcon, SunIcon } from "../components/icons";
import { PageShell } from "../components/PageShell";
import { StudioPageHeader } from "../components/StudioPageHeader";
import { StudioPath } from "../components/StudioPath";
import { chooseLanguage, useLanguage } from "../i18n/current";
import { languageOf, languages } from "../i18n/languages";
import { useStudioWords } from "../i18n/words";
import { chooseTheme, useStudioTheme } from "./current-theme";
import { studioThemes, themeOf } from "./theme";

const themeIcons = {
  system: <ScreenIcon />,
  light: <SunIcon />,
  dark: <MoonIcon />,
};

/**
 * The settings page of every app: first what all of them share, then the app's
 * own groups, each a `StudioSettingsGroup`. What is
 * `above` makes the way back; Fade leaves it out, and draws a longer one.
 */
export function StudioSettings({
  above,
  children,
}: {
  above?: readonly StudioPathLevel[];
  children?: ReactNode;
}) {
  const words = useStudioWords();
  const language = useLanguage();
  return (
    <>
      {above ? <StudioPath current={words.settings} levels={above} /> : null}
      <PageShell>
        <StudioPageHeader title={words.settings} />
        <div className="studio-settings">
          <StudioSettingsGroup
            hint={words.settingsShared}
            title={words.general}
          >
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
            <StudioSetting name={words.language}>
              <SegmentedControl
                label={words.language}
                onChange={(value) => {
                  const next = languageOf(value);
                  if (next) chooseLanguage(next);
                }}
                value={language}
              >
                {languages.map(({ code, label }) => (
                  <SegmentedControlItem key={code} label={label} value={code} />
                ))}
              </SegmentedControl>
            </StudioSetting>
          </StudioSettingsGroup>
          {children}
        </div>
      </PageShell>
    </>
  );
}

/** Settings of one subject, under its name. */
export function StudioSettingsGroup({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 className="studio-label studio-settings__title" id={id}>
        {title}
      </h2>
      {hint ? <p className="studio-setting__hint">{hint}</p> : null}
      {children}
    </section>
  );
}

/** One setting: its name, a line about it, and what sets it. */
export function StudioSetting({
  name,
  hint,
  children,
}: {
  name: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="studio-setting">
      <div>
        <span className="studio-setting__name">{name}</span>
        {hint ? <p className="studio-setting__hint">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}
