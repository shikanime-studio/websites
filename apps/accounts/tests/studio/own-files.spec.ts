import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import { Schema } from "effect";
import { enterApp, person } from "./people";

/** Someone's files in Boites, which knows them by their id in Accounts. */

const Session = Schema.Struct({ user: Schema.Struct({ id: Schema.String }) });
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
  const session = await who.page.request.get(
    `${developmentSite("accounts")}/api/auth/get-session`,
  );
  const { user } = Schema.decodeUnknownSync(Session)(await session.json());
  // As the studio does by hand for the people it lists.
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "d1", "execute", "boites", "--local"],
      ...[
        "--command",
        `insert into person (id, storage_since) values ('${user.id}', 1)`,
      ],
    ],
    { cwd: "../boites", stdio: "pipe" },
  );
  await who.page.goto(site);
  await expect(
    who.page.getByRole("heading", { name: "Your files", exact: true }),
  ).toBeVisible();
  await expect(who.page.getByText("Nothing here yet")).toBeVisible();
  await who.page.context().close();
});
