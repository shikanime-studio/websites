import type { Server } from "node:http";
import { createServer } from "node:http";

/** Where `standIn` answers for Google Drive, in the browser tests. */
export const googleHere = "http://localhost:3118";

/**
 * Answers at `here` for a site that no test can sign in to, with what `fetch`
 * says that `site` would.
 */
export async function standIn({
  site,
  here,
  fetch,
}: {
  readonly site: string;
  readonly here: string;
  readonly fetch: typeof globalThis.fetch;
}) {
  const server: Server = createServer((request, response) => {
    const answer = async () => {
      const chunks: Uint8Array[] = [];
      for await (const chunk of request) {
        if (chunk instanceof Uint8Array) chunks.push(chunk);
      }
      const { method = "GET", url = "/" } = request;
      const headers = new Headers();
      for (const [name, value] of Object.entries(request.headers)) {
        if (typeof value === "string") headers.set(name, value);
      }
      const hasBody = method !== "GET" && chunks.length > 0;
      const found = await fetch(`${site}${url}`, {
        method,
        headers,
        ...(hasBody && { body: new Blob(chunks.map((one) => one.slice())) }),
      });
      // It may say where to go on, which is here too.
      const location = found.headers.get("location");
      if (location) found.headers.set("location", location.replace(site, here));
      found.headers.forEach((value, name) => response.setHeader(name, value));
      response.writeHead(found.status);
      response.end(await found.bytes());
    };
    void answer();
  });
  await new Promise<void>((resolve) => {
    server.listen(Number(new URL(here).port), resolve);
  });
  return () => server.close();
}
