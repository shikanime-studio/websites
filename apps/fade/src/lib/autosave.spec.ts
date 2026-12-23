import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { createAutosave } from "./autosave";

const Delay = 500;

const event = fc.oneof(
  fc.record({ kind: fc.constant("change"), key: fc.constantFrom("a", "b") }),
  fc.record({ kind: fc.constant("wait"), ms: fc.integer({ min: 1, max: 900 }) }),
  fc.record({ kind: fc.constant("flush") }),
);

describe("createAutosave", () => {
  it("saves the last value of each burst: on a pause, a flush or another key", async () => {
    await fc.assert(
      fc.property(fc.array(event, { maxLength: 30 }), (events) => {
        vi.useFakeTimers();
        try {
          const saved: Array<[string, number]> = [];
          const autosave = createAutosave<number>(
            (key, value) => saved.push([key, value]),
            Delay,
          );
          // The same, said with a clock in hand.
          const expected: Array<[string, number]> = [];
          let waiting: [string, number] | null = null;
          let idle = 0;
          const settle = () => {
            if (waiting) expected.push(waiting);
            waiting = null;
          };

          events.forEach((now, i) => {
            if (now.kind === "change") {
              if (waiting && (waiting as [string, number])[0] !== now.key) {
                settle();
              }
              waiting = [now.key, i];
              idle = 0;
              autosave.schedule(now.key, i);
            } else if (now.kind === "wait") {
              idle += now.ms;
              if (idle >= Delay) settle();
              vi.advanceTimersByTime(now.ms);
            } else {
              settle();
              autosave.flush();
            }
            expect(saved).toEqual(expected);
          });
        } finally {
          vi.useRealTimers();
        }
      }),
    );
  });
});
