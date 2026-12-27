import type { Locator } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { answerFolder, createProject, fixture, photo, select } from "./folder";

async function setRangeValue(locator: Locator, value: number) {
  // Astryx Slider renders a div[role="slider"] driven by keyboard events
  // (daisyUI used a native <input type="range">). Focus the thumb, walk it
  // to the target with PageUp/PageDown + Arrow keys, then assert via
  // aria-valuenow. Fractional targets are reached by nudging from the
  // nearest whole-step value with Arrow presses (step 0.01/0.05).
  await locator.press("Home");
  for (let i = 0; i < 200 && i < 100; i += 1) {
    const now = Number(await locator.getAttribute("aria-valuenow"));
    if (Math.abs(now - value) < 1e-9) break;

    if (now < value) {
      await locator.press(value - now >= 0.5 ? "PageUp" : "ArrowRight");
    } else {
      await locator.press(now - value >= 0.5 ? "PageDown" : "ArrowLeft");
    }
  }
}

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;

test("imports an image and adjusts lighting controls", async ({
  page,
}, testInfo) => {
  testInfo.setTimeout(90000);

  await page.goto("/");
  // The first page load of a new dev server compiles the app.
  await expect(page.getByText("No projects yet")).toBeVisible({
    timeout: 45000,
  });
  await answerFolder(page, "figures", [first, second].map(fixture));
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByRole("button", { name: "Choose a folder" }).click();
  await createProject(page);
  await select(page, second);
  await expect(photo(page, second)).toBeVisible({ timeout: 20000 });

  await expect(page.getByRole("button", { name: /^LIGHT$/i })).toBeVisible();

  const slider = (name: string) =>
    page.getByRole("slider", { name, exact: true });
  const exposureSlider = slider("Exposure");
  await expect(exposureSlider).toBeVisible();
  await setRangeValue(exposureSlider, 1.25);
  await expect(exposureSlider).toHaveAttribute("aria-valuenow", "1.25");

  const temperatureSlider = slider("Temperature");
  await setRangeValue(temperatureSlider, 0.5);
  await expect(temperatureSlider).toHaveAttribute("aria-valuenow", "0.5");

  const tintSlider = slider("Tint");
  await setRangeValue(tintSlider, -0.3);
  await expect(tintSlider).toHaveAttribute("aria-valuenow", "-0.3");

  const hueSlider = slider("Hue");
  await setRangeValue(hueSlider, 0.2);
  await expect(hueSlider).toHaveAttribute("aria-valuenow", "0.2");
});
