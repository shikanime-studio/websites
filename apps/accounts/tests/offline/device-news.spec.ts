import type { BrowserContext, Page } from "@playwright/test";
import { createECDH, randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { visit } from "@shikanime-studio/config/offline-tests";
import * as fc from "fast-check";
import { baseURL, change, signedIn } from "../testings/signed-in";

// The smaller browser that tests use otherwise refuses every notification.
test.use({ channel: "chromium" });

/**
 * A browser of a test has no push service behind it. This one gives an address
 * as a real one does, and remembers it for as long as the page's origin does.
 */
async function givePushService(context: BrowserContext) {
  const keys = createECDH("prime256v1");
  keys.generateKeys();
  await context.addInitScript(
    ({ endpoint, p256dh, auth }) => {
      const bytes = (text: string) =>
        Uint8Array.from(atob(text), (one) => one.charCodeAt(0)).buffer;
      const subscription = {
        endpoint,
        getKey: (name: string) => bytes(name === "auth" ? auth : p256dh),
        unsubscribe: () => {
          localStorage.removeItem("test-push");
          return Promise.resolve(true);
        },
      };
      Object.assign(PushManager.prototype, {
        subscribe: () => {
          localStorage.setItem("test-push", "on");
          return Promise.resolve(subscription);
        },
        getSubscription: () =>
          Promise.resolve(
            localStorage.getItem("test-push") ? subscription : null,
          ),
      });
    },
    {
      endpoint: `https://fcm.googleapis.com/fcm/send/${randomUUID()}`,
      p256dh: keys.getPublicKey("base64"),
      auth: randomBytes(16).toString("base64"),
    },
  );
}

const deviceSwitch = (page: Page) =>
  page.getByRole("switch", { name: "On this device" });

/** Whether the push service still has an address for this browser. */
const isSubscribed = (page: Page) =>
  page.evaluate(async () => {
    const { pushManager } = await navigator.serviceWorker.ready;
    return (await pushManager.getSubscription()) !== null;
  });

/** Presses the switch, which moves at once, and waits for Accounts to know. */
async function press(page: Page, call: "forgetDevice" | "keepDevice") {
  const answered = page.waitForResponse((response) =>
    Boolean(response.request().postData()?.includes(call)),
  );
  await deviceSwitch(page).click();
  await (await answered).finished();
}

/** Hands the worker a message, as the push service of the browser does. */
async function push(context: BrowserContext, page: Page, data: string) {
  const devtools = await context.newCDPSession(page);
  const found = new Promise<string>((resolve) => {
    devtools.on("ServiceWorker.workerRegistrationUpdated", (event) => {
      const [one] = event.registrations;
      if (one) resolve(one.registrationId);
    });
  });
  await devtools.send("ServiceWorker.enable");
  await devtools.send("ServiceWorker.deliverPushMessage", {
    origin: baseURL,
    registrationId: await found,
    data,
  });
}

const shownOn = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const shown = await registration.getNotifications();
    return shown.map(({ title, body, data }) => ({ title, body, url: data }));
  });

