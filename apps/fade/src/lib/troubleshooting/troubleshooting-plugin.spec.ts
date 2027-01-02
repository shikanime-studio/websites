import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { beforeEach, expect, it } from "vitest";
import { troubles } from "../../testings/trouble";
import { addedAtom } from "../plugins/plugin-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import { doings } from "./doings";
import { recorder } from "./recorder";
import { TroubleshootingId } from "./troubleshooting";
import { isTroubleshootingAtom } from "./troubleshooting-plugin";

beforeEach(() => localStorage.clear());

/** Whether the record gets what Fade tells now. */
const hears = (): boolean => {
  const id = "probe";
  doings.note({ _tag: "started", id, name: id, since: 0 });
  const isHeard = recorder().record().running.has(id);
  doings.note({ _tag: "ended", id, at: 0, ending: { _tag: "stopped" } });
  return isHeard;
};

/** The plugin starts and stops a moment after its switch. */
const listens = (isOn: boolean) =>
  expect.poll(hears, { interval: 1 }).toBe(isOn);

const timesKept = () => recorder().record().troubles[0]?.times ?? 0;

const fresh = () => {
  localStorage.clear();
  recorder().note({ _tag: "clear" });
  const registry = makeRegistry();
  const stop = registry.mount(addedAtom);
  const turn = async (isOn: boolean) => {
    registry.set(switchPluginAtom, { id: TroubleshootingId, isOn });
    expect(registry.get(isTroubleshootingAtom)).toBe(isOn);
    await listens(isOn);
  };
  const end = async () => {
    stop();
    registry.dispose();
    await listens(false);
  };
  return { isOn: () => registry.get(isTroubleshootingAtom), turn, end };
};

const once = troubles.map((trouble) => ({ ...trouble, times: 1 }));
const switches = fc.array(fc.boolean(), { maxLength: 6 });

it("hears all that went wrong once it is on, and nothing while it is off", async () => {
  await fc.assert(
    fc.asyncProperty(once, switches, async (trouble, turns) => {
      const { isOn: isOnAtFirst, turn, end } = fresh();
      expect(isOnAtFirst()).toBe(false);
      let kept = 0;
      for (const [told, isOn] of turns.entries()) {
        await turn(isOn);
        if (isOn) kept = told;
        expect(timesKept()).toBe(kept);
        doings.note({ _tag: "trouble", trouble });
        if (isOn) kept = told + 1;
        expect(timesKept()).toBe(kept);
      }
      // Nothing is left for the next one.
      await turn(true);
      expect(timesKept()).toBe(turns.length);
      await end();
    }),
    { numRuns: 30 },
  );
});
