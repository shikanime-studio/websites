import { useStudioWords } from "../../i18n/words";
import { legalPages, ownLegalPath } from "../../legal/legal";
import { StudioSettingsRows } from "./StudioSettingsRows";
import { StudioSettingWay } from "./StudioSettingWay";

/** The pages every app goes by. */
export function LegalSettings() {
  const words = useStudioWords();
  return (
    <StudioSettingsRows>
      {legalPages.map((page) => (
        <StudioSettingWay
          key={page}
          href={ownLegalPath(page)}
          name={words[`legal.${page}`]}
        />
      ))}
    </StudioSettingsRows>
  );
}
