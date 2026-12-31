import type { ReactNode } from "react";
import type { RenderLink } from "../navigation/StudioHeader";
import { useStudioWords } from "../../i18n/words";
import { SettingsIcon } from "../icons/SettingsIcon";
import { LookChoices } from "./LookChoices";
import { PanelKey } from "./PanelKey";

/**
 * The one key of the header for how an app looks and works. It opens the theme,
 * the language and the way to the settings page, in a window of any width.
 */
export function SettingsKey({
  href,
  install,
  renderLink,
}: {
  /** The settings page, in an app that has one. */
  href?: string | undefined;
  /** What puts the app on the device. */
  install?: ReactNode;
  renderLink: RenderLink;
}) {
  const words = useStudioWords();
  return (
    <PanelKey
      icon={<SettingsIcon />}
      id="studio-settings"
      label={words.settings}
    >
      <LookChoices />
      {install}
      {href === undefined
        ? null
        : renderLink({
            href,
            className: "studio-choice studio-choice--all",
            children: words.settingsAll,
          })}
    </PanelKey>
  );
}
