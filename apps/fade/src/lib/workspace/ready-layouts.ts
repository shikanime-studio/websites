import type { Line, Part, Space } from "@shikanime-studio/design/tiles/grid";
import type { MessageKey } from "../../i18n/messages";
import type { Panel } from "./panel-atoms";
import { previewPart } from "@shikanime-studio/design/tiles/grid";
import { AsideId, FilterId, SideWidth, ToolsId } from "./panels";
import { photos } from "./places";

/** A layout that Fade comes with, for one kind of work. */
export interface ReadyLayout {
  readonly id: string;
  readonly place: string;
  readonly title: MessageKey;
  /** The least window that it has room in. */
  readonly startsIn: Panel["startsIn"];
  readonly grid: Part;
}

const line = (
  axis: Line["axis"],
  parts: readonly Part[],
  size?: number,
): Line => ({ _tag: "line", axis, parts, size });

/** Whether it is folded is said for each, so that no window folds others. */
const open = (panels: readonly string[], size?: number): Space => ({
  ...{ _tag: "space", panels, isFolded: false, size },
});
const folded = (panels: readonly string[]): Space => ({
  ...{ _tag: "space", panels, isFolded: true },
});

const { left, right } = SideWidth;
const waves = ["histogram", "waveform", "parade"];
const scopes = [...waves, "vectorscope"];
/** What is seldom asked for, folded under the tools. */
const aside = [AsideId, "info", "match", "copy"];
const besidesInfo = aside.filter((id) => id !== "info");
const under = ["steps", "presets"];

/** Versions, as icons at the left. */
const foldedLeft = folded(["versions", "ask"]);

/**
 * None of them puts a panel at another side than Fade does, but for the filter:
 * they only say what is open, so that everything is found where it was.
 */
const layouts: readonly Omit<ReadyLayout, "place">[] = [
  {
    id: "simple",
    title: "layout.simple",
    startsIn: "any",
    grid: line("row", [
      foldedLeft,
      line("column", [previewPart, folded(under)]),
      line("column", [folded(scopes), open([ToolsId]), folded(aside)], right),
    ]),
  },
  {
    id: "choose",
    title: "layout.choose",
    startsIn: "wide",
    grid: line("row", [
      foldedLeft,
      open([FilterId], left),
      line("column", [previewPart, folded(under)]),
      line(
        "column",
        [open(["info"]), folded([...scopes, ToolsId, ...besidesInfo])],
        right,
      ),
    ]),
  },
  {
    id: "color",
    title: "layout.color",
    startsIn: "wide",
    grid: line("row", [
      foldedLeft,
      line("column", [previewPart, open(under, 120)]),
      line(
        "column",
        [open(["vectorscope"]), { ...open(waves, 400), front: "waveform" }],
        right,
      ),
      line("column", [open([ToolsId]), folded(aside)], right),
    ]),
  },
  {
    id: "export",
    title: "workspace.export",
    startsIn: "any",
    grid: line("row", [
      foldedLeft,
      line("column", [previewPart, folded(under)]),
      line(
        "column",
        [open([AsideId]), folded([...scopes, ToolsId, ...aside.slice(1)])],
        right,
      ),
    ]),
  },
];

/** What Fade offers besides the way that it starts. */
export const readyLayouts: readonly ReadyLayout[] = layouts.map((one) => ({
  ...one,
  place: photos.id,
}));
