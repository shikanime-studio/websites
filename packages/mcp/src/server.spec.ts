import type { ToolApp } from "./apps";
import type { AskApp } from "./asking";
import type { ToldTool } from "./messages";
import type { Request } from "./page";
import { Effect } from "effect";
import { McpTest } from "effect/ai";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { appNames, apps } from "./apps";
import { PageAway, PageFailed } from "./asking";
import { nameOf } from "./names";
import { protocols, registrationsOf } from "./server";
import { toldTools } from "./testings/told-tools";

const away: AskApp = () => Effect.fail(new PageAway());

/** `told` is what the tab adds. */
const connect = (app: ToolApp, ask = away, told: readonly ToldTool[] = []) =>
  McpTest.makeClient(
    registrationsOf(
      { app, ask, whenAway: Effect.succeed(`Open ${app}.`) },
      told,
    ),
    { protocols, clientInfo: { name: "test", title: "Tester", version: "1" } },
  );

const toolsOf = (app: ToolApp, told?: readonly ToldTool[]) =>
  connect(app, away, told).pipe(
    Effect.flatMap((client) => client.listTools()),
    Effect.map(({ tools }) => tools),
    Effect.scoped,
    Effect.runPromise,
  );

const callWith = (
  ask: AskApp,
  app: ToolApp,
  tool: string,
  args: Record<string, unknown>,
) =>
  connect(app, ask).pipe(
    Effect.flatMap((client) =>
      client.callTool({ name: nameOf(app, tool), arguments: args }),
    ),
    Effect.scoped,
    Effect.runPromise,
  );

describe("the MCP server of an app", () => {
  it("offers every tool, and says which of them edit", async () => {
    for (const app of appNames) {
      const tools = await toolsOf(app);
      const known = Object.entries(apps[app].tools);
      expect(tools.map(({ name }) => name)).toEqual(
        known.map(([name]) => nameOf(app, name)),
      );
      for (const [index, [, { edits }]] of known.entries()) {
        expect(tools[index]).toMatchObject({
          annotations: { readOnlyHint: !edits, destructiveHint: false },
          inputSchema: { type: "object" },
        });
      }
    }
  });

  it("tells an assistant what an edit command looks like", async () => {
    const tools = await toolsOf("fade");
    const edit = tools.find(({ name }) => name === "fade_edit_photo");
    expect(JSON.stringify(edit?.inputSchema)).toContain('"adjust"');
  });

  it("offers what the tab adds, and nothing in the place of its own", async () => {
    await fc.assert(
      fc.asyncProperty(toldTools, async (told) => {
        const taken = told.slice(0, 1).map((tool) => ({
          ...{ ...tool, name: "edit_photo", title: "Mine" },
        }));
        const tools = await toolsOf("fade", [...told, ...taken]);
        expect(tools.length).toBe(
          Object.keys(apps.fade.tools).length + told.length,
        );
        const edit = tools.find(({ name }) => name === "fade_edit_photo");
        expect(edit?.title).toBe(apps.fade.tools.edit_photo?.title);
        for (const { name, inputSchema, edits } of told) {
          const tool = tools.find((one) => one.name === nameOf("fade", name));
          expect(tool?.inputSchema).toMatchObject(inputSchema);
          expect(tool?.annotations?.readOnlyHint).toBe(!edits);
        }
      }),
      { numRuns: 25 },
    );
  });

  it("asks the app in the name of the assistant, and answers with the picture first", async () => {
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
      "fade",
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
    for (const app of appNames) {
      for (const [tool, { input }] of Object.entries(apps[app].tools)) {
        const lost = await callWith(away, app, tool, {});
        expect(lost.isError).toBe(true);
        // Unless the input was wrong already.
        if (Object.keys(input.fields).length > 0) continue;
        expect(JSON.stringify(lost.content)).toContain(`Open ${app}.`);
      }
    }

    const failing = () =>
      Effect.fail(new PageFailed({ message: "No folder." }));
    const failed = await callWith(failing, "fade", "list_photos", {});
    expect(JSON.stringify(failed.content)).toContain("No folder.");

    const wrong = await callWith(away, "fade", "view_photo", {
      photo: "a.jpg",
      longEdge: 9000,
    });
    expect(wrong.isError).toBe(true);
    expect(JSON.stringify(wrong.content)).toContain("longEdge");
  });
});
