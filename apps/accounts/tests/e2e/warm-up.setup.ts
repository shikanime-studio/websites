import { developmentSite } from "@shikanime-studio/design/ports";
import { signIn } from "../testings/sign-in";
import { test as setup } from "../testings/without-google";

/** The first visit to a new dev server, which is slow. No test is about this. */
setup("the dev servers compile the apps", async ({ page }) => {
  setup.setTimeout(180_000);
  const open = (path: string) => page.goto(path, { waitUntil: "networkidle" });
  await open("/");
  await signIn(page);
  await open("/settings");
  await open("/settings/profile");
  await open("/settings/security");
  // Transfert, with the prompt that Accounts puts in it.
  await open(developmentSite("transfert"));
});
