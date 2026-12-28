import type { ReactNode } from "react";
import type { StudioPathLevel } from "../components/navigation/StudioPath";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useId } from "react";
import { Icon } from "../components/icons/Icon";
import { StudioPath } from "../components/navigation/StudioPath";
import { PageShell } from "../components/page/PageShell";
import { StudioPageHeader } from "../components/page/StudioPageHeader";
import { chooseLanguage, useLanguage } from "../i18n/current";
import { languageOf, languages } from "../i18n/languages";
import { useStudioWords } from "../i18n/words";
import { legalAddress, legalPages } from "../legal/legal";
import { chooseMeasuring, useMeasuring } from "../measuring/current-measuring";
import { measuringAnswers, measuringOf } from "../measuring/measuring";
import { chooseTheme, useStudioTheme } from "./current-theme";
import { studioThemes, themeOf } from "./theme";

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

/**
 * The settings page of every app: first what all of them share, then the app's
 * own groups, each a `StudioSettingsGroup`, and at the end what they agree to.
 * What is
 * `above` makes the line that leads back; Fade leaves it out, for the room.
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
          <LegalSettings />
        </div>
      </PageShell>
    </>
  );
}

/** Whether visits may be recorded, and the pages every app goes by. */
function LegalSettings() {
  const words = useStudioWords();
  const language = useLanguage();
  const answer = useMeasuring();
  return (
    <StudioSettingsGroup title={words.legal}>
      <StudioSetting hint={words.measuringHint} name={words.measuring}>
        <SegmentedControl
          label={words.measuring}
          onChange={(value) => {
            const next = measuringOf(value);
            if (next) chooseMeasuring(next);
          }}
          value={answer === "yes" ? "yes" : "no"}
        >
          {measuringAnswers.map((each) => (
            <SegmentedControlItem
              key={each}
              label={words[`measuring.${each}`]}
              value={each}
            />
          ))}
        </SegmentedControl>
      </StudioSetting>
      <ul className="studio-legal">
        {legalPages.map((page) => (
          <li key={page}>
            <a href={legalAddress(page, language)}>{words[`legal.${page}`]}</a>
          </li>
        ))}
      </ul>
    </StudioSettingsGroup>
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
