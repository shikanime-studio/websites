import type { ColorRange, Mask } from "@shikanime-studio/images";
import { hueRgb } from "@shikanime-studio/images";
import { LayerIcons } from "../../lib/icons";

/** Where an overlay shows, as light on dark. */
function lightOf(mask: Mask): string {
  switch (mask.kind) {
    case "linear":
      return `linear-gradient(${mask.angle}deg, black 25%, white 75%)`;
    case "radial":
      return "radial-gradient(white 15%, black 65%)";
    case "all":
    case "brush":
    case "people":
      return "black";
  }
}

/** The hue in the middle of a range, or all of them. */
function colorOf({ hue, hueWidth }: ColorRange): string {
  const css = (turns: number) =>
    `rgb(${hueRgb(turns)
      .map((v) => Math.round(v * 255))
      .join(" ")})`;
  if (hueWidth < 1) return css(hue);
  const all = [0, 1, 2, 3, 4, 5, 6].map((sixth) => css(sixth / 6));
  return `linear-gradient(90deg, ${all.join(", ")})`;
}

/** The shape of a mask and the color of a range, in the size of an icon. */
export function MaskThumb({
  mask,
  range,
}: {
  mask: Mask;
  range: ColorRange | undefined;
}) {
  const isInverted = mask.kind !== "all" && mask.inverted;
  // The others are drawn as they are, turned and all.
  const kind = mask.kind === "all" && range ? "range" : mask.kind;
  const Icon = kind === "linear" || kind === "radial" ? null : LayerIcons[kind];
  return (
    <span
      aria-hidden
      className="border-border flex h-8 w-6 shrink-0 flex-col border"
    >
      <span
        className="flex min-h-0 flex-1 items-center justify-center text-white"
        style={{
          background: lightOf(mask),
          filter: isInverted ? "invert(1)" : undefined,
        }}
      >
        {Icon && <Icon className="h-3.5 w-3.5" />}
      </span>
      {range && (
        <span className="h-2.5" style={{ background: colorOf(range) }} />
      )}
    </span>
  );
}
