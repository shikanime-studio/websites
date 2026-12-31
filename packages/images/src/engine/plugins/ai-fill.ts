import { definePatchPlugin } from "../plugin";

/**
 * Covers what is painted with a picture that a model made for that place. The
 * picture is that of a rectangle around it, so it holds what is beside the
 * painted part too, and the mask says how much of it shows.
 */

const Unit = { min: 0, max: 1, step: 0.0001, group: "Fill" } as const;

export const aiFill = definePatchPlugin({
  id: "aifill",
  label: "Assistant fill",
  icon: "wand",
  controls: [
    {
      ...{ kind: "made", label: "Filled part", group: "Fill" },
      ...{ amount: "amount", area: ["left", "top", "width", "height"] },
    },
  ],
  params: {
    amount: { ...Unit, label: "Fill", default: 0, step: 1 },
    left: { ...Unit, label: "Left of the fill", default: 0 },
    top: { ...Unit, label: "Top of the fill", default: 0 },
    width: { ...Unit, label: "Width of the fill", default: 1 },
    height: { ...Unit, label: "Height of the fill", default: 1 },
  },
  area: ({ amount, left, top, width, height }) =>
    amount > 0 && width > 0 && height > 0 ? { left, top, width, height } : null,
});
