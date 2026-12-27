import type { FollowingTab } from "../../lib/following";
import { useWords } from "../../i18n/messages";
import { FOLLOWING_TABS } from "../../lib/following";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  merchsAtom,
} from "../../rpc/client";
import { GalleryContent } from "./Gallery";
import { Tabs } from "../Tabs";

const ATOMS = {
  merchs: merchsAtom,
  events: eventsAtom,
  artists: artistsAtom,
  characters: charactersAtom,
};

export function Following({
  tab = "merchs",
  onTab,
}: {
  tab?: FollowingTab | undefined;
  onTab: (tab: FollowingTab) => void;
}) {
  const t = useWords();
  return (
    <Tabs
      defaultTab="merchs"
      onSelect={onTab}
      selected={tab}
      tabs={FOLLOWING_TABS.map((value) => ({
        value,
        label: t(`kind.${value}`),
        content: <GalleryContent atom={ATOMS[value]} />,
      }))}
    />
  );
}
