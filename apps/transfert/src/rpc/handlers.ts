import type { TransferRow } from "@shikanime-studio/transfert-sdk/contract";
import type { Stores } from "../lib/stores";
import { Mailer } from "@shikanime-studio/email";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import {
  BoitesAway,
  TransferRefused,
  TransfertRpcs,
  WrongPassword,
} from "@shikanime-studio/transfert-sdk/contract";
import { LinkGone } from "@shikanime-studio/transfert-sdk/sending";
import { env as cloudflareEnv } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { Context, Effect, Option, Predicate, Schema } from "effect";
import { Cookies } from "effect/http";
import { identity } from "../lib/auth";
import { boitesOfCaller } from "../lib/boites/boites-server";
import { keepBehind } from "../lib/boites/keeping";
import { SITE } from "../lib/config";
import { createD1Database } from "../lib/db";
import { decided } from "../lib/decided";
import { emailLink } from "../lib/emails/link-email";
import { mayOpen, passFor } from "../lib/links/link-pass";
import { isGuessing, sendingRules } from "../lib/plan-limits";
import { emailPolicy } from "../lib/policy";
import { removeTransfers } from "../lib/remove-transfers";
import { authSecret } from "../lib/secrets";
import {
  changeTransfer,
  fileId,
  findTransfer,
  seeDownloads,
  sentTransfers,
  takeTransfer,
} from "../lib/transfer-store";
import { canZip, isOnDevice, UploadIntentSchema } from "../lib/transfert";
import { workerStores } from "../lib/worker-stores";
import { accounts, transfers } from "../schema";

/** Has Boites keep the files of a new link, or leaves nothing of the link. */
const keepOrRemove = Effect.fnUntraced(function* (stores: Stores, id: string) {
  const link = yield* Effect.promise(() => findTransfer(stores.db, id));
  if (!link) return yield* new BoitesAway();
  const refuse = (reason: TransferRefused["reason"]) => () =>
    Effect.andThen(
      Effect.promise(() => removeTransfers(stores, eq(transfers.id, id))),
      new TransferRefused({ reason }),
    );
  return yield* keepBehind(stores.db, link).pipe(
    Effect.provide(boitesOfCaller),
    Effect.scoped,
    Effect.catchTags({
      NotAllowed: refuse("notAllowed"),
      Denied: refuse("notAllowed"),
      NotFound: refuse("changed"),
      Changed: refuse("changed"),
    }),
    // Accounts or Boites did not answer. It goes on from here the next time.
    Effect.mapError((error) =>
      Predicate.isTagged(error, "TransferRefused") ? error : new BoitesAway(),
    ),
  );
});

const readIntent = Schema.decodeUnknownOption(UploadIntentSchema);

/** The browser that asks. */
export class Browser extends Context.Service<
  Browser,
  {
    readonly headers: Headers;
    /** Gives it a cookie, with the answer. */
    readonly keep: (cookie: string) => void;
  }
>()("@shikanime-studio/transfert/Browser") {}

