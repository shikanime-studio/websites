import type { Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { chooseInSettings } from "@shikanime-studio/config/settings-page";
import { makeQuickly, person, whenAlive } from "./people";

const PHONE = { width: 390, height: 844 };

/** Fails as soon as the app is loaded again. */
async function watchReloads(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { isSame: boolean }).isSame = true;
  });
  return async () => {
    expect(
      await page.evaluate(
        () => (window as unknown as { isSame?: boolean }).isSame,
      ),
    ).toBe(true);
  };
}

test("a draft survives leaving the page and refreshing it", async ({
  browser,
}) => {
  const { page } = await person(browser, "Emi");
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await whenAlive(page);
  const expectNoReload = await watchReloads(page);

  await page.getByRole("link", { name: "More details" }).click();
  await expect(page).toHaveURL("/new");
  // The start page has a title to type too, and stays until this one is there.
  await expect(
    page.getByRole("button", { name: "Create and get the link" }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "Outing" }).click();
  await page.getByLabel("Title").fill("Ramen after work");
  await page
    .getByRole("combobox", { name: "Who to invite" })
    .fill("ren@example.com");

  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "More details" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("Ramen after work");
  await expectNoReload();

  const errors: string[] = [];
  page.on("console", (message) => {
    if (/hydrat/i.test(message.text())) errors.push(message.text());
  });
  await page.reload();
  await expect(page.getByLabel("Title")).toHaveValue("Ramen after work");
  await expect(
    page.getByRole("group", { name: "Who to invite" }),
  ).toContainText("ren@example.com");
  await expect(page.getByRole("radio", { name: "Outing" })).toBeChecked();
  expect(errors).toEqual([]);

  // Sent, so there is nothing left to come back to.
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await page.waitForURL(/\/s\//);
  await page.goto("/new");
  await whenAlive(page);
  await expect(page.getByLabel("Title")).toHaveValue("");
});

test("the list keeps its search, and is there at once on the way back", async ({
  browser,
}) => {
  const { page } = await person(browser, "Aoi");
  await page.setViewportSize(PHONE);
  const search = page.getByRole("textbox", { name: "Search" });
  // A few are looked over at a glance: the search comes with the seventh.
  for (const title of ["Picnic", "Museum", "Ramen", "Karaoke", "Zoo", "Park"]) {
    await makeQuickly(page, title);
  }
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Picnic/ })).toBeVisible();
  await expect(search).toHaveCount(0);
  await makeQuickly(page, "Aquarium");
  await page.goto("/");
  await whenAlive(page);
  await search.pressSequentially("picnic", { delay: 40 });
  await expect(page).toHaveURL("/?q=picnic");
  await expect(page.getByText("Museum")).toHaveCount(0);
  await expect(search).toHaveValue("picnic");

  await page.reload();
  await whenAlive(page);
  await expect(search).toHaveValue("picnic");
  await expect(page.getByText("Museum")).toHaveCount(0);

  const expectNoReload = await watchReloads(page);
  await page.getByRole("link", { name: /Picnic/ }).click();
  await page.waitForURL(/\/s\//);
  // The list must not wait for the server on the way back.
  await page.route("**/rpc", async (route) => {
    if (route.request().postData()?.includes("listSorties")) return;
    await route.continue();
  });
  await page.goBack();
  await expect(page).toHaveURL("/?q=picnic");
  await expect(search).toHaveValue("picnic");
  await expect(page.getByRole("link", { name: /Picnic/ })).toBeVisible();
  await expectNoReload();
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a filter in the address is only one that exists", async ({ browser }) => {
  const { page } = await person(browser, "Rin");
  await page.goto("/?status=nonsense&q=2026");
  await whenAlive(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the header holds the logo, the name, the settings and the user, in this order", async ({
  browser,
}) => {
  const { page } = await person(browser, "Yui");
  const header = page.getByRole("banner");
  for (const width of [1280, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("/");
    await whenAlive(page);
    const inOrder = [
      header.getByRole("link", { name: "Sorties", exact: true }).first(),
      header.getByRole("button", { name: "Sorties: change app" }),
      header.getByRole("link", { name: "Settings" }),
      header.getByRole("button", { name: "Yui" }),
    ];
    // Who is signed in shows last, and moves what is before it.
    for (const part of inOrder) await expect(part).toBeVisible();
    let end = 0;
    for (const part of inOrder) {
      const box = (await part.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(end);
      end = box.x + box.width;
    }
    expect(end).toBeLessThanOrEqual(width);
  }

  await chooseInSettings(page, "Français");
  await expect(page.getByRole("link", { name: "Réglages" })).toBeVisible();
});

test("signing out leaves nothing behind", async ({ browser }) => {
  const { page } = await person(browser, "Mio");
  await page.goto("/new");
  await whenAlive(page);
  await page.getByLabel("Title").fill("A secret party");
  await page.getByRole("button", { name: "Mio" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "A date everyone has free." }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify({ ...sessionStorage })),
  ).not.toContain("secret");
});

