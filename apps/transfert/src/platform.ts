import { Mailer } from "@shikanime-studio/email";
import { flagshipProvider } from "@shikanime-studio/flags/cloudflare";
import { openD1 } from "@shikanime-studio/platform/cloudflare";
import { env } from "cloudflare:workers";
import { r2Bucket } from "./lib/bucket";

/**
 * All that Transfert has from Cloudflare, under names that say what it is for.
 * No other file knows who runs this app.
 */

export { tracing, waitUntil } from "cloudflare:workers";

/** What this app is told where it runs. It is read with `Settings`. */
export const told: object = env;

/** The database of this app. */
export const openDatabase = () => openD1(env.DB);

/** Where the contents of files are, but for those in Boites. */
export const openBucket = () => r2Bucket(env.BUCKET);

/** What sends the emails of this app. */
export const mailer = () => Mailer.layerCloudflare(env.EMAIL);

/** What is on for whom, which is changed without a deployment. */
export const flags = flagshipProvider(env.FLAGS);

/** How often something may be asked. */
export const paces = {
  people: env.PEOPLE_PACE,
  addresses: env.ADDRESS_PACE,
  sending: env.SENDING_PACE,
  passwords: env.PASSWORD_PACE,
};

/** The same bytes, which fail when they are not `size` of them. */
export const sized = (body: ReadableStream<Uint8Array>, size: number) =>
  body.pipeThrough(new FixedLengthStream(size));

/** Where assistants and the tab of a person meet, by their id in Accounts. */
export const assistantRoomOf = (person: string) =>
  env.ASSISTANT_ROOMS.getByName(person);
