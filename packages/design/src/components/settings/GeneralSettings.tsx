import { LanguageSetting } from "./LanguageSetting";
import { StudioSettingsRows } from "./StudioSettingsRows";
import { ThemeSetting } from "./ThemeSetting";

/** What every app looks like, and in which language. */
export function GeneralSettings() {
  return (
    <StudioSettingsRows>
      <ThemeSetting />
      <LanguageSetting />
    </StudioSettingsRows>
  );
}
