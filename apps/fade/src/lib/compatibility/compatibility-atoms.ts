import type { MessageKey } from "../../i18n/messages";
import type { Feature, VitalFeature } from "./features";
import { Effect } from "effect";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { engineRuntime } from "../photos/photo-engine";
import { settingActionAtom, settingsAtom } from "../settings";
import { checks } from "./checks";
import { VitalFeatures } from "./features";

/** Whether a feature works here, tried once for each page load. */
export const findingAtom = family((feature: Feature) =>
  keepAlive(
    engineRuntime.atom(
      checks[feature].pipe(
        // Long, as a graphics card can take a while to start.
        Effect.timeoutOrElse({
          duration: "1 minute",
          orElse: () =>
            Effect.succeed({
              isWorking: false,
              advice: "compat.noAnswer",
            } as const),
        }),
      ),
    ),
  ),
);

/** What does not work and matters, as far as it is known by now. */
const brokenAtom = make((get): readonly VitalFeature[] =>
  VitalFeatures.filter((feature) => {
    const finding = get(findingAtom(feature));
    return isSuccess(finding) && !finding.value.isWorking;
  }),
);

/** Of that, what the user has not waved away. Writing waves all of it away. */
export const warningsAtom = writable(
  (get): readonly VitalFeature[] => {
    const seen = get(settingsAtom).warningsSeen ?? [];
    return get(brokenAtom).filter((feature) => !seen.includes(feature));
  },
  (ctx, _: void) => {
    const value = [...ctx.get(brokenAtom)];
    ctx.set(settingActionAtom, { _tag: "set", id: "warningsSeen", value });
  },
);

/** What to say about those: what is broken, and then what helps. */
export const warningWordsAtom = make((get): readonly MessageKey[] =>
  get(warningsAtom).flatMap((feature) => {
    const finding = get(findingAtom(feature));
    return isSuccess(finding) && !finding.value.isWorking
      ? [`compat.${feature}.broken` as const, finding.value.advice]
      : [];
  }),
);