test("the profile keeps what was typed, and then what was saved", async ({
  browser,
}) => {
  const { page } = await person(browser, "Hina");
  const handle = `hina-${String(Date.now())}`;
  await page.goto("/profile");
  await whenAlive(page);
  await page.getByRole("textbox", { name: /^Handle/ }).fill(handle);
  await page.getByLabel("Headline").fill("Portraits");
  await page.reload();
  await expect(page.getByLabel("Headline")).toHaveValue("Portraits");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await expect(page.getByLabel("Headline")).toHaveValue("Portraits");
  await page.reload();
  await expect(page.getByLabel("Headline")).toHaveValue("Portraits");
  expect(
    await page.evaluate(() => sessionStorage.getItem("sorties:draft:profile")),
  ).toBe("null");
});

test("pages fade into each other, but not while typing or after a swipe", async ({
  browser,
}) => {
  const { page } = await person(browser, "Yuna");
  await page.setViewportSize(PHONE);
  await page.addInitScript(() => {
    const seen = Object.assign(window, { fades: 0, isSwipe: false });
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      seen.fades += 1;
      return start(update);
    };
    // What a phone reports when its own swipe has shown the page already.
    window.addEventListener(
      "popstate",
      (event) => {
        Object.defineProperty(event, "hasUAVisualTransition", {
          value: seen.isSwipe,
        });
      },
      { capture: true },
    );
  });
  const fades = () =>
    page.evaluate(() => (window as unknown as { fades: number }).fades);
  const form = page.getByRole("combobox", { name: "Who to invite" });

  await page.goto("/");
  await whenAlive(page);
  expect(await fades()).toBe(0);
  await page.getByRole("link", { name: "More details" }).click();
  await expect(form).toBeVisible();
  expect(await fades()).toBe(1);

  await page.goBack();
  await expect(form).toHaveCount(0);
  expect(await fades()).toBe(2);

  await page.goForward();
  await expect(form).toBeVisible();
  await page.evaluate(() => Object.assign(window, { isSwipe: true }));
  await page.goBack();
  await expect(form).toHaveCount(0);
  expect(await fades()).toBe(3);
});

test("a sortie leads back to the list, and the tabs to the profile", async ({
  browser,
}) => {
  const { page } = await person(browser, "Nao");
  await page.setViewportSize(PHONE);
  await page.goto("/new");
  await whenAlive(page);
  const title = `Outing ${randomUUID()}`;
  await page.getByRole("radio", { name: "Outing" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Create and get the link" }).click();
  await page.waitForURL(/\/s\//);

  const way = page.getByRole("navigation", { name: "Where this page is" });
  await expect(way.getByRole("listitem")).toHaveText(["Home", title]);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(way).toBeInViewport({ ratio: 1 });
  await way.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL("/");
  await expect(way).toHaveCount(0);

  const tabs = page.getByRole("navigation", { name: "Sorties on a phone" });
  await tabs.getByRole("link", { name: "Your page" }).click();
  await expect(page).toHaveURL("/profile");
  await tabs.getByRole("link", { name: "Home" }).click();
  await expect(page).toHaveURL("/");
});
