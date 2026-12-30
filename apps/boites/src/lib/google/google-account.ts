import type { Store } from "../store";
import { and, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { accounts, people } from "../../schema";
import { attempt } from "../attempt";

/** What Better Auth calls Google. */
export const GoogleProvider = "google";
/** Only the files that Boites makes, and nothing else of the drive. */
export const GoogleScope = "https://www.googleapis.com/auth/drive.file";

const inAccounts = alias(accounts, "in_accounts");

/**
 * The permission for someone's Google Drive, or null for who gave none. They
 * can link an account of Google and refuse the files: then it lacks the scope.
 */
export const findGoogle = ({ db }: Pick<Store, "db">, person: string) =>
  Effect.map(
    attempt(() =>
      db
        .select({ id: accounts.id, userId: accounts.userId })
        .from(accounts)
        .innerJoin(inAccounts, eq(inAccounts.userId, accounts.userId))
        .where(
          and(
            eq(inAccounts.providerId, "accounts"),
            eq(inAccounts.accountId, person),
            eq(accounts.providerId, GoogleProvider),
            sql`' ' || replace(${accounts.scope}, ',', ' ') || ' '
              like ${`% ${GoogleScope} %`}`,
          ),
        )
        // Who connected another account of Google means that one from then on.
        .orderBy(desc(accounts.updatedAt))
        .limit(1),
    ),
    ([found]) => found ?? null,
  );
export type Permission = NonNullable<
  Effect.Success<ReturnType<typeof findGoogle>>
>;

/**
 * Forgets the permission, so new files go to our storage. It is not taken back
 * at Google, which would end what the other apps of the studio were allowed.
 */
export const forgetGoogle = ({ db }: Pick<Store, "db">, person: string) =>
  Effect.asVoid(
    attempt(() =>
      db.batch([
        db.delete(accounts).where(
          and(
            eq(accounts.providerId, GoogleProvider),
            sql`${accounts.userId} in (select user_id from account
              where provider_id = 'accounts' and account_id = ${person})`,
          ),
        ),
        db
          .update(people)
          .set({ chosenStorage: "studio" })
          .where(eq(people.id, person)),
      ]),
    ),
  );
