import type { Request as Asked } from "./page";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { appNames, apps } from "./apps";
import { PageAway } from "./asking";
import { nameOf } from "./names";
import { answerOnce } from "./once";
import { protocols } from "./server";
import { toldTools } from "./testings/told-tools";

const url = "https://fade.test/mcp";
const versions = protocols.map(({ protocolVersion }) => protocolVersion);
const older = versions.filter((version) => version < "2026");

const Answer = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      protocolVersion: Schema.optionalKey(Schema.String),
      tools: Schema.optionalKey(
        Schema.Array(Schema.Struct({ name: Schema.String })),
      ),
      isError: Schema.optionalKey(Schema.Boolean),
      content: Schema.optionalKey(Schema.Array(Schema.Unknown)),
    }),
  }),
);

/** The JSON of an answer, whether it came whole or as an event. */
const jsonIn = (text: string) =>
  text.startsWith("{") ? text : (/^data: (.*)$/m.exec(text)?.[1] ?? "");

const post = (
  message: object,
  options: Partial<Parameters<typeof answerOnce>[1]> = {},
  headers: Record<string, string> = {},
) =>
  Effect.runPromise(
    answerOnce(
      new Request(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          ...headers,
        },
        body: JSON.stringify({ jsonrpc: "2.0", ...message }),
      }),
      {
        app: "fade",
        ask: () => Effect.fail(new PageAway()),
        site: "https://fade.test",
        by: "Claude",
        told: [],
        ...options,
      },
    ),
  );

const resultOf = async (response: Response) =>
  Schema.decodeUnknownSync(Answer)(jsonIn(await response.text())).result;

/** What an assistant sends with each version of MCP. */
const sayingVersion = (version: string) =>
  version < "2026"
    ? { headers: { "mcp-protocol-version": version }, meta: {} }
    : {
        headers: { "mcp-protocol-version": version },
        meta: {
          _meta: {
            "io.modelcontextprotocol/protocolVersion": version,
            "io.modelcontextprotocol/clientInfo": { name: "x", version: "1" },
            "io.modelcontextprotocol/clientCapabilities": {},
          },
        },
      };

const ask = (
  version: string,
  method: string,
  params: object,
  options?: Parameters<typeof post>[1],
) => {
  const { headers, meta } = sayingVersion(version);
  return post({ id: 7, method, params: { ...params, ...meta } }, options, {
    ...headers,
    ...(version < "2026"
      ? {}
      : {
          "mcp-method": method,
          ...("name" in params ? { "mcp-name": String(params.name) } : {}),
        }),
  });
};

describe("the address for assistants", () => {
  it("greets with each version that has a greeting, and no session", async () => {
    for (const version of older) {
      const answer = await post({
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: version,
          capabilities: {},
          clientInfo: { name: "test", version: "1" },
        },
      });
      expect(answer.headers.has("mcp-session-id")).toBe(false);
      expect((await resultOf(answer)).protocolVersion).toBe(version);
    }
  });

  it("offers the tools of one app and its tab, in every version", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...versions),
        fc.constantFrom(...appNames),
        toldTools,
        async (version, app, told) => {
          const answer = await ask(version, "tools/list", {}, { app, told });
          const { tools = [] } = await resultOf(answer);
          expect(tools.map(({ name }) => name).sort()).toEqual(
            [...Object.keys(apps[app].tools), ...told.map(({ name }) => name)]
              .map((name) => nameOf(app, name))
              .sort(),
          );
        },
      ),
      { numRuns: 30 },
    );
  });

  it("asks the tab in the name that the assistant signed in with", async () => {
    for (const version of versions) {
      const asked: Asked[] = [];
      const answer = await ask(
        version,
        "tools/call",
        { name: "fade_view_photo", arguments: { photo: "a.jpg" } },
        {
          ask: (request) => {
            asked.push(request);
            return Effect.succeed({
              ...{ _tag: "answer", id: 1, value: { photo: "a.jpg" } },
              image: { data: "AAEC", mimeType: "image/jpeg" },
            });
          },
        },
      );
      expect((await resultOf(answer)).content).toMatchObject([
        { type: "image", data: "AAEC", mimeType: "image/jpeg" },
        { type: "text" },
      ]);
      expect(asked).toEqual([
        { tool: "view_photo", input: { photo: "a.jpg" }, by: "Claude" },
      ]);
    }
  });

  it("says how to open the app when no tab is there", async () => {
    for (const version of versions) {
      const answer = await ask(version, "tools/call", {
        name: "fade_list_photos",
        arguments: {},
      });
      const { isError, content } = await resultOf(answer);
      expect(isError).toBe(true);
      expect(JSON.stringify(content)).toContain("https://fade.test/settings");
    }
  });

  it("takes what needs no answer, and refuses the page of a site", async () => {
    const told = await post({ method: "notifications/initialized" });
    expect(told.status).toBe(202);
    const origin = { origin: "https://elsewhere.test" };
    const list = { id: 1, method: "tools/list", params: {} };
    expect((await post(list, {}, origin)).status).toBe(403);
  });
});
