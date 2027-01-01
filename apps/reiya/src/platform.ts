import { openD1 } from "@shikanime-studio/platform/cloudflare";
import { env } from "cloudflare:workers";

/**
 * All that Reiya has from Cloudflare, under names that say what it is for.
 * No other file knows who runs this app.
 */

export { tracing } from "cloudflare:workers";

/** What this app is told where it runs. It is read with `Settings`. */
export const told: object = env;

/** The database of this app. */
export const openDatabase = () => openD1(env.DB);

/** How often something may be asked. */
export const paces = {
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
};

/** Where assistants and the tab of a person meet, by their id in Accounts. */
export const assistantRoomOf = (person: string) =>
  env.ASSISTANT_ROOMS.getByName(person);
