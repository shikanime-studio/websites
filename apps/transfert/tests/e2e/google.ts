import type { Server } from "node:http";
import { createServer } from "node:http";
import { makeGoogleServer } from "@shikanime-studio/vfs/google-fixture";

/** A stand-in for Google Drive, which no test can sign in to. */
export const googlePort = 3118;
export const GoogleToken = "token";

const Google = "https://www.googleapis.com";
const Here = `http://localhost:${String(googlePort)}`;

export async function startGoogle() {
  const google = makeGoogleServer({ token: GoogleToken });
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
      const found = await google.fetch(`${Google}${url}`, {
        method,
        headers,
        ...(hasBody && { body: new Blob(chunks.map((one) => one.slice())) }),
      });
      // An upload goes on at an address that Google gives.
      const location = found.headers.get("location");
      if (location) {
        found.headers.set("location", location.replace(Google, Here));
      }
      response.writeHead(found.status, Object.fromEntries(found.headers));
      response.end(await found.bytes());
    };
    void answer();
  });
  await new Promise<void>((resolve) => {
    server.listen(googlePort, resolve);
  });
  return { google, stop: () => server.close() };
}
