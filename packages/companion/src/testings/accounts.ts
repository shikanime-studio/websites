import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";

/** A stand-in for Accounts, which says yes to a program at once. */

export interface TestAccounts {
  readonly site: string;
  /** What it gives to who signs in. */
  readonly key: string;
  /** What gets a program its next token, until it was used. */
  readonly renewal: () => string;
  /** How often it was used. */
  readonly renewals: () => number;
  /** What lets a program in now. */
  readonly token: () => string;
  /** Renews nothing any more, as after someone took the access back. */
  readonly takeBack: () => void;
  readonly stop: () => Promise<void>;
}

const random = () => randomBytes(32).toString("hex");

/** What a program asked for on the page where a person says yes. */
type Asked = URLSearchParams | undefined;

/** Whether who shows the code is who asked for it, as RFC 7636 says. */
function isSame(asked: Asked, form: URLSearchParams): boolean {
  const verifier = form.get("code_verifier") ?? "";
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return (
    challenge === asked?.get("code_challenge") &&
    form.get("redirect_uri") === asked.get("redirect_uri") &&
    form.get("client_id") === asked.get("client_id")
  );
}

/** Sends the browser back to the program with a code. */
function goBack(asked: URLSearchParams, code: string): string {
  const back = new URL(asked.get("redirect_uri") ?? "");
  back.searchParams.set("code", code);
  back.searchParams.set("state", asked.get("state") ?? "");
  return back.href;
}

/** With `isRefusing`, it gives no key. */
export async function startAccounts({
  isRefusing = false,
}: { readonly isRefusing?: boolean } = {}): Promise<TestAccounts> {
  const [key, code] = [random(), random()];
  let [renewal, token] = [random(), random()];
  let renewals = 0;
  let asked: Asked;
  const exit = (value: unknown) =>
    JSON.stringify([{ _tag: "Exit", exit: { _tag: "Success", value } }]);

  const answer = async (request: IncomingMessage, response: ServerResponse) => {
    const { pathname, searchParams } = new URL(request.url ?? "", "http://a");
    const body = await text(request);
    if (pathname === "/api/auth/oauth2/authorize") {
      asked = searchParams;
      const location = goBack(searchParams, code);
      return response.writeHead(302, { location }).end();
    }
    if (pathname === "/api/auth/oauth2/token") {
      const form = new URLSearchParams(body);
      const isNew = form.get("code") === code && isSame(asked, form);
      const isNext = form.get("refresh_token") === renewal;
      if (!isNew && !isNext) return response.writeHead(400).end();
      if (isNext) {
        renewals++;
        [renewal, token] = [random(), random()];
      }
      const given = { access_token: token, refresh_token: renewal };
      return response.end(JSON.stringify({ ...given, expires_in: 60 }));
    }
    const isIn = request.headers.authorization === `Bearer ${token}`;
    if (pathname !== "/rpc/local-key/" || !isIn) {
      return response.writeHead(401).end();
    }
    return response.end(
      exit(isRefusing ? { _tag: "NoProgram" } : { _tag: "Allowed", key }),
    );
  };

  const server = createServer((request, response) => {
    void answer(request, response);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Not a port");
  }
  return {
    ...{ key, renewal: () => renewal, token: () => token },
    renewals: () => renewals,
    site: `http://127.0.0.1:${address.port}`,
    takeBack: () => {
      renewal = random();
    },
    stop: async () => {
      server.close();
      server.closeAllConnections();
      await once(server, "close");
    },
  };
}
