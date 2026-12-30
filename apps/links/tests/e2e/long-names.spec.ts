import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";

test("the names of a list stay on one line on the narrowest phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/nowhere");
  const [first, ...others] = await page
    .getByRole("main")
    .getByRole("listitem")
    .evaluateAll((links) => links.map(({ clientHeight }) => clientHeight));
  expect(others).toEqual(others.map(() => first));
});

test("a name stays on one line beside the face, on any phone", async ({
  page,
}) => {
  const between = await generated(
    "The width of the phone",
    fc.integer({ min: 321, max: 430 }),
  );
  for (const width of [320, between]) {
    await page.setViewportSize({ width, height: 640 });
    for (const address of ["/shikanime/", "/william.phetsinorath/"]) {
      await page.goto(address);
      const name = page.getByRole("heading", { level: 1 });
      await expect(name).toBeVisible();
      const lines = await name.evaluate(async (heading) => {
        await document.fonts.ready;
        const words = document.createRange();
        words.selectNodeContents(heading);
        const tops = Array.from(words.getClientRects())
          // Firefox gives a box to a place where it could break, too.
          .filter(({ width }) => width > 0)
          .map(({ top }) => Math.round(top));
        return new Set(tops).size;
      });
      expect(lines).toBe(1);
      const face = page.locator("label").filter({
        has: page.getByRole("checkbox", { name: "Smile" }),
      });
      const [faceBox, nameBox] = [
        await face.boundingBox(),
        await name.boundingBox(),
      ];
      if (!faceBox || !nameBox) throw new Error("Something is not shown.");
      expect(nameBox.x).toBeGreaterThan(faceBox.x + faceBox.width);
    }
  }
});
