// @vitest-environment node
import type { HostState } from "./room-host";
import { ToBridgeSchema, ToPageSchema } from "@shikanime-studio/mcp/messages";
import { toldTools } from "@shikanime-studio/mcp/testings/told-tools";
import { Layer, Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hostRoom } from "./room-host";

const site = "https://fade.test";
const read = Schema.decodeSync(Schema.fromJsonString(ToPageSchema));
const write = Schema.encodeSync(Schema.fromJsonString(ToBridgeSchema));

/** A socket of the platform, and what the tab at its other end heard. */
class Socket {
  readyState = 1;
  readonly heard: string[] = [];
  send(text: string) {
    this.heard.push(text);
  }
  close() {
    this.readyState = 3;
  }
}

beforeAll(() => {
  vi.stubGlobal(
    "WebSocketPair",
    class {
      0 = new Socket();
      1 = new Socket();
    },
  );
  vi.stubGlobal("WebSocketRequestResponsePair", class {});
  // Node has no answer that opens a socket.
  vi.stubGlobal(
    "Response",
    class extends Response {
      constructor(body?: BodyInit | null, init?: ResponseInit) {
        super(body, init?.status === 101 ? { status: 200 } : init);
      }
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

/** What the platform holds for a room while the room itself sleeps. */
function platform() {
  const sockets: Parameters<HostState["acceptWebSocket"]>[0][] = [];
  const kept = new Map<string, unknown>();
  const state: HostState = {
    acceptWebSocket: (socket) => void sockets.push(socket),
    getWebSockets: () => sockets,
    setWebSocketAutoResponse: () => undefined,
    storage: {
      get: (key) => Promise.resolve(kept.get(key)),
      put: (key, value) => {
        kept.set(key, structuredClone(value));
        return Promise.resolve();
      },
    },
  };
  /** The room, as it is after it woke up. */
  const wake = () =>
    hostRoom(state, {
      ...{ app: "fade", site, telemetry: Layer.empty },
      patience: "1 second",
    });
  return { sockets, wake };
}

const ask = (method: string, params: object) =>
  new Request(`${site}/mcp`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });

const join = new Request(`${site}/api/assistant`, {
  headers: { upgrade: "websocket" },
});

describe("the room that Cloudflare holds", () => {
  it("knows the tools of a tab after it slept, and reaches the tab", async () => {
    await fc.assert(
      fc.asyncProperty(toldTools, async (tools) => {
        const { sockets, wake } = platform();
        await wake().fetch(join);
        const [socket] = sockets;
        if (!(socket instanceof Socket)) throw new Error("No tab is there.");
        await wake().hear(socket, write({ _tag: "tools", tools }));

        const list = await (await wake().fetch(ask("tools/list", {}))).text();
        for (const { name } of tools) expect(list).toContain(`fade_${name}`);

        const room = wake();
        const answer = room.fetch(
          ask("tools/call", { name: "fade_list_modules", arguments: {} }),
        );
        await vi.waitFor(() => expect(socket.heard).not.toHaveLength(0));
        for (const message of socket.heard.map((text) => read(text))) {
          if (message._tag !== "call") continue;
          const { id } = message;
          await room.hear(
            socket,
            write({ _tag: "answer", id, value: ["moon"] }),
          );
        }
        expect(await (await answer).text()).toContain("moon");
      }),
      { numRuns: 10 },
    );
  });

  it("says that the app is not open when no tab is there", async () => {
    const { wake } = platform();
    const answer = await wake().fetch(
      ask("tools/call", { name: "fade_list_modules", arguments: {} }),
    );
    expect(await answer.text()).toContain(site);
  });
});
