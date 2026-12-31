import type { Language } from "@shikanime-studio/design/i18n";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { StudioApps, StudioMark, studioSite } from "@shikanime-studio/design";
import { StudioSettingsPanel } from "@shikanime-studio/design/settings";
import { useLocation } from "@tanstack/react-router";

/**
 * The header of every app, for one without a first page of its own, or anyone
 * to sign in: the logo leads to the studio.
 */
export function Navbar({
  name,
  language,
}: {
  name: string;
  language: Language;
}) {
  const page = useLocation({ select: ({ pathname }) => pathname });
  return (
    <header className="studio-header">
      <div className="studio-shell studio-header__bar">
        <div className="studio-brand">
          <Tooltip content={studioSite.name}>
            <a
              aria-label={studioSite.name}
              className="studio-brand__home"
              href={studioSite.href}
            >
              <StudioMark app={name} size={24} />
            </a>
          </Tooltip>
          <StudioApps current={name} />
        </div>
        <div className="studio-header__actions">
          <StudioSettingsPanel language={language} page={page} />
        </div>
      </div>
    </header>
  );
}