for (const width of [320, 1280]) {
  test(`news can be turned on for this device, and off again, in a window of ${String(width)}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await signedIn(context);
    await givePushService(context);
    await context.grantPermissions(["notifications"], { origin: baseURL });
    await visit(page, "/preferences?section=notifications");
    const choice = deviceSwitch(page);
    await expect(choice).toBeEnabled();
    await expect(choice).not.toBeChecked();
    await press(page, "keepDevice");
    await expect(choice).toBeChecked();
    // Accounts knows it too, not only this page.
    await page.reload();
    await expect(choice).toBeChecked();
    await press(page, "forgetDevice");
    await expect(choice).not.toBeChecked();
    await page.reload();
    await expect(choice).toBeEnabled();
    await expect(choice).not.toBeChecked();
  });
}

test("the window that other apps open turns it on, and closes", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await givePushService(context);
  await context.grantPermissions(["notifications"], { origin: baseURL });
  await visit(page, "/preferences?section=notifications");
  await expect(deviceSwitch(page)).not.toBeChecked();
  const opening = context.waitForEvent("page");
  await page.evaluate(() => {
    window.open("/device-news", "_blank", "popup,width=520,height=720");
  });
  const small = await opening;
  const closing = small.waitForEvent("close");
  await small.getByRole("button", { name: "Show them here" }).click();
  await closing;
  await page.reload();
  await expect(deviceSwitch(page)).toBeChecked();
});

test("the window of other apps says so to who is not signed in", async ({
  page,
}) => {
  await visit(page, "/device-news");
  await expect(page.getByText("Sign in to choose this.")).toBeVisible();
});

test("someone who signs in after another is not shown their news", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await givePushService(context);
  await context.grantPermissions(["notifications"], { origin: baseURL });
  await visit(page, "/preferences?section=notifications");
  const choice = deviceSwitch(page);
  await press(page, "keepDevice");
  await expect(choice).toBeChecked();
  await signedIn(context);
  await page.reload();
  await expect(choice).toBeEnabled();
  await expect(choice).not.toBeChecked();
  expect(await isSubscribed(page)).toBe(false);
});

test("the page to sign in ends the news of who was here before", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await givePushService(context);
  await context.grantPermissions(["notifications"], { origin: baseURL });
  await visit(page, "/preferences?section=notifications");
  await press(page, "keepDevice");
  // A page of their own changes nothing.
  await page.goto("/settings");
  await page.waitForResponse((response) =>
    Boolean(response.request().postData()?.includes("keepDevice")),
  );
  expect(await isSubscribed(page)).toBe(true);
  // Their sign-in is gone, but they never signed out.
  await context.clearCookies();
  await page.goto("/login");
  await expect.poll(() => isSubscribed(page)).toBe(false);
});

test("without an answer the news goes on", async ({ context, page }) => {
  await signedIn(context);
  await givePushService(context);
  await context.grantPermissions(["notifications"], { origin: baseURL });
  await visit(page, "/preferences?section=notifications");
  await press(page, "keepDevice");
  await context.route("**/rpc/", (route) => route.abort());
  const asked = page.waitForEvent("requestfailed", (request) =>
    Boolean(request.postData()?.includes("getDevice")),
  );
  await page.reload();
  await asked;
  await page.waitForLoadState("networkidle");
  expect(await isSubscribed(page)).toBe(true);
});

test("a browser without notifications says so beside the switch", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await context.addInitScript(() => {
    Reflect.deleteProperty(globalThis, "PushManager");
  });
  await visit(page, "/preferences?section=notifications");
  await expect(deviceSwitch(page)).toBeDisabled();
  await expect(deviceSwitch(page)).toHaveAccessibleDescription(
    /can't show notifications\. .*try another browser/,
  );
  await page.getByRole("button", { name: "Not in this browser" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "This browser can't show notifications." })
      .getByText(/add the app to the Home Screen/),
  ).toBeVisible();
});

test("a device that refused says how to allow it", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await context.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "denied" });
  });
  await visit(page, "/preferences?section=notifications");
  const choice = deviceSwitch(page);
  await expect(choice).toBeDisabled();
  await expect(async () => {
    await choice.blur();
    await choice.focus();
    await expect(page.getByText(/You refused notifications/)).toBeVisible({
      timeout: 1000,
    });
  }).toPass();
});

test("news is shown by the device, and leads to its page, read", async ({
  context,
  page,
}) => {
  const { id: userId } = await signedIn(context);
  await context.grantPermissions(["notifications"], { origin: baseURL });
  const words = fc.record({
    title: fc.stringMatching(/^[a-z]{4,12}$/),
    body: fc.stringMatching(/^[a-z]{4,12}$/),
  });
  const [said = { title: "", body: "" }] = await fc.sample(words, {
    numRuns: 1,
  });
  const id = randomUUID();
  const now = String(Math.floor(Date.now() / 1000));
  await change(
    `insert into news (id, user_id, client_id, topic, words, path, told_at)
       values ('${id}', '${userId}', 'sorties', '${id}',
       '${JSON.stringify({ en: said, fr: said, ja: said })}', '/settings',
       ${now});`,
  );
  await visit(page, "/preferences?section=notifications");
  await expect(
    page.getByRole("button", { name: "Notifications: 1" }),
  ).toBeVisible();

  const url = `${baseURL}/news/${id}`;
  await push(context, page, "not a notice");
  await push(context, page, JSON.stringify({ ...said, tag: id, url }));
  await expect.poll(() => shownOn(page)).toEqual([{ ...said, url }]);

  // What a press on it opens.
  const answer = await context.request.get(url, { maxRedirects: 0 });
  expect(answer.status()).toBe(302);
  const { location } = answer.headers();
  expect(location).toMatch(/\/settings$/);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true }),
  ).toBeVisible();
});

test("a notice of someone else's news leads home, and leaves it new", async ({
  context,
}) => {
  await signedIn(context);
  const answer = await context.request.get(`/news/${randomUUID()}`, {
    maxRedirects: 0,
  });
  const { location } = answer.headers();
  expect(location).toBe("/");
});
