import { test as setup } from "@playwright/test";
import { person, plan } from "../testings/people";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev server compiles the app", async ({ browser }) => {
  setup.setTimeout(180_000);
  // Whoever is signed out is offered to sign in by Accounts, in a frame. That is
  // another dev server, and a page with a frame waits for it.
  const visitor = await browser.newContext();
  const landing = await visitor.newPage();
  await landing.goto("/", { waitUntil: "networkidle" });
  await landing.reload({ waitUntil: "networkidle" });
  await visitor.close();

  const host = await person(browser, "Mika");
  const { page } = host;
  for (const path of ["/", "/settings", `/s/${"0".repeat(24)}`]) {
    await page.goto(path, { waitUntil: "networkidle" });
  }
  await plan(host, { title: "Warm-up" });
  await page.reload({ waitUntil: "networkidle" });
});
