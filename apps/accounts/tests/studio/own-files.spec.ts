import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { enterApp, person } from "../testings/people";
import { giveRoom } from "../testings/room";

/** Someone's files in Boites, which knows them by their id in Accounts. */

const site = developmentSite("boites");

test("who gets room in Boites finds their files after signing in", async ({
  browser,
}) => {
  const who = await person(browser);
  await enterApp(who, "boites");
  await expect(
    who.page.getByRole("heading", {
      name: "There is no room for your files yet",
    }),
  ).toBeVisible();
  await giveRoom(who);
  await who.page.goto(site);
  await expect(
    who.page.getByRole("heading", { name: "Your files", exact: true }),
  ).toBeVisible();
  await expect(who.page.getByText("Nothing here yet")).toBeVisible();
  await who.page.context().close();
});
