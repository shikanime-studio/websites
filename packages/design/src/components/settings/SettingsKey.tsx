import type { RenderLink } from "../navigation/StudioHeader";
import { useStudioWords } from "../../i18n/words";
import { SettingsIcon } from "../icons/SettingsIcon";
import { StudioIconButton } from "../icons/StudioIconButton";
import { LookChoices } from "./LookKeys";
import { PanelKey } from "./PanelKey";

/**
 * The way to the settings page. On a phone it opens a panel first, with the
 * theme and the language, which have keys of their own in a wider window.
 */
export function SettingsKey({
  href,
  renderLink,
}: {
  href: string;
  renderLink: RenderLink;
}) {
  const words = useStudioWords();
  return (
    <>
      <span className="studio-settings-way">
        <StudioIconButton
          href={href}
          icon={<SettingsIcon />}
          label={words.settings}
          size="sm"
          variant="ghost"
        />
      </span>
      <span className="studio-settings-menu">
        <PanelKey
          icon={<SettingsIcon />}
          id="studio-settings"
          label={words.settings}
        >
          <LookChoices />
          {renderLink({
            href,
            className: "studio-choice studio-choice--all",
            children: words.settingsAll,
          })}
        </PanelKey>
      </span>
    </>
  );
}
