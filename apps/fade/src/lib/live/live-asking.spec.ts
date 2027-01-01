// @vitest-environment node
import type { Gate } from "@shikanime-studio/modules";
import { anyCapability } from "@shikanime-studio/modules/testings/capability";
import { Deferred } from "effect";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { askingInAskAtom, askingOutsideAtom } from "./live-asking";
import { addLiveAtom } from "./live-modules";
import { callerAtom, liveShownAtom, Nothing } from "./live-shown";

const ids = ["one", "two", "three"];

/** Who has each module do something, and whether it asks the person for that. */
const states = fc.tuple(
  ...ids.map((id) =>
    fc.record({
      id: fc.constant(id),
      by: fc.constantFrom(null, "", "Codex"),
      asks: fc.boolean(),
      capability: anyCapability,
    }),
  ),
);

it("is asked in one place only, and only while an assistant waits for it", async () => {
  await fc.assert(
    fc.property(states, (all) => {
      const registry = make();
      for (const { id, by, asks, capability } of all) {
        const declaration = { id, label: id, needs: [] };
        registry.set(addLiveAtom, { source: "", declaration });
        registry.set(callerAtom(id), by === null ? null : { by });
        const question = { capability, leaks: [] };
        const reply = Deferred.makeUnsafe<Gate.Answer>();
        const asked = asks ? { question, reply } : null;
        registry.set(liveShownAtom(id), { ...Nothing, asked });
      }
      const inAsk = registry.get(askingInAskAtom);
      const outside = registry.get(askingOutsideAtom);
      const waiting = all.filter(({ by, asks }) => by !== null && asks);
      expect(inAsk === null || outside === null).toBe(true);
      const shown = inAsk ?? outside;
      expect(shown === null).toBe(waiting.length === 0);
      if (!shown) return;
      const { id, by, question } = shown;
      expect(waiting).toContainEqual(
        expect.objectContaining({ id, by, capability: question.capability }),
      );
      expect(shown.by === "").toBe(inAsk !== null);
    }),
  );
});
