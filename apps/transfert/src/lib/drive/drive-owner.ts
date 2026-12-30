import type { StudioUser } from "@shikanime-studio/foundation/auth/session";

export type DriveUser = Pick<StudioUser, "id" | "email"> & {
  readonly emailVerified: boolean;
};

/**
 * Whether this person has room in the studio's own storage. `owners` are the addresses that do, apart
 * by commas: a secret, since the code is public. Without it, nobody has.
 * Anyone else has a drive once they connect their Google Drive.
 */
export function hasDrive(
  user: Pick<DriveUser, "email" | "emailVerified">,
  owners: string | undefined,
): boolean {
  const listed = (owners ?? "")
    .split(",")
    .map((owner) => owner.trim().toLowerCase())
    .filter((owner) => owner !== "");
  return user.emailVerified && listed.includes(user.email.toLowerCase());
}
