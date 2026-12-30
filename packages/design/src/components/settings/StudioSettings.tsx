import type {
  StudioSettingsEntry,
  StudioSettingsList,
  StudioSettingsSection,
} from "../../settings/sections";
import type { StudioPathLevel } from "../navigation/StudioPath";
import { useLocation, useSearch } from "@tanstack/react-router";
import { useStudioWords } from "../../i18n/words";
import { RouterLink } from "../../router/RouterLink";
import {
  sectionAddress,
  sectionInAddress,
  sectionNamed,
} from "../../settings/sections";
import { Icon } from "../icons/Icon";
import { StudioPath } from "../navigation/StudioPath";
import { PageShell } from "../page/PageShell";
import { StudioPageHeader } from "../page/StudioPageHeader";
import { LegalSettings } from "./LegalSettings";
import { SettingsList } from "./SettingsList";
import { SettingsSection } from "./SettingsSection";

/**
 * The settings page of every app: a list of sections, and the one that is open.
 * The list begins with what all apps share, and goes on with the app's own. The
 * open section is in the address, as `?section=drive`, which the route has to
 * let through. The theme and the language are in the header. A phone shows the list first, and then the section in its place.
 *
 * What is `above` makes the line that leads back; Fade leaves it out, for the
 * room.
 */
export function StudioSettings({
  above,
  everywhere = [],
  lists = [],
}: {
  /** The pages that lead here, after the first page. */
  above?: readonly StudioPathLevel[];
  /** More that every app has, before the legal settings. */
  everywhere?: readonly StudioSettingsEntry[];
  /** The app's own settings, in one or more groups. */
  lists?: readonly StudioSettingsList[];
}) {
  const words = useStudioWords();
  const { pathname, searchStr } = useLocation();
  const search: Record<string, unknown> = useSearch({ strict: false });
  const addressOf = (section?: string) =>
    sectionAddress(pathname, searchStr, section);

  const legal: StudioSettingsSection = {
    id: "legal",
    title: words.legal,
    hint: words.legalHint,
    icon: (
      <Icon>
        <path d="M8 1.5l5.5 2V8c0 3.5-2.5 5.5-5.5 6.5C5 13.5 2.5 11.5 2.5 8V3.5z" />
      </Icon>
    ),
    content: <LegalSettings />,
  };
  const all = [
    {
      title: words.settingsEverywhere,
      entries: [...everywhere, legal],
    },
    ...lists,
  ];
  const chosen = sectionNamed(all, search[sectionInAddress]);
  // Beside the list there is room for one, so the first is open.
  const [first = legal] = everywhere.filter((entry) => "content" in entry);
  const shown = chosen ?? first;
  const outer = sectionNamed(all, shown.within);

  return (
    <>
      {above ? (
        <StudioPath
          current={chosen?.title ?? words.settings}
          levels={
            chosen
              ? [...above, { href: addressOf(), label: words.settings }]
              : above
          }
        />
      ) : null}
      <PageShell>
        <div
          className="studio-settings-page"
          data-shows={chosen ? "section" : "list"}
        >
          <StudioPageHeader title={words.settings} />
          {above ? null : (
            <BackTo
              href={addressOf(outer?.id)}
              label={outer?.title ?? words.settingsAll}
            />
          )}
          <SettingsList
            addressOf={addressOf}
            here={(outer ?? shown).id}
            lists={all}
          />
          <SettingsSection key={shown.id} section={shown} />
        </div>
      </PageShell>
    </>
  );
}

/** On a phone, where the section is in the place of what led to it. */
function BackTo({ href, label }: { href: string; label: string }) {
  return (
    <RouterLink className="studio-settings-page__back" href={href}>
      <Icon>
        <path d="M10 3L5 8l5 5" />
      </Icon>
      {label}
    </RouterLink>
  );
}
