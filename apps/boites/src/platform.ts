import { flagshipProvider } from "@shikanime-studio/flags/cloudflare";
import { openD1 } from "@shikanime-studio/platform/cloudflare";
import { env } from "cloudflare:workers";

/**
 * All that Boites has from Cloudflare, under names that say what it is for. No
 * other file knows who runs this app.
 */

export { tracing } from "cloudflare:workers";

/** What this app is told where it runs. It is read with `Settings`. */
export const told: object = env;

/** The database of this app. */
export const openDatabase = () => openD1(env.DB);

/** Where the studio keeps the contents of files. */
export const bucket = env.BUCKET;

/** How much people may keep, which is changed without a deployment. */
export const flags = flagshipProvider(env.FLAGS);

/** How often something may be asked. */
export const paces = {
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
};

/** Where assistants and the tab of a person meet, by their id in Accounts. */
export const assistantRoomOf = (person: string) =>
  env.ASSISTANT_ROOMS.getByName(person);
