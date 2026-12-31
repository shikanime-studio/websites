import type { EmailNewsChoice } from "@shikanime-studio/accounts-sdk/email-news";
import type { Database } from "@shikanime-studio/platform";
import { eq } from "drizzle-orm";
import { users, userSettings } from "../../schema";

/** Whether someone gets news by email, and has an address that is theirs. */
export async function readEmailNews(db: Database.Db, userId: string) {
  const [found] = await db
    .select({
      verified: users.emailVerified,
      since: userSettings.emailNewsSince,
      language: userSettings.emailNewsLanguage,
    })
    .from(users)
    .leftJoin(userSettings, eq(userSettings.userId, users.id))
    .where(eq(users.id, userId));
  return {
    state: found?.since ? ("on" as const) : ("off" as const),
    language: found?.language ?? null,
    address: found?.verified ? ("verified" as const) : ("unverified" as const),
  };
}

export async function setEmailNews(
  db: Database.Db,
  userId: string,
  { state, language }: EmailNewsChoice,
  now: Date,
): Promise<void> {
  const chosen = {
    emailNewsSince: state === "on" ? now : null,
    emailNewsLanguage: language,
  };
  await db
    .insert(userSettings)
    .values({ userId, ...chosen })
    .onConflictDoUpdate({ target: userSettings.userId, set: chosen });
}

/** For who followed the link of an email, which only ends them. */
export async function stopEmailNews(
  db: Database.Db,
  userId: string,
): Promise<void> {
  await db
    .update(userSettings)
    .set({ emailNewsSince: null })
    .where(eq(userSettings.userId, userId));
}
