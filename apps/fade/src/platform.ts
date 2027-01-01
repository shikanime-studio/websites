import { openD1 } from "@shikanime-studio/platform/cloudflare";
import { env } from "cloudflare:workers";

/**
 * All that Fade has from Cloudflare, under names that say what it is for. Only
 * the room of the devices knows the host too, as it is a part of it.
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

/** Where the devices of one person find each other. */
export const deviceRoomOf = (userId: string) =>
  env.DEVICE_ROOMS.getByName(userId);

/** Where assistants and the tab of a person meet, by their id in Accounts. */
export const assistantRoomOf = (person: string) =>
  env.ASSISTANT_ROOMS.getByName(person);
