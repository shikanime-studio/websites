import type { MessageKey } from "../../i18n/messages";
import type { Feature, VitalFeature } from "./features";
import { Effect } from "effect";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { canOpenFolders } from "../photos/fs";
import { hasNoGpuAtom } from "../photos/gallery-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { canWatch } from "../watch/watch";
import { checks } from "./checks";
import { VitalFeatures } from "./features";

/** Whether a feature works here, tried once for each page load. */
export const findingAtom = family((feature: Feature) =>
  keepAlive(
    engineRuntime.atom(
      checks[feature].pipe(
        // Long, as a graphics card can take a while to start.
        Effect.timeoutOrElse({
          duration: PAGE_POLICY.within.feature,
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

/** What helps where a feature does not work, once that is known. */
export const adviceAtom = family((feature: Feature) =>
  make((get): MessageKey | null => {
    const finding = get(findingAtom(feature));
    return isSuccess(finding) && !finding.value.isWorking
      ? finding.value.advice
      : null;
  }),
);

/** What a tool can need, and how the page knows at once that it is missing. */
const missing = {
  edits: hasNoGpuAtom,
  folders: make(() => !canOpenFolders()),
  watching: make(() => !canWatch()),
} as const;
export type Need = keyof typeof missing;

/**
 * What helps where a tool lacks what it needs. Null where it does not, and then
 * nothing is tried, as that would start the graphics card once more.
 */
export const lackAtom = family((need: Need) =>
  make((get): MessageKey | null =>
    get(missing[need]) ? (get(adviceAtom(need)) ?? "compat.checking") : null,
  ),
);

/** What does not work and matters, as far as it is known by now. */
export const brokenAtom = make((get): readonly VitalFeature[] =>
  VitalFeatures.filter((feature) => get(adviceAtom(feature)) !== null),
);
