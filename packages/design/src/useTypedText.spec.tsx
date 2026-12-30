import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "vitest-browser-react";
import { useTypedText } from "./useTypedText";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("a text typed in a field and kept elsewhere", async () => {
  it("is handed over whole once typing pauses, and never undone", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(fc.string(), fc.integer({ min: 0, max: 400 })), {
          minLength: 1,
          maxLength: 8,
        }),
        async (steps) => {
          let kept = "";
          const field = await renderHook(() =>
            useTypedText(kept, (text) => {
              kept = text;
            }),
          );
          for (const [text, wait] of steps) {
            await field.act(() => field.result.current[1](text));
            await field.act(() => vi.advanceTimersByTime(wait));
            await field.rerender();
            expect(field.result.current[0]).toBe(text);
          }
          await field.act(() => vi.advanceTimersByTime(1000));
          await field.rerender();
          expect(kept).toBe(steps.at(-1)?.[0]);
          await field.unmount();
        },
      ),
      { numRuns: 50 },
    );
  });

  it("gives way to a change from outside, and hands over nothing after leaving", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1 }),
        fc.string(),
        async (typed, outside) => {
          const keep = vi.fn();
          let kept = `${outside}!`;
          const field = await renderHook(() => useTypedText(kept, keep));
          await field.act(() => field.result.current[1](typed));
          kept = outside;
          await field.rerender();
          expect(field.result.current[0]).toBe(outside);
          await field.act(() => field.result.current[1](`${outside}${typed}`));
          await field.unmount();
          vi.advanceTimersByTime(1000);
          expect(keep).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 50 },
    );
  });
});
