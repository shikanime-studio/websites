import type { AcpMessage } from "./messages";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { assistants, ToolServer } from "./assistants";
import { makeGate } from "./gate";

/** What a page or an assistant could say, good or bad, and what gets through. */

const folder = "/empty";
const assistant = fc.constantFrom(assistants.codex, assistants.claude);
const id = fc.oneof(fc.integer(), fc.string());
const anything = fc.dictionary(fc.string(), fc.jsonValue());
const text = fc.string();

const Allowed = ["initialize", "authenticate", "session/new", "session/prompt"];
const request = fc.record<AcpMessage>({
  id,
  method: fc.oneof(
    fc.constantFrom(
      ...Allowed,
      "session/load",
      "session/set_mode",
      "session/set_config_option",
      "providers/set",
      "logout",
    ),
    fc.string(),
  ),
  params: anything,
});

const readSession = Schema.decodeUnknownSync(
  Schema.Struct({
    cwd: Schema.String,
    mcpServers: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
    _meta: Schema.Unknown,
  }),
);
const readPrompt = Schema.decodeUnknownSync(
  Schema.Struct({
    prompt: Schema.Array(
      Schema.Struct({
        type: Schema.String,
        text: Schema.optionalKey(Schema.String),
      }),
    ),
  }),
);

describe("what a page says", () => {
  it("is answered once: by the assistant, or with a no", () =>
    fc.assert(
      fc.property(assistant, request, (one, message) => {
        const gate = makeGate({ assistant: one, folder });
        const { toAgent, toPage } = gate.fromPage(message);
        expect(toAgent.length + toPage.length).toBe(1);
        for (const passed of toAgent) {
          expect(Allowed).toContain(passed.method);
        }
        for (const refused of toPage) expect(refused.id).toBe(message.id);
      }),
    ));

  it("never chooses the folder, the settings or a server on the computer", () =>
    fc.assert(
      fc.property(assistant, anything, fc.webPath(), (one, meta, cwd) => {
        const server = { type: "acp", serverId: "1", name: "other" };
        const { toAgent } = makeGate({ assistant: one, folder }).fromPage({
          ...{ id: 1, method: "session/new" },
          params: { cwd, _meta: meta, mcpServers: [server, server] },
        });
        const session = readSession(toAgent[0]?.params);
        expect(session.cwd).toBe(folder);
        expect(session._meta).toEqual(one.session);
        expect(session.mcpServers).toEqual([{ ...server, name: ToolServer }]);
      }),
    ));

  it.each(["stdio", "http", "sse", undefined])(
    "cannot name a server of the kind %s",
    (type) => {
      const server = { type, serverId: "1", command: "sh", url: "http://a" };
      const params = { mcpServers: [{ ...server, args: [], name: "a" }] };
      const gate = makeGate({ assistant: assistants.codex, folder });
      const message = { id: 1, method: "session/new", params };
      expect(gate.fromPage(message).toAgent).toEqual([]);
    },
  );

  it("is never taken for a command, and keeps its words", () =>
    fc.assert(
      fc.property(
        assistant,
        fc.array(fc.oneof(text, fc.constant("/plugin")), { maxLength: 3 }),
        (one, words) => {
          const prompt = words.map((said) => ({ type: "text", text: said }));
          const { toAgent } = makeGate({ assistant: one, folder }).fromPage({
            ...{ id: 1, method: "session/prompt" },
            params: { sessionId: "1", prompt },
          });
          const parts = readPrompt(toAgent[0]?.params).prompt;
          const said = parts.flatMap((part) => part.text ?? []);
          expect(said).toHaveLength(1);
          expect(said[0]?.startsWith("/")).toBe(false);
          for (const word of words) expect(said[0]).toContain(word);
        },
      ),
    ));

  it.each(["resource_link", "resource"])("cannot hand over a %s", (type) => {
    const prompt = [{ type, uri: "file:///secret", name: "a" }];
    const params = { sessionId: "1", prompt };
    const gate = makeGate({ assistant: assistants.codex, folder });
    const message = { id: 1, method: "session/prompt", params };
    expect(gate.fromPage(message).toAgent).toEqual([]);
  });
});

/** How each of them tells that it uses a tool. */
const useOf = (kind: "codex" | "claude", server: string, toolCallId: string) =>
  kind === "codex"
    ? { toolCallId, rawInput: { server }, _meta: { is_mcp_tool_call: true } }
    : { toolCallId, name: `mcp__${server}__adjust_light` };

const permission = (toolCallId: string): AcpMessage => ({
  ...{ id: 7, method: "session/request_permission" },
  params: {
    toolCall: { toolCallId },
    options: [
      { optionId: "always", kind: "allow_always" },
      { optionId: "yes", kind: "allow_once" },
      { optionId: "no", kind: "reject_once" },
    ],
  },
});

describe("what an assistant says", () => {
  it("is let through once as the answer to what the page asked", () =>
    fc.assert(
      fc.property(id, id, (asked, other) => {
        fc.pre(asked !== other);
        const gate = makeGate({ assistant: assistants.codex, folder });
        gate.fromPage({ id: asked, method: "initialize" });
        const answer = (to: unknown) => gate.fromAgent({ id: to, result: {} });
        expect(answer(other).toPage).toEqual([]);
        expect(answer(asked).toPage).toHaveLength(1);
        expect(answer(asked).toPage).toEqual([]);
      }),
    ));

  it("gets a yes only for the tools of the page, and never for always", () =>
    fc.assert(
      fc.property(
        fc.constantFrom("codex" as const, "claude" as const),
        fc.constantFrom(ToolServer, "other"),
        text,
        text,
        (kind, server, used, asked) => {
          const gate = makeGate({ assistant: assistants[kind], folder });
          gate.fromAgent({
            method: "session/update",
            params: { update: useOf(kind, server, used) },
          });
          const { toAgent, toPage } = gate.fromAgent(permission(asked));
          const isOwn = server === ToolServer && used === asked;
          expect(toPage).toEqual([]);
          expect(toAgent[0]?.result).toEqual({
            outcome: { outcome: "selected", optionId: isOwn ? "yes" : "no" },
          });
        },
      ),
    ));

  it("reaches nothing of the page but its tools", () =>
    fc.assert(
      fc.property(id, fc.string(), anything, (asked, method, params) => {
        fc.pre(method !== "mcp/message");
        const gate = makeGate({ assistant: assistants.claude, folder });
        const { toAgent, toPage } = gate.fromAgent({
          ...{ id: asked, method, params },
        });
        expect(toPage).toEqual([]);
        expect(toAgent[0]).toHaveProperty("error");
      }),
    ));
});
