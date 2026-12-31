import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { ComponentType } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { StudioApps, StudioMark, StudioSkip } from "@shikanime-studio/design";
import { studioSite } from "@shikanime-studio/design/apps";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { RouterLink } from "@shikanime-studio/design/router";
import { StudioSettingsPanel } from "@shikanime-studio/design/settings";
import { ClientOnly, useLocation } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { sections } from "../../data/sections";
import { useSectionOnShow } from "../../hooks/useSectionOnShow";
import { useWords } from "../../i18n/messages";

/**
 * Comes after the page, which is read without it too. The header keeps its
 * place, and stays as it is when it can't be loaded.
 */
const SiteUser = lazy<ComponentType>(() =>
  import("./SiteUser").then(
    ({ SiteUser }) => ({ default: SiteUser }),
    () => ({ default: () => null }),
  ),
);

/** The bar over every page, which leads to the sections of the front page. */
export function SiteHeader({ language }: { language: Language }) {
  const shared = useStudioWords();
  const page = useLocation({ select: ({ pathname }) => pathname });
  const home = pathIn(language, "/");
  // The sections are on the front page only. The other pages lead there.
  const front = pathIn(language, page) === home ? "" : home;
  return (
    <>
      <div aria-hidden="true" className="studio-blueprint ground" />
      <header className="studio-header">
        <StudioSkip />
        <div className="studio-shell studio-header__bar">
          <div className="studio-brand">
            <Tooltip content={shared.home}>
              <RouterLink
                aria-label={studioSite.name}
                className="studio-brand__home"
                href={home}
              >
                <StudioMark size={24} />
              </RouterLink>
            </Tooltip>
            <StudioApps current={studioSite.name} />
          </div>
          <SectionLinks front={front} />
          <div className="studio-header__actions">
            <StudioSettingsPanel language={language} page={page} />
            <div className="studio-header__user">
              <ClientOnly>
                <Suspense>
                  <SiteUser />
                </Suspense>
              </ClientOnly>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}

/** The sections of the front page, with the one on show marked. */
function SectionLinks({ front }: { front: string }) {
  const words = useWords();
  const shared = useStudioWords();
  const onShow = useSectionOnShow();
  const links = [
    { id: "home", label: shared.home },
    ...sections.map(({ id }) => ({ id, label: words[id] })),
  ];
  return (
    <nav aria-label={words.sections} className="studio-header__links">
      {links.map(({ id, label }) => (
        <RouterLink
          aria-current={id === onShow ? "true" : undefined}
          className="studio-nav-link"
          data-section-link={id}
          href={`${front}#${id}`}
          key={id}
        >
          {label}
        </RouterLink>
      ))}
    </nav>
  );
}
