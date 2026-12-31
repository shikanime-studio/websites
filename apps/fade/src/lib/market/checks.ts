import type { SharedContent } from "@shikanime-studio/fade-sdk/shared-module";
import type { SettingsFault } from "./settings-faults";
import { faultsOfSettings } from "./settings-faults";

/** What is looked at before a module is sent, and before one is accepted. */

export interface Check {
  readonly says: "Changes" | "Inside" | "Known" | "Made" | "Own" | "Sealed";
  /** `making` is for an effect, which only shows it once it is made. */
  readonly state: "done" | "making" | "missing";
  /** What Fade doesn't come with, by its id. */
  readonly modules: readonly string[];
}

const known: Readonly<Record<SettingsFault["_tag"], Check["says"]>> = {
  empty: "Changes",
  unknown: "Known",
  outside: "Inside",
  own: "Own",
};

/** How far an effect is: it has to draw before it is any good. */
export type Making = "failed" | "made" | "waiting";

const states = {
  failed: "missing",
  made: "done",
  waiting: "making",
} as const satisfies Record<Making, Check["state"]>;

/** All that is checked about what is in a module, and how each came out. */
export function checksOf(
  content: SharedContent,
  making: Making,
): readonly Check[] {
  const sealed: Check = { says: "Sealed", state: "done", modules: [] };
  if (content._tag === "effect") {
    return [{ says: "Made", state: states[making], modules: [] }, sealed];
  }
  const faults = faultsOfSettings(content.modules);
  return [
    ...(["empty", "unknown", "outside", "own"] as const).map((tag): Check => {
      const found = faults.filter(({ _tag }) => _tag === tag);
      return {
        says: known[tag],
        state: found.length === 0 ? "done" : "missing",
        modules: found.flatMap((fault) =>
          fault._tag === "empty" ? [] : [fault.module],
        ),
      };
    }),
    sealed,
  ];
}
