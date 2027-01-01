import type { MessageKey } from "../../i18n/messages";
import type { Feature } from "./features";
import { Effect } from "effect";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { canOpenFolders } from "../photos/fs";
import { hasNoGpuAtom } from "../photos/gallery-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { canWatch } from "../watch/watch";
import { checks } from "./checks";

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

/**
 * What a tool can need, and how the page knows that it is missing: at once, or
 * by trying it when that costs nothing.
 */
const missing = {
  edits: hasNoGpuAtom,
  folders: make(() => !canOpenFolders()),
  watching: make(() => !canWatch()),
  copies: make((get) => get(adviceAtom("copies")) !== null),
  projects: make((get) => get(adviceAtom("projects")) !== null),
} as const;
export type Need = keyof typeof missing;

/**
 * What helps where a tool lacks what it needs. Null where it does not, and then
 * the graphics card is not started once more only to find that out.
 */
export const lackAtom = family((need: Need) =>
  make((get): MessageKey | null =>
    get(missing[need]) ? (get(adviceAtom(need)) ?? "compat.checking") : null,
  ),
);
