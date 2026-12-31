import type { LucideIcon } from "lucide-react";
import {
  Columns2,
  LayoutGrid,
  RectangleHorizontal,
  Swords,
} from "lucide-react";

/** The ways to look at the photos of the Library, as the address says them. */
export const Ways = ["grid", "one", "duel", "several"] as const;
export type Way = (typeof Ways)[number];

export const WayIcons: Readonly<Record<Way, LucideIcon>> = {
  grid: LayoutGrid,
  one: RectangleHorizontal,
  duel: Swords,
  several: Columns2,
};
