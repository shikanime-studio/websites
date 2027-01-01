import type { BrowserContext, Page, Route } from "@playwright/test";
import { expect } from "@playwright/test";

/** What someone's programs on the computer and their tabs share. */
interface Shared {
  readonly key: string;
}

/** Answers one call to Accounts, as its own server would. */
const answerWith = (access: object) => (route: Route) => {
  const request = route.request();
  const { origin = "*", "access-control-request-headers": wanted = "" } =
    request.headers();
  const headers = {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": wanted,
  };
  if (request.method() === "OPTIONS") {
    return route.fulfill({ status: 204, headers });
  }
  const [{ id }] = [request.postDataJSON()].flat();
  const exit = { _tag: "Success", value: access };
  return route.fulfill({
    headers,
    json: [{ _tag: "Exit", requestId: id, exit }],
  });
};

const isKey = "**/rpc/local-key{,/}";

/**
 * Stands in for Accounts, where the person of this page let their programs in.
 * Without a key, nobody is signed in there.
 */
export const shareKey = (page: BrowserContext | Page, shared: Shared | null) =>
  page.route(
    isKey,
    answerWith(
      shared ? { _tag: "Allowed", key: shared.key } : { _tag: "SignedOut" },
    ),
  );

/** The same, in a browser that a program sent here before. */
export async function rememberProgram(page: Page, shared: Shared) {
  await shareKey(page, shared);
  await page.addInitScript(() =>
    localStorage.setItem("studio-assistant-reach", JSON.stringify("computer")),
  );
}

/** Stands in for Accounts, where this person let no program in. */
export const allowNoProgram = (page: Page) =>
  page.route(isKey, answerWith({ _tag: "NoProgram" }));

/** Takes the access back in Accounts, and comes back to this page. */
export async function takeAccessBack(page: Page) {
  await allowNoProgram(page);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );
}

/** Opens the page again while Accounts is out of reach. */
export async function loseAccounts(page: Page) {
  await page.route(isKey, (route) => route.abort());
  await page.reload();
}

/** Lets an assistant use the app that is open, as a person does it. */
export async function connectAssistant(
  page: Page,
  shared: Shared,
  {
    settings = "/settings",
    may,
  }: {
    settings?: string;
    /** Left out where an assistant can only look. */
    may?: "Look only" | "Look and edit";
  } = {},
) {
  await shareKey(page, shared);
  await page.goto(`${settings}?section=assistant#computer`);
  // What is clicked before the page's scripts run is gone, so this comes first.
  await expect(page.getByText("Connected on this computer")).toBeVisible();
  const choice = page.getByRole("radio", { name: "Look and edit" });
  if (!may) return expect(choice).toHaveCount(0);
  const chosen = page.getByRole("radio", { name: may });
  await chosen.click();
  await expect(chosen).toBeChecked();
}
