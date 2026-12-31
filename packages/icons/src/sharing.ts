import type { AppName } from "@shikanime-studio/design/ports";
import {
  cubes,
  cubesTransform,
  cubesViewBox,
} from "@shikanime-studio/design/mark";
import { marks, markSize } from "@shikanime-studio/design/marks";
import { palette } from "@shikanime-studio/design/palette";
import { sharingPicture } from "@shikanime-studio/design/search/sharing-picture";

/**
 * Hakurei has a picture of its game instead, in its own look. The code of
 * Support is gone.
 */
type DrawnApp = Exclude<AppName, "hakurei" | "support">;

/**
 * The picture beside a link to a site. It has the name and no other words, as
 * one picture is for every language, and the title of the page stands under it.
 */
export const sharingNames = {
  accounts: "Accounts",
  boites: "Boites",
  docs: "Docs",
  fade: "Fade",
  links: "Links",
  reiya: "Reiya",
  sorties: "Sorties",
  transfert: "Transfert",
  www: "Shikanime Studio",
} as const satisfies Record<DrawnApp, string>;

const { width, height } = sharingPicture;
/** Where everything begins and ends. Some apps cut a little of each side. */
const margin = 90;
const markWidth = 300;
/** The mark has the left, and the name what is left of it. */
export const nameBox = {
  left: margin + markWidth + 70,
  width: width - margin * 2 - markWidth - 70,
} as const;

const ink = palette.ink[0];
const cell = 48;

const lines = (count: number, draw: (at: number) => string) =>
  Array.from({ length: count }, (_, index) => draw(index * cell)).join("");

const grid = `<path stroke="${ink}" stroke-opacity=".06" d="${
  lines(Math.ceil(width / cell), (x) => `M${String(x)}.5 0V${String(height)}`) +
  lines(Math.ceil(height / cell), (y) => `M0 ${String(y)}.5H${String(width)}`)
}"/>`;

const markOf = (app: DrawnApp): string => {
  const [viewBox, body] =
    app === "www"
      ? [
          cubesViewBox,
          `<g transform="${cubesTransform}">${cubes.map((d) => `<path d="${d}"/>`).join("")}</g>`,
        ]
      : [
          `0 0 ${String(markSize)} ${String(markSize)}`,
          `<path fill-rule="evenodd" d="${marks[app]}"/>`,
        ];
  const top = String((height - markWidth) / 2);
  const side = String(markWidth);
  return `<svg x="${String(margin)}" y="${top}" width="${side}" height="${side}" viewBox="${viewBox}" fill="${palette.signal[0]}">${body}</svg>`;
};

/** All of it but the name, which takes a font to draw. */
export const sharingGround = (app: DrawnApp): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"><path fill="${palette.canvas[0]}" d="M0 0h${String(width)}v${String(height)}H0z"/>${grid}${markOf(app)}</svg>`;
