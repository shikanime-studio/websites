import type { RenderLink } from "../navigation/StudioHeader";
import { useEffect } from "react";
import { followBubbles } from "../../bubbles/bubbles";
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
  renderLink,
}: {
  /** The settings page, in an app that has one. */
  href?: string | undefined;
  renderLink: RenderLink;
}) {
  const words = useStudioWords();
  useEffect(followBubbles, []);
  return (
    <PanelKey
      icon={<SettingsIcon />}
      id="studio-settings"
      label={words.settings}
    >
      <LookChoices />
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
