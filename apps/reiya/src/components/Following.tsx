import type { FollowingTab } from "../lib/following";
import { FOLLOWING_TABS } from "../lib/following";
import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  merchsAtom,
} from "../rpc/client";
import { GalleryContent } from "./Gallery";
import { Tabs } from "./Tabs";

const LABELS: Readonly<Record<FollowingTab, string>> = {
  merchs: "Merchs",
  events: "Events",
  artists: "Artists",
  characters: "Characters",
};

const ATOMS = {
  merchs: merchsAtom,
  events: eventsAtom,
  artists: artistsAtom,
  characters: charactersAtom,
};

const tabs = FOLLOWING_TABS.map((tab) => ({
  label: LABELS[tab],
  content: <GalleryContent atom={ATOMS[tab]} />,
}));

export function Following({
  tab = "merchs",
  onTab,
}: {
  tab?: FollowingTab | undefined;
  onTab: (tab: FollowingTab) => void;
}) {
  return (
    <Tabs
      defaultTab={LABELS.merchs}
      onSelect={(label) => {
        const next = FOLLOWING_TABS.find((name) => LABELS[name] === label);
        if (next) onTab(next);
      }}
      selected={LABELS[tab]}
      tabs={tabs}
    />
  );
}
