import type { ToolApp } from "../apps";
import { Buffer } from "node:buffer";
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { Schema } from "effect";
import { nameOf } from "../names";

/** An assistant app, for the browser tests: it starts the program and asks. */

const folder = fileURLToPath(new URL("../..", import.meta.url));

const Said = Schema.fromJsonString(
  Schema.Struct({
    id: Schema.optionalKey(Schema.Finite),
    result: Schema.optionalKey(Schema.Unknown),
  }),
);

const Result = Schema.Struct({
  isError: Schema.optionalKey(Schema.Boolean),
  content: Schema.Array(
    Schema.Struct({
      type: Schema.String,
      text: Schema.optionalKey(Schema.String),
      data: Schema.optionalKey(Schema.String),
      mimeType: Schema.optionalKey(Schema.String),
    }),
  ),
  /** What a test reads of an answer is for the test to say. */
  structuredContent: Schema.optionalKey(Schema.Unknown),
});

const Tools = Schema.Struct({
  tools: Schema.Array(Schema.Struct({ name: Schema.String })),
});

export interface Assistant {
  /** Asks for a tool of the app, by the short name that the app has for it. */
  readonly call: (tool: string, input?: object) => Promise<typeof Result.Type>;
  /** The names of all tools that the assistant has now. */
  readonly offered: () => Promise<readonly string[]>;
  readonly stop: () => void;
}

/** Starts the program, with the development servers for its apps. */
function startProgram() {
  execFileSync("pnpm", ["run", "build"], { cwd: folder });
  return spawn(process.execPath, [join(folder, "dist/studio-mcp.js")], {
    stdio: ["pipe", "pipe", "inherit"],
    env: {
      ...process.env,
      STUDIO_DEVELOPMENT: "true",
      XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), "studio-mcp-")),
    },
  });
}

/** Talks with the program a line at a time, each question by its number. */
function talkWith({ stdin, stdout }: ReturnType<typeof startProgram>) {
  const waiting = new Map<number, (result: unknown) => void>();
  createInterface({ input: stdout }).on("line", (line) => {
    const { id, result } = Schema.decodeUnknownSync(Said)(line);
    if (id !== undefined) waiting.get(id)?.(result);
  });
  let last = 0;
  const say = (message: object) => {
    const text = `${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`;
    stdin.write(Buffer.from(text));
  };
  const request = (method: string, params: object) =>
    new Promise((resolve) => {
      const id = ++last;
      waiting.set(id, resolve);
      say({ id, method, params });
    });
  return { say, request };
}

/** An assistant that has the program, and may ask for the tools of an app. */
export async function startAssistant(app: ToolApp): Promise<Assistant> {
  const program = startProgram();
  const { say, request } = talkWith(program);
  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "claude", title: "Claude", version: "1" },
  });
  say({ method: "notifications/initialized" });

  return {
    call: async (tool, input = {}) =>
      Schema.decodeUnknownSync(Result)(
        await request("tools/call", {
          name: nameOf(app, tool),
          arguments: input,
        }),
      ),
    offered: async () => {
      const { tools } = Schema.decodeUnknownSync(Tools)(
        await request("tools/list", {}),
      );
      return tools.map(({ name }) => name);
    },
    stop: () => {
      program.kill();
    },
  };
}

const Code = /(?:[0-9A-Z]{4}-){3}[0-9A-Z]{4}/;

/** The code in what a tool says when its app is not connected. */
export const codeIn = ({ content }: typeof Result.Type): string => {
  const code = Code.exec(content[0]?.text ?? "");
  if (!code) throw new Error("The program showed no code.");
  return code[0];
};
