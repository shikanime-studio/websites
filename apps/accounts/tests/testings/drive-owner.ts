import { randomUUID } from "node:crypto";
import process from "node:process";

const { DRIVE_OWNER: known } = process.env;

/** Other people for each run, but the same ones in all of its processes. */
const run = known ?? randomUUID();
Object.assign(process.env, { DRIVE_OWNER: run });

/**
 * The addresses of who has a drive in Transfert. Each test has its own, as
 * Accounts asks someone only once whether an app may know them.
 */
export const DriveOwners = {
  projects: `projects-${run}@example.com`,
  photos: `photos-${run}@example.com`,
} as const;
