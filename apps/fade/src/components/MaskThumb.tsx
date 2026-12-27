import type { Mask } from "@shikanime-studio/images";
import { LayerIcons } from "./icons";

/** Where an overlay shows, as light on dark. */
function lightOf(mask: Mask): string {
  switch (mask.kind) {
    case "linear":
      return `linear-gradient(${mask.angle}deg, black 25%, white 75%)`;
    case "radial":
      return "radial-gradient(white 15%, black 65%)";
    case "all":
    case "brush":
      return "black";
  }
}

/** The shape of a mask, in the size of an icon. */
export function MaskThumb({ mask }: { mask: Mask }) {
  const isInverted = mask.kind !== "all" && mask.inverted;
  // The others are drawn as they are, turned and all.
  const Icon =
    mask.kind === "all" || mask.kind === "brush"
      ? LayerIcons[mask.kind]
      : null;
  return (
    <span
      aria-hidden
      className="border-border flex h-8 w-6 shrink-0 items-center justify-center border text-white"
      style={{
        background: lightOf(mask),
        filter: isInverted ? "invert(1)" : undefined,
      }}
    >
      {Icon && <Icon className="h-3.5 w-3.5" />}
    </span>
  );
}
