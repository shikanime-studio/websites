import type { ReactNode } from "react";
import type { StudioPathLevel } from "../navigation/StudioPath";
import { useStudioWords } from "../../i18n/words";
import { StudioPath } from "../navigation/StudioPath";
import { PageShell } from "../page/PageShell";
import { StudioPageHeader } from "../page/StudioPageHeader";
import { LanguageSetting } from "./LanguageSetting";
import { LegalSettings } from "./LegalSettings";
import { StudioSettingsGroup } from "./StudioSettingsGroup";
import { ThemeSetting } from "./ThemeSetting";

/**
 * The settings page of every app: first what all of them share, then the app's
 * own groups, each a `StudioSettingsGroup`, and at the end what they agree to.
 * What is `above` makes the line that leads back; Fade leaves it out, for the
 * room.
 */
export function StudioSettings({
  above,
  children,
}: {
  /** The pages that lead here, after the first page. */
  above?: readonly StudioPathLevel[];
  /** The groups of the app's own settings. */
  children?: ReactNode;
}) {
  const words = useStudioWords();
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
            <ThemeSetting />
            <LanguageSetting />
          </StudioSettingsGroup>
          {children}
          <LegalSettings />
        </div>
      </PageShell>
    </>
  );
}
