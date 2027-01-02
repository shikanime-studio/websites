import { Plugin } from "@shikanime-studio/plugins";
import { Effect } from "effect";
import { make } from "effect/reactivity/Atom";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { Doings } from "./doings";
import { recorder } from "./recorder";
import { TroubleshootingId } from "./troubleshooting";
import { watchPage } from "./watch-page";

/** Whether Fade is to note how it is doing, and to show that. */
export const isTroubleshootingAtom = make(
  (get) => !get(pluginsOffAtom).includes(TroubleshootingId),
);

/** Runs until the plugin stops. */
const during = (start: () => () => void) =>
  Effect.acquireRelease(Effect.sync(start), (stop) => Effect.sync(stop));

/** Keeps the record of this tab, which its panel and its settings show. */
export const troubleshootingPlugin = Plugin.make({
  id: `fade.${TroubleshootingId}`,
  needs: [Doings],
  start: Effect.gen(function* () {
    const doings = yield* Doings;
    const to = recorder();
    yield* during(() => {
      const stop = doings.listen(to.note);
      return () => {
        stop();
        to.note({ _tag: "left" });
      };
    });
    yield* during(() => watchPage(to));
  }),
});
