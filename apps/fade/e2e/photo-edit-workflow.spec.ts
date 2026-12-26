import type { Locator } from "@playwright/test";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

test("imports an image and adjusts lighting controls", async ({
  page,
}, testInfo) => {
  testInfo.setTimeout(90000);

  const fixtureDir = path.resolve(__dirname, "fixtures");
  const fixtureNames = (await readdir(fixtureDir)).filter((name) =>
    name.toLowerCase().endsWith(".jpg"),
  );
  const fixtures = await Promise.all(
    fixtureNames.map(async (name) => {
      const size = (await stat(path.join(fixtureDir, name))).size;
      return { name, size };
    }),
  );
  fixtures.sort((a, b) => a.size - b.size);

  const [fixtureA, fixtureB] = fixtures.slice(0, 2);
  if (!fixtureA || !fixtureB) {
    throw new Error("e2e/fixtures must contain at least two .JPG files");
  }

  await page.route("**/__e2e/fixtures/*", async (route) => {
    const url = new URL(route.request().url());
    const fixtureName = decodeURIComponent(url.pathname.split("/").pop() ?? "");
    const filePath = path.join(fixtureDir, fixtureName);

    try {
      const body = await readFile(filePath);
      await route.fulfill({
        status: 200,
        body,
        contentType: "image/jpeg",
      });
    } catch {
      await route.fulfill({
        status: 404,
        body: "Not found",
        contentType: "text/plain",
      });
    }
  });

  await page.addInitScript(
    ({ files }) => {
      function createMockDirectoryHandle(
        nextFiles: Array<{ name: string; type: string }>,
      ) {
        const fileHandles = nextFiles.map((file) => {
          return {
            kind: "file",
            name: file.name,
            getFile: async () => {
              const response = await fetch(
                `/__e2e/fixtures/${encodeURIComponent(file.name)}`,
              );
              const blob = await response.blob();
              return new File([blob], file.name, { type: file.type });
            },
          };
        });

        return {
          kind: "directory",
          name: "e2e-fixtures",
          getFileHandle: async (name: string) => {
            const found = fileHandles.find((file) => file.name === name);
            if (found) return found;
            throw new DOMException("Not there", "NotFoundError");
          },
          async *values() {
            for (const fileHandle of fileHandles) {
              yield fileHandle;
            }
          },
        };
      }

      const anyWindow = window as unknown as {
        showDirectoryPicker?: (options?: unknown) => Promise<unknown>;
        __e2e?: { directoryPickerCalls: number };
      };
      anyWindow.__e2e = { directoryPickerCalls: 0 };
      anyWindow.showDirectoryPicker = async () => {
        if (anyWindow.__e2e) {
          anyWindow.__e2e.directoryPickerCalls += 1;
        }
        return createMockDirectoryHandle(files);
      };
    },
    {
      files: [
        {
          name: fixtureA.name,
          type: "image/jpeg",
        },
        {
          name: fixtureB.name,
          type: "image/jpeg",
        },
      ],
    },
  );

  await page.goto("/");

  // The first page load of a new dev server compiles the app.
  await expect(page.getByText("No files loaded")).toBeVisible({
    timeout: 45000,
  });

  await page.getByRole("button", { name: "Open Folder" }).click();

  await page.waitForFunction(() => {
    const anyWindow = window as unknown as {
      __e2e?: { directoryPickerCalls: number };
    };
    return (anyWindow.__e2e?.directoryPickerCalls ?? 0) > 0;
  });

  const expandSidebar = page.getByRole("button", { name: "Expand sidebar" });
  if (await expandSidebar.isVisible()) {
    await expandSidebar.click();
  }

  const expandFilmstrip = page.getByRole("button", {
    name: "Expand filmstrip",
  });
  if (await expandFilmstrip.isVisible()) {
    await expandFilmstrip.click();
  }

  await expect(page.getByText("No files loaded")).toBeHidden({
    timeout: 45000,
  });

  const anySelectButton = page.locator('button[aria-label^="Select "]').first();
  await expect(anySelectButton).toBeVisible({ timeout: 45000 });

  const preferredSelectButton = page.locator(
    `button[aria-label="Select ${fixtureA.name}"]`,
  );
  if (await preferredSelectButton.isVisible()) {
    await preferredSelectButton.click();
  } else {
    await anySelectButton.click();
  }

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
