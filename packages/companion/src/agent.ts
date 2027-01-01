import type { Talk } from "@shikanime-studio/mcp";
import type { Assistant } from "./assistants";
import type { Passed } from "./gate";
import type { CompanionPolicy } from "./lib/policy";
import type { AssistantId, ToCompanion, ToPage } from "./messages";
import { homedir, platform } from "node:os";
import {
  Config,
  Effect,
  FileSystem,
  Option,
  Path,
  Queue,
  Schema,
  Stream,
} from "effect";
import { ChildProcess } from "effect/process";
import { assistants } from "./assistants";
import { makeGate } from "./gate";
import { AcpMessage } from "./messages";
import { findProgram, searched } from "./programs";

/** One assistant, which runs for as long as a conversation in the page. */

const AcpLine = Schema.fromJsonString(AcpMessage);
const readLine = Schema.decodeUnknownOption(AcpLine);
const writeLine = Schema.encodeSync(AcpLine);

/** Where an assistant keeps its own sign-in, away from what is for code. */
const homeOf = Effect.fnUntraced(function* (id: AssistantId) {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const base = yield* Config.String("XDG_CONFIG_HOME").pipe(
    Config.orElse(() => Config.String("APPDATA")),
    Config.withDefault(join(homedir(), ".config")),
  );
  const home = join(base, "studio-companion", id);
  yield* files.makeDirectory(home, { recursive: true, mode: 0o700 });
  return home;
});

interface Place {
  /** What speaks ACP for it, as npm names it. */
  readonly adapter: string;
  readonly program: string;
  readonly home: string;
  /** An empty one, to stand in. */
  readonly folder: string;
  readonly searched: string;
}

/** How its adapter is started. Nothing in this comes from the page. */
const commandOf = (assistant: Assistant, place: Place) => {
  const { program, home, folder } = place;
  const options = {
    cwd: folder,
    extendEnv: true,
    stderr: "inherit" as const,
    env: {
      ...assistant.environment(home),
      [assistant.programVariable]: program,
      PATH: place.searched,
      // The program is here already, so its copy need not be fetched.
      npm_config_omit: "optional",
    },
  };
  const words = ["-y", place.adapter, ...assistant.flags];
  // Windows starts npx only by way of its shell.
  return platform() === "win32"
    ? ChildProcess.make(["npx", ...words].join(" "), {
        ...options,
        shell: true,
      })
    : ChildProcess.make("npx", words, options);
};

/** Carries messages both ways, past the gate, until either side ends. */
export const runAgent = Effect.fnUntraced(function* (
  id: AssistantId,
  { receive, send }: Talk<ToCompanion, ToPage>,
  { adapters }: Pick<CompanionPolicy, "adapters">,
) {
  const assistant = assistants[id];
  const program = yield* findProgram(assistant.program);
  if (program === null) return;
  const files = yield* FileSystem.FileSystem;
  const folder = yield* files.makeTempDirectoryScoped();
  const home = yield* homeOf(id);
  const child = yield* commandOf(assistant, {
    ...{ program, home, folder, adapter: adapters[id] },
    searched: yield* searched,
  });
  const gate = makeGate({ assistant, folder });
  const toAgent = yield* Queue.unbounded<AcpMessage>();

  const pass = (passed: Passed) =>
    Effect.andThen(
      Queue.offerAll(toAgent, passed.toAgent),
      Effect.forEach(passed.toPage, (message) =>
        send({ _tag: "acp", message }),
      ),
    );
  const telling = Stream.fromQueue(toAgent).pipe(
    Stream.map((message) => `${writeLine(message)}\n`),
    Stream.encodeText,
    Stream.run(child.stdin),
  );
  const hearing = child.stdout.pipe(
    Stream.decodeText(),
    Stream.splitLines,
    Stream.runForEach((line) =>
      Option.match(readLine(line), {
        onNone: () => Effect.void,
        onSome: (message) => pass(gate.fromAgent(message)),
      }),
    ),
  );
  const listening = Effect.forever(
    Effect.flatMap(receive, (said) =>
      said._tag === "acp" ? pass(gate.fromPage(said.message)) : Effect.void,
    ),
  );
  yield* Effect.raceAllFirst([telling, hearing, listening]);
}, Effect.scoped);
