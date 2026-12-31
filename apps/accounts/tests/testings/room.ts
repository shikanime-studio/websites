import type { Person } from "./people";
import { changeRows } from "@shikanime-studio/config/local-database";
import { developmentSite } from "@shikanime-studio/design/ports";
import { Schema } from "effect";

const Session = Schema.Struct({ user: Schema.Struct({ id: Schema.String }) });

/** What Accounts knows someone by, and every other app too. */
async function idOf({ page }: Person): Promise<string> {
  const session = await page.request.get(
    `${developmentSite("accounts")}/api/auth/get-session`,
  );
  return Schema.decodeUnknownSync(Session)(await session.json()).user.id;
}

/** Gives someone room in Boites, as the studio does by hand. */
export async function giveRoom(who: Person) {
  await changeRows(
    "boites",
    `insert into person (id, storage_since) values ('${await idOf(who)}', 1)
     on conflict (id) do update set storage_since = 1`,
  );
}
