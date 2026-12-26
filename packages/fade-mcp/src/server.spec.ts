import type { Request } from "./page";
import type { ToolName } from "./tools";
import { Effect, Layer } from "effect";
import { McpTest } from "effect/ai";
import { describe, expect, it } from "vitest";
import { Bridge, PageAway, PageFailed } from "./bridge";
import { protocols, registrations } from "./server";
import { tools as definitions, toolNames } from "./tools";

const code = "0123456789ABCDEF";

const connect = (ask: Bridge["Service"]["ask"]) =>
  McpTest.makeClient(
    registrations(code).pipe(
      Layer.provide(Layer.succeed(Bridge, { ask, attach: () => Effect.void })),
    ),
    { protocols, clientInfo: { name: "test", title: "Tester", version: "1" } },
  );

const callWith = (
  ask: Bridge["Service"]["ask"],
  name: string,
  args: Record<string, unknown>,
) =>
  connect(ask).pipe(
    Effect.flatMap((client) => client.callTool({ name, arguments: args })),
    Effect.scoped,
    Effect.runPromise,
  );

describe("the MCP server", () => {
  it("offers every tool, and says which of them edit", async () => {
    const { tools } = await connect(() => Effect.fail(new PageAway())).pipe(
      Effect.flatMap((client) => client.listTools()),
      Effect.scoped,
      Effect.runPromise,
    );
    expect(tools.map(({ name }) => name)).toEqual(toolNames);
    for (const { name, annotations, inputSchema } of tools) {
      const { edits } = definitions[name as ToolName];
      expect(annotations).toMatchObject({
        readOnlyHint: !edits,
        destructiveHint: false,
      });
      expect(inputSchema).toMatchObject({ type: "object" });
    }
  });

  it("tells an assistant what an edit command looks like", async () => {
    const { tools } = await connect(() => Effect.fail(new PageAway())).pipe(
      Effect.flatMap((client) => client.listTools()),
      Effect.scoped,
      Effect.runPromise,
    );
    const edit = tools.find(({ name }) => name === "edit_photo");
    expect(JSON.stringify(edit?.inputSchema)).toContain('"adjust"');
  });

  it("asks Fade in the name of the assistant, and answers with the picture first", async () => {
    const asked: Request[] = [];
    const result = await callWith(
      (request) => {
        asked.push(request);
        return Effect.succeed({
          _tag: "answer",
          id: 1,
          value: { photo: "a.jpg" },
          image: { data: "AAEC", mimeType: "image/jpeg" },
        });
      },
      "view_photo",
      { photo: "a.jpg" },
    );
    expect(asked).toEqual([
      { tool: "view_photo", input: { photo: "a.jpg" }, by: "Tester" },
    ]);
    expect(result.isError).toBe(false);
    expect(result.content).toMatchObject([
      {
        type: "image",
        mimeType: "image/jpeg",
        data: new Uint8Array([0, 1, 2]),
      },
      { type: "text", text: '{"photo":"a.jpg"}' },
    ]);
  });

  it("says how to connect, what went wrong, and what it did not expect", async () => {
    const away = () => Effect.fail(new PageAway());
    const lost = await callWith(away, "list_modules", {});
    expect(lost.isError).toBe(true);
    expect(JSON.stringify(lost.content)).toContain("0123-4567-89AB-CDEF");

    const failing = () =>
      Effect.fail(new PageFailed({ message: "No folder." }));
    const failed = await callWith(failing, "list_photos", {});
    expect(JSON.stringify(failed.content)).toContain("No folder.");

    const wrong = await callWith(away, "view_photo", {
      photo: "a.jpg",
      longEdge: 9000,
    });
    expect(wrong.isError).toBe(true);
    expect(JSON.stringify(wrong.content)).toContain("longEdge");
  });
});
