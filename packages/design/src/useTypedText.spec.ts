// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
      fc.property(
        fc.array(fc.tuple(fc.string(), fc.integer({ min: 0, max: 400 })), {
          minLength: 1,
          maxLength: 8,
        }),
        (steps) => {
          let kept = "";
          const field = renderHook(() =>
            useTypedText(kept, (text) => {
              kept = text;
            }),
          );
          for (const [text, wait] of steps) {
            act(() => field.result.current[1](text));
            act(() => vi.advanceTimersByTime(wait));
            field.rerender();
            expect(field.result.current[0]).toBe(text);
          }
          act(() => vi.advanceTimersByTime(1000));
          field.rerender();
          expect(kept).toBe(steps.at(-1)?.[0]);
          field.unmount();
        },
      ),
      { numRuns: 50 },
    );
  });

  it("gives way to a change from outside, and hands over nothing after leaving", async () => {
    await fc.assert(
      fc.property(
        fc.string({ minLength: 1 }),
        fc.string(),
        (typed, outside) => {
          const keep = vi.fn();
          const field = renderHook(({ kept }) => useTypedText(kept, keep), {
            initialProps: { kept: `${outside}!` },
          });
          act(() => field.result.current[1](typed));
          field.rerender({ kept: outside });
          expect(field.result.current[0]).toBe(outside);
          act(() => field.result.current[1](`${outside}${typed}`));
          field.unmount();
          vi.advanceTimersByTime(1000);
          expect(keep).not.toHaveBeenCalled();
        },
      ),
      { numRuns: 50 },
    );
  });
});
