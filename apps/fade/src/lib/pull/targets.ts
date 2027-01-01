import type { MessageKey } from "../../i18n/messages";
import type { PullTarget } from "./pull";
import { Equal } from "effect";
import { sameCurve } from "../edits/curve-picks";

/** What a drag on the photo can change, as it is offered over the photo. */
export interface Offer {
  readonly id: string;
  readonly label: MessageKey;
  readonly target: PullTarget;
}

const byHue = (group: string): PullTarget => ({
  ...{ kind: "curve", module: "mixer" },
  ...{ label: `Hue vs ${group}`, group },
});

export const Tone: PullTarget = {
  ...{ kind: "curve", module: "curve", label: "Tone curve", group: "All" },
};

/** Those that most photos need. Any other curve has a pipette of its own. */
export const Offers: readonly Offer[] = [
  { id: "tone", label: "pull.tone", target: Tone },
  { id: "hue", label: "pull.hue", target: byHue("Hue") },
  { id: "saturation", label: "pull.saturation", target: byHue("Saturation") },
  { id: "brightness", label: "pull.brightness", target: byHue("Brightness") },
  {
    ...{ id: "wheels", label: "pull.wheels" },
    target: { kind: "wheels", module: "wheels" },
  },
];

export const sameTarget = (a: PullTarget, b: PullTarget): boolean =>
  a.kind === "curve" && b.kind === "curve"
    ? sameCurve(a, b)
    : Equal.equals(a, b);

/** Which of the offers this is, if it is one. */
export const offerOf = (target: PullTarget): Offer | undefined =>
  Offers.find((offer) => sameTarget(offer.target, target));
