import type { Line, Part, Space } from "@shikanime-studio/design/tiles/grid";
import type { MessageKey } from "../../i18n/messages";
import type { Panel } from "./panel-atoms";
import { previewPart } from "@shikanime-studio/design/tiles/grid";
import { FilterId, SideWidth } from "./panels";
import { edit, library } from "./places";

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
const about = ["info", "camera", "files"];
const project = ["project", "sort", "match", "copy"];

const under = ["steps", "presets"];

/** Photos and versions, as icons at the left. */
const foldedLeft = line("column", [
  folded(["photos"]),
  folded(["versions", "ask"]),
]);

/**
 * None of them puts a panel at another side than Fade does: they only say what
 * is open, so that everything is found where it was.
 */
const editing: readonly Omit<ReadyLayout, "place">[] = [
  {
    id: "simple",
    title: "layout.simple",
    startsIn: "any",
    grid: line("row", [
      foldedLeft,
      line("column", [previewPart, folded(under)]),
      line(
        "column",
        [folded([...waves, "vectorscope"]), open(["tools"])],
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
      open(["tools"], right),
    ]),
  },
];

const browsing: readonly Omit<ReadyLayout, "place">[] = [
  {
    id: "details",
    title: "details",
    startsIn: "medium",
    grid: line("row", [
      previewPart,
      line("column", [open(about, 220), open(project)], right),
    ]),
  },
  {
    id: "sort",
    title: "layout.sort",
    startsIn: "medium",
    grid: line("row", [
      open([FilterId], left),
      previewPart,
      line(
        "column",
        [open(about, 220), { ...open(project), front: "sort" }],
        right,
      ),
    ]),
  },
];

/** What Fade offers besides the way that it starts. */
export const readyLayouts: readonly ReadyLayout[] = [
  ...editing.map((one) => ({ ...one, place: edit.id })),
  ...browsing.map((one) => ({ ...one, place: library.id })),
];
