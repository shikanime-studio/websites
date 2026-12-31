import type { MessageKey } from "../../i18n/messages";
import type { Line, Part, Space } from "./grid";
import type { Panel } from "./panel-atoms";
import { previewPart } from "./grid";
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

const editing: readonly Omit<ReadyLayout, "place">[] = [
  {
    id: "simple",
    title: "layout.simple",
    startsIn: "any",
    grid: line("row", [
      line("column", [
        previewPart,
        folded([
          "photos",
          "versions",
          "ask",
          "steps",
          "histogram",
          "waveform",
          "parade",
          "vectorscope",
        ]),
      ]),
      open(["tools"], 300),
    ]),
  },
  {
    id: "color",
    title: "layout.color",
    startsIn: "wide",
    grid: line("column", [
      line("row", [
        open(["versions", "ask"], 200),
        line(
          "column",
          [open(["vectorscope"]), open(["waveform", "parade", "histogram"])],
          240,
        ),
        previewPart,
        open(["steps"], 240),
      ]),
      open(["color", "effects", "tools"], 320),
      folded(["photos"]),
    ]),
  },
  {
    id: "retouch",
    title: "layout.retouch",
    startsIn: "medium",
    grid: line("row", [
      open(["versions", "ask"], 220),
      line("column", [
        previewPart,
        folded([
          "photos",
          "steps",
          "histogram",
          "waveform",
          "parade",
          "vectorscope",
        ]),
      ]),
      open(["frame", "tools"], 320),
    ]),
  },
  {
    id: "sort",
    title: "layout.sort",
    startsIn: "medium",
    grid: line("row", [
      open(["photos"], 380),
      previewPart,
      folded([
        "tools",
        "versions",
        "ask",
        "steps",
        "histogram",
        "waveform",
        "parade",
        "vectorscope",
      ]),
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
      line(
        "column",
        [
          open(["info", "camera", "files"], 260),
          open(["project", "sort", "match", "copy", "drive"]),
        ],
        300,
      ),
    ]),
  },
  {
    id: "sort",
    title: "layout.sort",
    startsIn: "medium",
    grid: line("row", [
      open(["filter"], 260),
      previewPart,
      line(
        "column",
        [
          open(["sort", "match", "copy", "project", "drive"]),
          open(["info", "camera", "files"], 220),
        ],
        280,
      ),
    ]),
  },
];

/** What Fade offers besides the way that it starts. */
export const readyLayouts: readonly ReadyLayout[] = [
  ...editing.map((one) => ({ ...one, place: edit.id })),
  ...browsing.map((one) => ({ ...one, place: library.id })),
];
