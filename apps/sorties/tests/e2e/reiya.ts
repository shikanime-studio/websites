import type { Server } from "node:http";
import type { ConventionType } from "../../src/lib/convention/convention";
import { Buffer } from "node:buffer";
import { createServer } from "node:http";

/** A stand-in for Reiya, which knows the conventions a test gives it. */
export const reiyaPort = 3109;

export function startReiya(
  known: ReadonlyMap<string, ConventionType>,
): Promise<Server> {
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const [asked] = [JSON.parse(Buffer.concat(chunks).toString())].flat();
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify([
          {
            _tag: "Exit",
            requestId: asked.id,
            exit: {
              _tag: "Success",
              value: known.get(asked.payload.slug) ?? null,
            },
          },
        ]),
      );
    });
  });
  return new Promise((resolve) => {
    server.listen(reiyaPort, () => {
      resolve(server);
    });
  });
}
