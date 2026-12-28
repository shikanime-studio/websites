import { Button } from "@astryxdesign/core/Button";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";

/** The way to what works in this browser. */
export function CompatibilitySettings() {
  const t = useWords();
  return (
    <StudioSetting hint={t("compat.hint")} name={t("compat.here")}>
      <Button
        href="/compatibility"
        label={t("compat.see")}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}
