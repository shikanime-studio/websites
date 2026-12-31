import { expect, test } from "@playwright/test";
import { testOwnLogo } from "@shikanime-studio/config/own-logo";
import { testReportedFailure } from "@shikanime-studio/config/reported-failure";

testOwnLogo("/shikanime");
testReportedFailure("/shikanime");

test("the root redirects to the studio site", async ({ request }) => {
  const response = await request.get("/", { maxRedirects: 0 });

  expect(response.status()).toBe(301);
  const headers = await response.headersArray();
  const location = headers.find(
    (header) => header.name.toLowerCase() === "location",
  )?.value;

  expect(location).toBe("https://shikanime.studio");
});

test("a profile page renders its title", async ({ page }) => {
  const response = await page.goto("/shikanime");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Shikanime");
});

test("a profile leads to its links", async ({ page }) => {
  await page.goto("/shikanime");

  await expect(page.getByRole("heading", { name: "@shikanime" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Instagram" })).toHaveAttribute(
    "href",
    "https://instagram.com/shikanime",
  );
});

test("the face smiles when it is asked to", async ({ page }) => {
  await page.goto("/shikanime");
  const smile = page.getByRole("checkbox", { name: "Smile" });
  const face = page.locator("label").filter({ has: smile });
  const happy = face.locator(".studio-picture").last();
  await expect(happy).toHaveCSS("opacity", "0");

  await face.click();
  await expect(smile).toBeChecked();
  await expect(happy).toHaveCSS("opacity", "1");
});

test("a page that does not exist offers the profiles", async ({ page }) => {
  const response = await page.goto("/nowhere");

  expect(response?.status()).toBe(404);
  await page.getByRole("link", { name: "@shikanime" }).click();
  await expect(page).toHaveTitle("Shikanime");
});

test("every link has an icon before its name", async ({ page }) => {
  for (const address of ["/shikanime", "/william.phetsinorath", "/nowhere"]) {
    await page.goto(address);
    const links = page.getByRole("main").getByRole("listitem");
    await expect(links).toHaveCount(3);
    for (const link of await links.all()) {
      // The one after it is the arrow of what leaves the app.
      await expect(link.locator("svg, img").first()).toBeVisible();
    }
  }
});
