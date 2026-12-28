import { randomUUID } from "node:crypto";
import process from "node:process";

const { DRIVE_OWNER: known } = process.env;

/**
 * The address of who has a drive in Transfert, another one for each run. The
 * tests get the one of the process that started them.
 */
export const DriveOwner = known ?? `${randomUUID()}@example.com`;
Object.assign(process.env, { DRIVE_OWNER: DriveOwner });
