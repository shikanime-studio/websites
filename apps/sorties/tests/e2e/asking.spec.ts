import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  dayFromNow,
  makeQuickly,
  person,
  setOwnDate,
} from "../testings/people";

/** What a calendar gets of a sortie. */

const word = fc.stringMatching(/^[A-Z][a-zéàü]{2,9}$/);
/** With all that means something else in a calendar file. */
const titles = fc
  .tuple(word, fc.constantFrom(", ", "; ", " \\ ", ": ", " "), word)
  .map((parts) => parts.join(""));

test("the calendar file says when and what, as the page does", async ({
  browser,
}) => {
  const host = await generated("Who", word);
  const title = await generated("The outing", titles);
  const day = dayFromNow(
    await generated("In how many days", fc.integer({ min: 2, max: 300 })),
  );
  const quarter = await generated(
    "The quarter of an hour",
    fc.integer({ min: 0, max: 95 }),
  );
  const time = [Math.floor(quarter / 4), (quarter % 4) * 15]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  const { page } = await person(browser, host);
  // No day is too far for a date of their own.
  await makeQuickly(page, title);
  await setOwnDate(page, day, time);
  await expect(page.getByText(`at ${time}`).first()).toBeVisible();

  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Add to calendar" }).click();
  await page.getByRole("menuitem", { name: "Another calendar" }).click();
  const file = readFileSync(await (await saving).path(), "utf8").replaceAll(
    "\r\n ",
    "",
  );
  const valueOf = (name: string) =>
    new RegExp(`^${name}:(.*)$`, "m").exec(file)?.[1]?.trimEnd() ?? "";
  expect(valueOf("SUMMARY").replace(/\\(.)/g, "$1")).toBe(title);
  expect(valueOf("DESCRIPTION")).toContain(new URL(page.url()).pathname);
  // The instant in the file, on the clocks of Paris.
  const instant = valueOf("DTSTART").replace(
    /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,
    "$1-$2-$3T$4:$5:$6Z",
  );
  const there = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(instant));
  expect(there).toBe(`${day} ${time}`);
});
