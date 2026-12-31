import type { BrowserContext, Route } from "@playwright/test";
import type { SortieChoice } from "@shikanime-studio/sorties-sdk/files";
import { Buffer } from "node:buffer";
import { developmentSite } from "@shikanime-studio/design/ports";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { CurrentUser, SignedIn } from "@shikanime-studio/sdk/session";
import { NotConnected } from "@shikanime-studio/sorties-sdk/contract";
import { Effect, Layer } from "effect";
import { SortieRpcs } from "../../src/lib/sorties/contract";
import { answerCall } from "./calls";

/**
 * The sorties of someone, and the link in Transfert that their photos go
 * behind, as far as Fade sees them. Both are held to their own tests.
 */

const TransfertFiles = `${developmentSite("transfert")}/api/sending/transfers/**`;
const Calls = /\/rpc\/sorties\/?$/;

interface Sent {
  readonly sortie: string;
  readonly names: readonly string[];
  readonly files: Map<number, Buffer>;
  /** Whether everyone on the sortie was told. */
  isShown: boolean;
}

export class FakeSorties {
  /** Whether they let Fade send to their sorties. */
  isAllowed = true;
  /** Whether they let Sorties use Transfert. */
  isConnected = true;
  /** How many files Transfert loses before it keeps one. */
  losing = 0;
  /** What was sent, by the id of its link. */
  readonly sent = new Map<string, Sent>();

  readonly sorties: readonly SortieChoice[];

  constructor(sorties: readonly SortieChoice[]) {
    this.sorties = sorties;
  }

  async serve(context: BrowserContext) {
    await context.route(Calls, (route) => this.#call(route));
    await context.route(TransfertFiles, (route) => this.#keep(route));
    // Accounts asks them, they say yes, and are led back.
    await context.route("**/api/auth/link-social", (route) => {
      this.isAllowed = true;
      return route.fulfill({ json: { url: "/sorties?asked=NotAllowed" } });
    });
  }

  readonly #handlers = SortieRpcs.toLayer({
    list: () =>
      this.isAllowed
        ? Effect.succeed(this.sorties)
        : Effect.fail(new NotAllowed()),
    start: ({ token, transfer, files }) =>
      Effect.suspend(() => {
        if (!this.isConnected) return Effect.fail(new NotConnected());
        const link = this.sent.get(transfer) ?? {
          ...{ sortie: token, isShown: false, files: new Map() },
          names: files.map(({ name }) => name),
        };
        this.sent.set(transfer, link);
        return Effect.succeed({
          ...{ id: transfer, uploadKey: "key", delivery: transfer },
          expiresAt: Date.now() + 86_400_000,
          arrived: [...link.files.keys()],
        });
      }),
    finish: ({ delivery }) =>
      Effect.sync(() => {
        this.sent.get(delivery)!.isShown = true;
      }),
  });

  async #call(route: Route) {
    const request = route.request();
    const signedIn = Layer.succeed(SignedIn, (call) =>
      Effect.provideService(call, CurrentUser, {
        ...{ id: "me", name: "Me", email: "me@example.com", image: null },
      }),
    );
    const answer = await answerCall(
      SortieRpcs,
      Layer.merge(this.#handlers, signedIn),
      new Request(request.url(), {
        method: request.method(),
        headers: request.headers(),
        body: new Uint8Array(request.postDataBuffer() ?? []),
      }),
    );
    return route.fulfill({
      status: answer.status,
      headers: Object.fromEntries(answer.headers),
      body: Buffer.from(await answer.arrayBuffer()),
    });
  }

  #keep(route: Route) {
    const request = route.request();
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization, content-type",
      "access-control-allow-methods": "PUT",
    };
    if (request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (this.losing > 0) {
      this.losing--;
      return route.fulfill({ status: 400, headers });
    }
    const [id = "", position = ""] = request.url().split("/").slice(-2);
    const bytes = request.postDataBuffer() ?? Buffer.alloc(0);
    this.sent.get(id)?.files.set(Number(position), bytes);
    return route.fulfill({ status: 204, headers });
  }
}
