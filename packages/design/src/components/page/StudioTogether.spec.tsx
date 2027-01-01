import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { page } from "vitest/browser";
import "../../parts.css";
import { useIsShown } from "../../together/shown";
import { StudioPicture } from "../picture/StudioPicture";
import { StudioPictureLoading } from "../picture/StudioPictureLoading";
import { StudioNotYet, StudioTogether, StudioWaits } from "./StudioTogether";

const kinds = ["answer", "drawn", "part"] as const;
type Kind = (typeof kinds)[number];

const missing: Record<Kind, React.ReactNode> = {
  answer: <StudioNotYet />,
  drawn: <StudioPictureLoading />,
  part: (
    <StudioTogether isRead={false} waiting="inner">
      {null}
    </StudioTogether>
  ),
};

const long = 60_000;

function Shown({
  lacks,
  patience,
}: {
  lacks: readonly Kind[];
  patience: number;
}) {
  return (
    <StudioWaits patience={patience} quiet={long}>
      <StudioTogether waiting="outline">
        <p>words</p>
        {lacks.map((kind) => (
          <div key={kind}>{missing[kind]}</div>
        ))}
      </StudioTogether>
    </StudioWaits>
  );
}

const Says = () => <p>{useIsShown() ? "shown" : "hidden"}</p>;

const words = page.getByText("words");
const some = fc.subarray([...kinds]);

describe("a part that shows at once", () => {
  it("waits for everything in it, whichever comes last", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.shuffledSubarray([...kinds], { minLength: 1 }),
        async (order) => {
          await cleanup();
          const shown = await render(<Shown lacks={order} patience={long} />);
          for (const at of order.keys()) {
            await expect.element(words).not.toBeVisible();
            await shown.rerender(
              <Shown lacks={order.slice(at + 1)} patience={long} />,
            );
          }
          await expect.element(words).toBeVisible();
        },
      ),
      { numRuns: 12 },
    );
  });

  it("goes without what takes too long, but never without its answer", async () => {
    await fc.assert(
      fc.asyncProperty(some, async (lacks) => {
        await cleanup();
        await render(<Shown lacks={lacks} patience={0} />);
        const shown = expect.element(words);
        await (lacks.includes("answer") ? shown.not : shown).toBeVisible();
      }),
      { numRuns: 12 },
    );
  });

  it("tells what is in it whether all parts around show", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.boolean(), { minLength: 1, maxLength: 4 }),
        async (read) => {
          await cleanup();
          await render(
            <StudioWaits patience={0} quiet={long}>
              {read.reduce<React.ReactNode>(
                (inner, isRead) => (
                  <StudioTogether isRead={isRead}>{inner}</StudioTogether>
                ),
                <Says />,
              )}
            </StudioWaits>,
          );
          const said = read.every(Boolean) ? "shown" : "hidden";
          await expect.element(page.getByText(said)).toBeInTheDocument();
        },
      ),
      { numRuns: 12 },
    );
  });

  it("stays when a picture comes into it later", async () => {
    const shown = await render(<Shown lacks={[]} patience={long} />);
    await expect.element(words).toBeVisible();
    await shown.rerender(<Shown lacks={["drawn"]} patience={long} />);
    await expect.element(words).toBeVisible();
  });

  it("does not wait for a picture that is out of sight", async () => {
    await render(
      <StudioWaits patience={long}>
        <StudioTogether>
          <p>words</p>
          <div style={{ paddingTop: "300vh" }}>{missing.drawn}</div>
        </StudioTogether>
      </StudioWaits>,
    );
    await expect.element(words).toBeVisible();
  });

  it("has its pictures with it", async () => {
    const drawing = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>')}`;
    await render(
      <StudioWaits patience={long}>
        <StudioTogether>
          <StudioPicture alt="photo" src={drawing} />
        </StudioTogether>
      </StudioWaits>,
    );
    const photo = page.getByRole("img", { name: "photo" });
    await expect.element(photo).toBeVisible();
    const image = photo.element();
    expect(image instanceof HTMLImageElement && image.complete).toBe(true);
  });
});
