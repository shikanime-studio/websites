import type { Page } from "@playwright/test";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/foundation/auth/session";
import { SendRpcs } from "@shikanime-studio/foundation/sending/contract";
import { NotConnected } from "@shikanime-studio/foundation/sending/failures";
import { transferUrl } from "@shikanime-studio/sdk/transfer";
import { Effect, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";

const site = developmentSite("transfert");
const user = { id: "me", name: "Me", email: "me@example.com", image: null };

export interface SentFile {
  readonly name: string;
  readonly bytes: Uint8Array | null;
}

/** Transfert behind the server of Fade, as far as sending goes. */
export interface Sending {
  /** Whether they are signed in, and let Fade use it. */
  who: "in" | "out" | "new";
  /** The files that do not get through, by position. */
  lost: ReadonlySet<number>;
  /** By the id of the link. Those that were taken back are gone. */
  readonly links: Map<string, { title: string; files: SentFile[] }>;
  /** How often each file came, by `link/position`. */
  readonly puts: string[];
  readonly addressOf: (id: string) => string;
}

/** What a page asks of the server of Fade. */
export const sendCalls = /\/rpc\/send\/?$/;

/** Answers for both, so that a test sees what a page sends. */
export async function answerSending(page: Page): Promise<Sending> {
  const sending: Sending = {
    ...{ who: "in", lost: new Set(), links: new Map(), puts: [] },
    addressOf: (id) => transferUrl(site, id),
  };
  const allowed = Effect.suspend(() =>
    sending.who === "new" ? Effect.fail(new NotConnected()) : Effect.void,
  );
  const handlers = Layer.merge(
    SendRpcs.toLayer({
      check: () => allowed,
      open: ({ id = "", title, files }) =>
        Effect.map(allowed, () => {
          const link = sending.links.get(id) ?? {
            title,
            files: files.map(({ name }) => ({ name, bytes: null })),
          };
          sending.links.set(id, link);
          return {
            ...{ id, site, uploadKey: `key-${id}` },
            expiresAt: Date.now() + 86_400_000,
            arrived: link.files.flatMap(({ bytes }, at) => (bytes ? [at] : [])),
          };
        }),
      email: ({ addresses }) =>
        Effect.succeed(
          addresses.map((email) => ({
            email,
            outcome: "unreachable" as const,
          })),
        ),
      revoke: ({ id }) => Effect.sync(() => void sending.links.delete(id)),
    }),
    Layer.succeed(SignedIn, (call) =>
      Effect.suspend(() =>
        sending.who === "out"
          ? Effect.fail(new NotSignedIn())
          : Effect.provideService(call, CurrentUser, user),
      ),
    ),
  );

  // Not `answerRpc`, which asks Vite whether the devtools are on.
  const rpc = toWebHandler(
    Effect.gen(function* () {
      const services = yield* Layer.build(
        Layer.merge(handlers, RpcSerialization.layerJson),
      );
      const answer = yield* Effect.provide(
        RpcServer.toHttpEffect(SendRpcs),
        services,
      );
      return yield* answer;
    }),
  );
  await page.route(sendCalls, async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.fallback();
    const answer = await rpc(
      new Request(request.url(), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: request.postData(),
      }),
    );
    await route.fulfill({
      status: answer.status,
      contentType: "application/json",
      body: await answer.text(),
    });
  });
  await page.route(`${site}/api/sending/transfers/**`, async (route) => {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization, content-type",
      "access-control-allow-methods": "PUT",
    };
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers });
    }
    const [id = "", at = ""] = request.url().split("/").slice(-2);
    const position = Number(at);
    const link = sending.links.get(id);
    const file = link?.files[position];
    const { authorization } = request.headers();
    const isTheirs = authorization === `Bearer key-${id}`;
    if (!link || !file || !isTheirs) {
      return route.fulfill({ status: 404, headers });
    }
    if (sending.lost.has(position)) {
      return route.fulfill({ status: 422, headers });
    }
    sending.puts.push(`${id}/${at}`);
    const bytes = request.postDataBuffer();
    link.files[position] = { ...file, bytes };
    await route.fulfill({ status: 204, headers });
  });
  return sending;
}
