import { d, std } from "typegpu";
import { luma, rotateHue } from "../color-math";
import { defineColorPlugin } from "../plugin";

const unit = { default: 0, min: -1, max: 1, step: 0.01 } as const;

/** White balance and how strong colors are. */
export const color = defineColorPlugin({
  id: "color",
  label: "Color",
  icon: "droplet",
  workspace: "color",
  params: {
    temperature: { label: "Temperature", ...unit },
    tint: { label: "Tint", ...unit },
    vibrance: { label: "Vibrance", ...unit },
    saturation: { label: "Saturation", ...unit },
    hue: { label: "Hue", default: 0, min: -0.5, max: 0.5, step: 0.01 },
  },
  apply: (source, params) => {
    "use gpu";
    // Temperature trades blue for red, tint trades green for magenta.
    const warmth = params.temperature * 0.2;
    const magenta = params.tint * 0.2;
    const balanced = source.mul(
      d.vec3f(1 + warmth, 1 - magenta, 1 - warmth),
    );

    const turned = rotateHue(balanced, params.hue);

    // Vibrance acts most on the least saturated colors.
    const top = std.max(turned.x, turned.y, turned.z);
    const bottom = std.min(turned.x, turned.y, turned.z);
    const muted = 1 - std.saturate(top - bottom);
    const strength = (1 + params.saturation) * (1 + params.vibrance * muted);
    return std.mix(d.vec3f(luma(turned)), turned, strength);
  },
});
