import { Button } from "@astryxdesign/core/Button";
import { StudioSetting } from "@shikanime-studio/design/settings";
import { useWords } from "../../i18n/messages";

/** The way to the page that manages them. */
export function PluginSettings({ search }: { search: string }) {
  const t = useWords();
  return (
    <StudioSetting hint={t("plugins.manageWhy")} name={t("plugins.installed")}>
      <Button
        href={`/plugins${search}`}
        label={t("plugins.manage")}
        size="sm"
        variant="secondary"
      />
    </StudioSetting>
  );
}
