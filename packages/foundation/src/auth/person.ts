import type { Database } from "@shikanime-studio/platform";
import type { Caller } from "@shikanime-studio/sdk/caller";
import { and, eq } from "drizzle-orm";
import { Option, Schema as S } from "effect";
import { accounts, users } from "./tables";

type Db = Database.Db;

/** What Accounts says of someone to an app that they allowed. */
export const Profile = S.Struct({
  sub: S.String.check(S.isMinLength(1)),
  name: S.String,
  email: S.String.check(S.isMinLength(3)),
  email_verified: S.Boolean,
  picture: S.optional(S.NullOr(S.String)),
});
export type ProfileType = (typeof Profile)["Type"];

const readProfile = S.decodeUnknownOption(Profile);

/** Asks Accounts who someone is, with the token that the other app showed. */
export const profilesIn =
  (accountsSite: string) =>
  async ({ token }: Caller): Promise<ProfileType | null> => {
    const answer = await fetch(`${accountsSite}/api/auth/oauth2/userinfo`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (!answer.ok) return null;
    return Option.getOrNull(readProfile(await answer.json()));
  };

async function knownAs(db: Db, subject: string): Promise<string | null> {
  const [account] = await db
    .select({ userId: accounts.userId })
    .from(accounts)
    .where(
      and(eq(accounts.providerId, "accounts"), eq(accounts.accountId, subject)),
    )
    .limit(1);
  return account?.userId ?? null;
}

/**
 * Who `subject` of Accounts is here. Someone who never came gets the account
 * that signing in would have made, so they find what is theirs when they do.
 * `null` when Accounts does not say who it is, or never checked their address.
 */
export async function personOf(
  db: Db,
  subject: string,
  profileOf: () => Promise<ProfileType | null>,
): Promise<string | null> {
  const known = await knownAs(db, subject);
  if (known !== null) return known;
  const profile = await profileOf();
  if (profile?.sub !== subject || !profile.email_verified) return null;

  const now = new Date();
  const email = profile.email.toLowerCase();
  // Two requests at once must not make two people.
  await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      name: profile.name,
      email,
      emailVerified: true,
      image: profile.picture ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: users.email });
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));
  if (!user) return null;
  await db
    .insert(accounts)
    .values({
      id: `accounts-${subject}`,
      accountId: subject,
      providerId: "accounts",
      userId: user.id,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing({ target: accounts.id });
  return user.id;
}
