import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import parts from "../../parts.css?raw";
import { StudioAvatar } from "./StudioAvatar";
import { StudioPicture } from "./StudioPicture";

/** A drawing that says its size, and one that can't be read. */
const drawing = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>')}`;
const addresses = {
  shown: drawing,
  failed: "data:image/png,broken",
} as const;

const end = fc.constantFrom("shown", "failed");
const words = fc.stringMatching(/^[a-z]{1,8}( [a-z]{1,8})?$/);
const stateOf = (root: Element) => () =>
  root.querySelector("[data-picture]")?.getAttribute("data-picture");

describe("a picture", () => {
  it("has a ring until it is there or can't be, at each new address", async () => {
    await fc.assert(
      fc.asyncProperty(
        words,
        fc.array(end, { minLength: 1, maxLength: 4 }),
        async (alt, ends) => {
          await cleanup();
          const page = await render(<div />);
          for (const [at, state] of ends.entries()) {
            const src = `${addresses[state]}${state === "shown" ? `#${at}` : at}`;
            await page.rerender(<StudioPicture alt={alt} src={src} />);
            await expect.poll(stateOf(page.container)).toBe(state);
            await expect
              .element(page.getByRole("img", { name: alt, exact: true }))
              .toBeInTheDocument();
          }
        },
      ),
      { numRuns: 20 },
    );
  });

  it("keeps the room of its own shape, however it ends", async () => {
    const side = fc.integer({ min: 16, max: 300 });
    await fc.assert(
      fc.asyncProperty(side, side, end, async (width, height, state) => {
        await cleanup();
        const page = await render(
          <StudioPicture
            alt=""
            height={height}
            src={addresses[state]}
            width={width}
          />,
        );
        const place =
          page.container.querySelector<HTMLElement>("[data-picture]");
        const before = place?.style.cssText;
        await expect.poll(stateOf(page.container)).toBe(state);
        expect(place?.style.cssText).toBe(before);
        expect(before).toContain(`${width}px`);
        expect(before).toContain(`${width} / ${height}`);
      }),
      { numRuns: 20 },
    );
  });

  it("has the room that a class of the page gives it, whichever comes first", async () => {
    const side = fc.integer({ min: 20, max: 300 });
    await fc.assert(
      fc.asyncProperty(
        side,
        side,
        end,
        fc.boolean(),
        async (width, height, state, isPageFirst) => {
          await cleanup();
          const page = `.room { width: ${width}px; aspect-ratio: ${width} / ${height}; }`;
          const { container } = await render(
            <>
              <style>{isPageFirst ? page + parts : parts + page}</style>
              <StudioPicture alt="" className="room" src={addresses[state]} />
            </>,
          );
          const place = container.querySelector<HTMLElement>(".room");
          const room = () => [place?.offsetWidth, place?.offsetHeight];
          expect(room()).toEqual([width, height]);
          await expect.poll(stateOf(container)).toBe(state);
          expect(room()).toEqual([width, height]);
        },
      ),
      { numRuns: 20 },
    );
  });
});

describe("the ring of a picture", () => {
  it("goes all the way round, and on from there", async () => {
    const turn = 500;
    const { container } = await render(
      <>
        <style>{`:root { --duration-slow-min: ${turn}ms; --duration-medium-min: 0s; --ease-standard: linear; } ${parts}`}</style>
        <span data-picture="loading" />
      </>,
    );
    const place = container.querySelector("[data-picture]")!;
    const turning = place
      .getAnimations({ subtree: true })
      .find((one) => one.effect?.getTiming().iterations === Infinity)!;
    turning.pause();
    const angleAt = (time: number) => {
      turning.currentTime = time;
      const { transform } = getComputedStyle(place, "::before");
      const { a, b } = new DOMMatrix(transform);
      return Math.atan2(b, a);
    };
    const time = fc.double({ min: 0, max: 5 * turn, noNaN: true });
    await fc.assert(
      fc.asyncProperty(time, async (time) => {
        const apart = angleAt(time) - (time / turn) * 2 * Math.PI;
        expect(Math.cos(apart)).toBeCloseTo(1, 4);
      }),
    );
  });
});

describe("someone's picture", () => {
  it("has a ring only for an address, and initials if that fails", async () => {
    await fc.assert(
      fc.asyncProperty(
        words,
        fc.constantFrom("shown", "failed", "none"),
        async (name, state) => {
          await cleanup();
          const src = state === "none" ? null : addresses[state];
          const page = await render(<StudioAvatar name={name} src={src} />);
          await expect.poll(stateOf(page.container)).toBe(state);
          expect(page.container.querySelector("img") !== null).toBe(
            state === "shown",
          );
        },
      ),
      { numRuns: 20 },
    );
  });
});
