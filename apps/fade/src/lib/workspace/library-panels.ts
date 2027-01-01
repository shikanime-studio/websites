import type { Panel } from "./panel-atoms";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { ListFilter } from "lucide-react";
import { FilterPanel } from "../../components/library/FilterPanel";
import { InfoPanel } from "../../components/library/InfoPanel";
import { toolIcon } from "../icons";
import { AsideId, AsideOrder, FilterId, SideWidth } from "./panels";

const infoPanel: Panel = {
  ...{ id: "info", title: "info", icon: toolIcon("info"), tabOf: AsideId },
  ...{ order: AsideOrder + 10, side: "right", places: ["edit"], stretch: 10 },
  ...{ width: SideWidth.right, height: 260, startsIn: "asked" },
  Show: InfoPanel,
};

export const libraryPanels: readonly Panel[] = [
  infoPanel,
  {
    ...{ id: FilterId, title: "filter", icon: ListFilter },
    // A key over the photos opens it, until it is given a place of its own.
    within: PreviewId,
    ...{ side: "left", places: ["edit"], order: 5, stretch: 10 },
    ...{ width: SideWidth.left, height: 260, startsIn: "any" },
    Show: FilterPanel,
  },
];
