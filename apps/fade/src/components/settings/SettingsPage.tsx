import type { StudioSettingsEntry } from "@shikanime-studio/design/settings";
import type { Say } from "../../i18n/messages";
import type { SettingsSection } from "../../lib/settings-sections";
import { useAtomValue } from "@effect/atom-react";
import { StudioFrame } from "@shikanime-studio/design";
import { AppSettings } from "@shikanime-studio/foundation/settings";
import { useWords } from "../../i18n/messages";
import { ACCOUNTS_SITE } from "../../lib/config";
import { settingsSectionsAtom } from "../../lib/plugins/plugin-atoms";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";

/** As the list has it, in the language of the page. */
function entryOf(
  { id, title, hint, lede, within, icon: Icon, opens }: SettingsSection,
  search: string,
  t: Say,
): StudioSettingsEntry {
  const shown = {
    ...{ id, title: t(title), hint: t(hint) },
    icon: <Icon size={16} strokeWidth={1.5} />,
  };
  return "page" in opens
    ? { ...shown, href: `${opens.page}${search}` }
    : {
        ...shown,
        ...(lede ? { lede: t(lede) } : {}),
        ...(within === undefined ? {} : { within }),
        content: opens.render(),
      };
}

/** What holds for all photos. The open ones stay open behind this page. */
export function SettingsPage({
  search,
}: {
  /** Of the address, to lead back to where one was. */
  search: string;
}) {
  const t = useWords();
  const sections = useAtomValue(settingsSectionsAtom);
  const entriesOf = (group: SettingsSection["group"]) =>
    sections
      .filter((section) => section.group === group)
      .map((section) => entryOf(section, search, t));
  return (
    <StudioFrame header={<Navbar search={search} />} tabs={<TabBar />}>
      <AppSettings
        accountsSite={ACCOUNTS_SITE}
        app="fade"
        help={entriesOf("help")}
        search={search}
        sections={entriesOf("fade")}
      />
    </StudioFrame>
  );
}