export const handlersLayer = TransfertRpcs.toLayer({
  createTransfer: (payload) =>
    Effect.gen(function* () {
      const user = yield* CurrentUser;
      const parsed = readIntent(payload);
      if (Option.isNone(parsed)) {
        return yield* new TransferRefused({ reason: "invalid" });
      }
      if (yield* Effect.orDie(sendingRules.isTooFast(user.id))) {
        return yield* new TooFast();
      }
      const most = yield* Effect.orDie(sendingRules.mostFor(user.id));
      const mostOfAll = yield* sendingRules.mostOfAll;
      const stores = workerStores();
      const taken = yield* Effect.promise(() =>
        takeTransfer(stores, user.id, { ...parsed.value, most, mostOfAll }),
      );
      if (typeof taken === "string") {
        return yield* new TransferRefused({ reason: taken });
      }
      const { id, arrived } = taken;
      const kept = parsed.value.files.every(isOnDevice)
        ? []
        : yield* keepOrRemove(stores, id);
      return { url: `/t/${id}`, arrived: [...arrived, ...kept] };
    }),
  getTransferMeta: ({ id }) =>
    Effect.flatMap(Browser, ({ headers }) =>
      Effect.promise(async () => {
        const found = await findTransfer(createD1Database(), id);
        if (!found) return { _tag: "gone" as const };
        const { files, received } = found;
        const isReceived = received !== null;
        const transfer = { ...found.transfer, isReceived };
        const isOpen = await mayOpen(
          Effect.runSync(authSecret),
          transfer,
          headers,
          identity.userOf,
        );
        if (!isOpen) {
          return { _tag: isReceived ? "private" : "locked" } as const;
        }
        return {
          _tag: "open" as const,
          title: transfer.title ?? "",
          message: transfer.message ?? "",
          expiresAt: transfer.expiresAt.toISOString(),
          zip: canZip(files),
          files: files.map(({ position, filename, sizeBytes }) => ({
            id: fileId(transfer.id, position),
            filename,
            size: sizeBytes,
          })),
        };
      }),
    ),
  unlockTransfer: ({ id, password }) =>
    Effect.gen(function* () {
      const { headers, keep } = yield* Browser;
      if (yield* isGuessing(id, headers.get("cf-connecting-ip") ?? undefined)) {
        return yield* new TooFast();
      }
      const found = yield* Effect.promise(() =>
        findTransfer(createD1Database(), id),
      );
      if (!found) return yield* new LinkGone();
      const link = {
        ...found.transfer,
        isReceived: found.received !== null,
      };
      const pass = yield* Effect.promise(() =>
        passFor(Effect.runSync(authSecret), link, password),
      );
      if (pass) {
        const cookie = Cookies.makeCookieUnsafe(pass.name, pass.value, {
          // The files are at `/api`, and the calls at `/rpc`.
          path: "/",
          expires: found.transfer.expiresAt,
          httpOnly: true,
          sameSite: "lax",
          secure: SITE.startsWith("https:"),
        });
        keep(Cookies.serializeCookie(cookie));
      } else if (found.transfer.passwordHash !== null) {
        // Without a password there is nothing to be wrong about.
        return yield* new WrongPassword();
      }
    }),
  changeTransfer: ({ id: link, change }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const isThere = yield* Effect.promise(() =>
        changeTransfer(createD1Database(), id, link, change),
      );
      if (!isThere) return yield* new LinkGone();
    }),
  emailTransfer: ({ id, language, addresses }) =>
    Effect.gen(function* () {
      const db = createD1Database();
      const user = yield* CurrentUser;
      const link = yield* Effect.promise(() => findTransfer(db, id));
      // What came by a request opens for nobody else.
      if (link?.transfer.userId !== user.id || link.received) {
        return yield* new LinkGone();
      }
      const [person = user.id] = yield* Effect.promise(() =>
        accountsIdsOf(db, accounts, [user.id]),
      );
      const { name, email } = user;
      const sender = { person, name, email };
      return yield* emailLink(
        db,
        { site: SITE, sender, link, language },
        addresses,
        yield* decided(emailPolicy),
      ).pipe(Effect.provide(Mailer.layerCloudflare(cloudflareEnv.EMAIL)));
    }),
  listMyTransfers: () =>
    Effect.gen(function* () {
      const user = yield* CurrentUser;
      const rows = yield* Effect.promise(() =>
        sentTransfers(createD1Database(), user.id),
      );
      return rows.map(
        ({
          transfer,
          filename,
          fileCount,
          sizeBytes,
          recipients,
        }): TransferRow => ({
          id: transfer.id,
          filename,
          fileCount,
          title: transfer.title ?? "",
          message: transfer.message ?? "",
          access: transfer.passwordHash === null ? "link" : "password",
          sentWith: transfer.sentWith,
          size: sizeBytes,
          downloads: transfer.downloadCount,
          unseen: transfer.downloadCount - transfer.downloadSeenCount,
          expiresAt: transfer.expiresAt.toISOString(),
          recipients: recipients.map(({ email, outcome }) => ({
            email,
            outcome,
          })),
        }),
      );
    }),
  markSeen: () =>
    Effect.gen(function* () {
      const user = yield* CurrentUser;
      yield* Effect.promise(() => seeDownloads(createD1Database(), user.id));
    }),
  revokeTransfer: ({ id }) =>
    Effect.gen(function* () {
      const user = yield* CurrentUser;
      yield* Effect.promise(() =>
        removeTransfers(
          workerStores(),
          and(eq(transfers.userId, user.id), eq(transfers.id, id)),
        ),
      );
    }),
});
