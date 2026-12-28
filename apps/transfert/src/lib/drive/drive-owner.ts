import type { StudioUser } from "@shikanime-studio/app/auth/session";

export type DriveUser = Pick<StudioUser, "id" | "email"> & {
  readonly emailVerified: boolean;
};

/**
 * Whether this person has a drive. `owners` are the addresses that do, apart
 * by commas: a secret, since the code is public. Without it, nobody has.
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
