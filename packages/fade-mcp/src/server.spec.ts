import type { ToldTool } from "./messages";
import type { Request } from "./page";
import type { ToolName } from "./tools";
import { Effect, Layer, SubscriptionRef } from "effect";
import { McpTest } from "effect/ai";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Bridge, PageAway, PageFailed } from "./bridge";
import { protocols, registrations } from "./server";
import { toldTools } from "./told-fixture";
import { tools as definitions, toolNames } from "./tools";

const code = "0123456789ABCDEF";

const connect = (
  ask: Bridge["Service"]["ask"],
  told = Effect.runSync(SubscriptionRef.make<readonly ToldTool[]>([])),
) =>
  McpTest.makeClient(
    registrations(code).pipe(
      Layer.provide(
        Layer.succeed(Bridge, { ask, told, attach: () => Effect.void }),
      ),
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

  it("offers what the tab adds, and only that, after each change", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(toldTools, { minLength: 1, maxLength: 3 }),
        (lists) =>
          Effect.gen(function* () {
            const told = yield* SubscriptionRef.make<readonly ToldTool[]>([]);
            const asked: string[] = [];
            const client = yield* connect(({ tool }) => {
              asked.push(tool);
              return Effect.succeed({ _tag: "answer", id: 1, value: {} });
            }, told);
            for (const list of lists) {
              // One that takes the name of a tool of the program is left out.
              const taken = { ...list[0], name: "edit_photo", title: "Mine" };
              yield* SubscriptionRef.set(told, [
                ...list,
                ...(list[0] ? [{ ...list[0], ...taken }] : []),
              ]);
              yield* Effect.sleep("5 millis");
              const { tools } = yield* client.listTools();
              const names = [...toolNames, ...list.map(({ name }) => name)];
              expect(tools.map(({ name }) => name).sort()).toEqual(
                names.sort(),
              );
              const edit = tools.find(({ name }) => name === "edit_photo");
              expect(edit?.title).toBe(definitions.edit_photo.title);
              for (const { name, inputSchema, edits } of list) {
                const tool = tools.find((one) => one.name === name);
                expect(tool?.inputSchema).toMatchObject(inputSchema);
                expect(tool?.annotations?.readOnlyHint).toBe(!edits);
                yield* client.callTool({ name, arguments: {} });
              }
              expect(asked.splice(0)).toEqual(list.map(({ name }) => name));
            }
          }).pipe(Effect.scoped, Effect.runPromise),
      ),
      { numRuns: 25 },
    );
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
