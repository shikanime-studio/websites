import type {
  NewTransfer,
  OpenedTransfer,
} from "@shikanime-studio/sdk/transfer";
import { askApp } from "@shikanime-studio/sdk/ask";
import { sendingPath, SendingRpcs } from "@shikanime-studio/sdk/sending";
import { fileUrl } from "@shikanime-studio/sdk/transfer";
import {
  NotConnected,
  StudioFull,
  TransfertAway,
  TransfertFull,
} from "@shikanime-studio/sorties-sdk/contract";
import { Context, Effect, Layer, Schema } from "effect";

/** The permission that someone gave Sorties to send with Transfert. */
export interface Permission {
  readonly id: string;
  readonly userId: string;
}

export interface DeliveredFile {
  readonly transfer: string;
  readonly position: number;
  readonly size: number;
  readonly body: ReadableStream<Uint8Array>;
}

/** Transfert, used in the name of the people who allowed it. */
export class Transfert extends Context.Service<
  Transfert,
  {
    /** Makes room for the files behind a new link. */
    readonly open: (
      permission: Permission,
      files: (typeof NewTransfer)["Type"],
    ) => Effect.Effect<
      (typeof OpenedTransfer)["Type"],
      NotConnected | TransfertFull | StudioFull | TransfertAway
    >;
    /** Puts one file in its place. Doing it again changes nothing. */
    readonly fill: (
      permission: Permission,
      file: DeliveredFile,
    ) => Effect.Effect<void, NotConnected | TransfertAway>;
    /** Takes the files back. The link then leads nowhere. */
    readonly revoke: (
      permission: Permission,
      transfer: string,
    ) => Effect.Effect<void, NotConnected | TransfertAway>;
  }
>()("@shikanime-studio/sorties/Transfert") {}

const isKnown = Schema.is(
  Schema.Union([NotConnected, TransfertFull, StudioFull, TransfertAway]),
);
const asAway = (cause: unknown) => new TransfertAway({ cause });

/** Transfert at `site`, with the tokens of Accounts that `tokenOf` finds. */
export const transfertAt = ({
  site,
  tokenOf,
}: {
  readonly site: string;
  /** Fails when Accounts gives none, as after someone took it back. */
  readonly tokenOf: (permission: Permission) => Promise<string>;
}) => {
  const token = (permission: Permission) =>
    Effect.tryPromise({
      try: () => tokenOf(permission),
      catch: () => new NotConnected(),
    });

  const toTransfert = (token: string) => ({
    ...{ url: `${site}${sendingPath}`, token },
    within: "10 seconds" as const,
  });

  return Layer.succeed(Transfert, {
    open: (permission, payload) =>
      Effect.flatMap(token(permission), (bearer) =>
        askApp(SendingRpcs, toTransfert(bearer), (transfert) =>
          transfert.open(payload),
        ),
      ).pipe(
        Effect.catchTags({
          NotAuthorized: () => new NotConnected(),
          NoRoom: () => new TransfertFull(),
          StudioFull: () => new StudioFull(),
        }),
        Effect.mapError((error) => (isKnown(error) ? error : asAway(error))),
      ),
    revoke: (permission, id) =>
      Effect.flatMap(token(permission), (bearer) =>
        askApp(SendingRpcs, toTransfert(bearer), (transfert) =>
          transfert.revoke({ id }),
        ),
      ).pipe(
        Effect.catchTag("NotAuthorized", () => new NotConnected()),
        Effect.mapError((error) => (isKnown(error) ? error : asAway(error))),
      ),
    fill: Effect.fnUntraced(function* (
      permission,
      { transfer, position, size, body },
    ) {
      const bearer = yield* token(permission);
      // Passed on as it comes in: a file is larger than what fits in memory.
      const request: RequestInit & { duplex: "half" } = {
        method: "PUT",
        headers: {
          authorization: `Bearer ${bearer}`,
          "content-length": String(size),
        },
        body,
        duplex: "half",
      };
      const { ok, status } = yield* Effect.tryPromise({
        try: (signal) =>
          fetch(fileUrl(site, transfer, position), { ...request, signal }),
        catch: asAway,
      });
      if (status === 401) return yield* new NotConnected();
      if (!ok) return yield* asAway(status);
    }),
  });
};
