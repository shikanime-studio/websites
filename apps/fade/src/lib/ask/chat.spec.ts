import type { Event } from "@shikanime-studio/harness/conversation";
import type { Part } from "./chat";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { end, Exchange, heard, stepsOf } from "./chat";

const outcomes = fc.constantFrom("done" as const, "refused" as const);

/** One turn of an answer: words in pieces, or a tool that may still run. */
const turns = fc.array(
  fc.oneof(
    fc.record({ pieces: fc.array(fc.string(), { minLength: 1 }) }),
    fc.record({ outcome: fc.option(outcomes) }),
  ),
  { maxLength: 8 },
);

interface Turn {
  readonly pieces?: readonly string[];
  readonly outcome?: "done" | "refused" | null;
}

const eventsOf = ({ pieces, outcome }: Turn, at: number): readonly Event[] => {
  const id = `turn-${at}`;
  if (pieces) {
    return pieces.map((text) => ({ _tag: "Said", message: id, text }));
  }
  const tool = "adjust_light";
  return [
    { _tag: "Called", id, tool, input: { at } },
    ...(outcome
      ? [{ _tag: "Finished", id, outcome, input: undefined, text: "" } as const]
      : []),
  ];
};

const partsAfter = (events: readonly Event[]) =>
  events.reduce<readonly Part[]>(heard, []);

describe("an answer", () => {
  it("has each message in one piece, and each step, in their order", async () => {
    await fc.assert(
      fc.property(turns, (all) => {
        const parts = partsAfter(all.flatMap(eventsOf));
        expect(parts).toHaveLength(all.length);
        for (const [at, turn] of all.entries()) {
          expect(parts[at]).toMatchObject(
            "pieces" in turn
              ? { _tag: "Words", text: turn.pieces.join("") }
              : { _tag: "Step", state: turn.outcome ?? "doing" },
          );
        }
      }),
    );
  });

  it("leaves nothing that is still being done once it ended", async () => {
    await fc.assert(
      fc.property(turns, (all) => {
        const working = Exchange.Working({
          ...{ id: "a", text: "Nicer", added: [], photo: "a.jpg", talk: "b" },
          parts: partsAfter(all.flatMap(eventsOf)),
        });
        const ended = end(working, "stopped", []);
        const done = all.filter(
          (turn) => "outcome" in turn && turn.outcome === "done",
        );
        expect(stepsOf(ended)).toHaveLength(done.length);
        expect(stepsOf(ended).every(({ state }) => state === "done")).toBe(
          true,
        );
      }),
    );
  });
});
