import type { StudioUser } from "@shikanime-studio/sdk/session";

export type DriveUser = Pick<StudioUser, "id" | "email"> & {
  readonly emailVerified: boolean;
};

/** Addresses with room in the studio's own storage, in small letters. */
export type Owners = ReadonlySet<string>;

/** Those in a text with commas between them. */
export const ownersIn = (listed: string): Owners =>
  new Set(
    listed
      .split(",")
      .map((owner) => owner.trim().toLowerCase())
      .filter((owner) => owner !== ""),
  );

/**
 * Whether this person has room in the studio's own storage. Anyone else has a
 * drive once they connect their Google Drive.
 */
export const hasDrive = (
  { email, emailVerified }: Pick<DriveUser, "email" | "emailVerified">,
  owners: Owners,
): boolean => emailVerified && owners.has(email.toLowerCase());
