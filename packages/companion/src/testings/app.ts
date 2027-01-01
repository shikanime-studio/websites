import type { TestAccounts } from "./accounts";
import { once } from "node:events";
import { createServer } from "node:http";
import { buffer } from "node:stream/consumers";
import { PageAway } from "@shikanime-studio/mcp/asking";
import { answerOnce } from "@shikanime-studio/mcp/once";
import { assistantHeader } from "@shikanime-studio/sdk/assistants";
import { Effect } from "effect";

/** A stand-in for Fade online, whose address for assistants is the real one. */

export interface TestApp {
  readonly site: string;
  /** From then on no tab of it is open anywhere. */
  readonly close: () => void;
  readonly stop: () => Promise<void>;
}

/** Its tab says what it was asked. */
export async function startApp({ token }: TestAccounts): Promise<TestApp> {
  let isOpen = true;
  let site = "";
  const answer = (request: Request) => {
    if (request.headers.get("authorization") !== `Bearer ${token()}`) {
      return Promise.resolve(new Response(null, { status: 401 }));
    }
    const by = decodeURIComponent(request.headers.get(assistantHeader) ?? "");
    return Effect.runPromise(
      answerOnce(request, {
        ...{ app: "fade", site, by, told: [] },
        ask: (value) =>
          isOpen
            ? Effect.succeed({ _tag: "answer", id: 1, value })
            : Effect.fail(new PageAway()),
      }),
    );
  };
  const server = createServer((request, response) => {
    const go = async () => {
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        headers.set(name, String(value));
      }
      const body = new Uint8Array(await buffer(request));
      const said = await answer(
        new Request(`${site}${request.url ?? ""}`, {
          ...{ method: "POST", headers, body },
        }),
      );
      response.writeHead(said.status, Object.fromEntries(said.headers));
      response.end(new Uint8Array(await said.arrayBuffer()));
    };
    void go();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Not a port");
  }
  site = `http://127.0.0.1:${address.port}`;
  return {
    site,
    close: () => {
      isOpen = false;
    },
    stop: async () => {
      server.close();
      server.closeAllConnections();
      await once(server, "close");
    },
  };
}
