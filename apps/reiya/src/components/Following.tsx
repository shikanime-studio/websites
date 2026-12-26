import {
  artistsAtom,
  charactersAtom,
  eventsAtom,
  merchsAtom,
} from "../rpc/client";
import { GalleryContent } from "./Gallery";
import { Tabs } from "./Tabs";

const tabs = [
  { label: "Merchs", content: <GalleryContent atom={merchsAtom} /> },
  { label: "Events", content: <GalleryContent atom={eventsAtom} /> },
  { label: "Artists", content: <GalleryContent atom={artistsAtom} /> },
  { label: "Characters", content: <GalleryContent atom={charactersAtom} /> },
];

export function Following() {
  return <Tabs defaultTab="Merchs" tabs={tabs} />;
}
