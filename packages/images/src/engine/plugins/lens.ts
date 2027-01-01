import { curveValue } from "../../codec/sensor/lens-profile";
import { defineLensPlugin } from "../plugin";

/** What the sliders do at most, at a corner. */
const MostBend = 0.12;
const MostFringe = 0.003;
const MostShade = 0.6;
/** As a fraction of the distance, from the middle to an edge twice over. */
const MostLean = 0.4;

const amount = { default: 0, min: -1, max: 1, step: 0.01 };

/** Undoes what the lens did. The camera knows most of it, the rest is by eye. */
export const lens = defineLensPlugin({
  id: "lens",
  label: "Lens",
  icon: "aperture",
  hint: "The camera's correction is for RAW photos. Others already have it.",
  params: {
    profile: {
      ...{ label: "Camera's correction", default: 1 },
      ...{ min: 0, max: 1, step: 0.01 },
    },
    distortion: { label: "Distortion", ...amount },
    vertical: { label: "Vertical perspective", ...amount },
    horizontal: { label: "Horizontal perspective", ...amount },
    shade: { label: "Dark corners", ...amount },
    red: { label: "Red fringe", ...amount },
    blue: { label: "Blue fringe", ...amount },
  },
  lens: (known, params) => {
    const profile = (curve: "distortion" | "red" | "blue", at: number) =>
      known ? params.profile * curveValue(known[curve], at) : 0;
    return {
      // Walls lean in at the top of a photo taken from below.
      lean: [params.horizontal * MostLean, 0 - params.vertical * MostLean],
      distortion: (at) =>
        profile("distortion", at) - params.distortion * MostBend * at ** 2,
      red: (at) => profile("red", at) + params.red * MostFringe,
      blue: (at) => profile("blue", at) + params.blue * MostFringe,
      light: (at) => {
        const arrived = known ? curveValue(known.light, at) : 1;
        const shade = params.shade * MostShade * at ** 2;
        return (
          (1 + params.profile * (arrived - 1)) *
          (shade > 0 ? 1 - shade : 1 / (1 + shade))
        );
      },
    };
  },
});
