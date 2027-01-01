import type { Tool as Tools } from "@shikanime-studio/modules";
import type { Cause } from "effect";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Ability } from "../assistant/assistant-tools";
import type { LiveModule } from "./live-modules";
import { cannot } from "@shikanime-studio/mcp/answers";
import { Running, Tool } from "@shikanime-studio/modules";
import { Effect, Exit, Schema, Semaphore } from "effect";
import { family, make, withEquality } from "effect/reactivity/Atom";
import { getResult } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { sameItems } from "../same-items";
import { idOf, liveOnAtom } from "./live-modules";
import { liveRunAtom } from "./live-run";
import { callerAtom, liveShownAtom } from "./live-shown";

/** What modules that people added can do for an assistant. */

const Prefix = "module_";

const toolId = (module: string, tool: string) => `${Prefix}${module}_${tool}`;

/** The module that has this tool, if one does. */
export const liveOfTool = (
  all: ReadonlyArray<LiveModule>,
  tool: string,
): LiveModule | undefined =>
  tool.startsWith(Prefix)
    ? all.find((live) =>
        live.declaration.tools?.some(
          ({ name }) => toolId(idOf(live), name) === tool,
        ),
      )
    : undefined;

/** Starts it, also when it stopped by itself before. */
const runningIn = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  id: string,
) {
  const run = liveRunAtom(id);
  if (registry.get(liveShownAtom(id)).state._tag === "Stopped") {
    registry.set(run, undefined);
  }
  const running = yield* getResult(registry, run, { suspendOnWaiting: true });
  return running ?? (yield* cannot("The user switched this module off."));
});

const isOpenEnd = (reason: Cause.Reason<{ readonly _tag: string }>) =>
  reason._tag === "Interrupt" ||
  (reason._tag === "Fail" &&
    Schema.is(Running.NotAnswered)(reason.error) &&
    reason.error.reason === "late");

/** Its code may go on after nobody waits for it, and could still edit. */
const isLeftBehind = (
  exit: Exit.Exit<unknown, { readonly _tag: string }>,
): boolean => Exit.isFailure(exit) && exit.cause.reasons.some(isOpenEnd);

/** One after the other, so that it is known who has it edit. */
const turnOf = family((_id: string) => Semaphore.makeUnsafe(1));

const callOf = (
  registry: AtomRegistry,
  {
    id,
    tool,
    input,
    by,
  }: Readonly<Record<"id" | "tool" | "by", string>> & {
    readonly input: unknown;
  },
) =>
  Effect.acquireUseRelease(
    Effect.sync(() => registry.set(callerAtom(id), { by })),
    () =>
      Effect.flatMap(runningIn(registry, id), (running) =>
        running.call(tool, input),
      ),
    (_, exit) =>
      Effect.sync(() => {
        registry.set(callerAtom(id), null);
        if (isLeftBehind(exit)) registry.set(liveRunAtom(id), undefined);
      }),
  ).pipe(turnOf(id).withPermits(1));

const { longestAnswer } = PAGE_POLICY.live;

/** What an assistant can ask of one tool of a module. */
const abilityOf = (live: LiveModule, tool: Tools.Tool): Ability => {
  const { label, needs } = live.declaration;
  const id = idOf(live);
  const has = (...tags: ReadonlyArray<string>) =>
    needs.some(({ _tag }) => tags.includes(_tag));
  return {
    ...{ id: toolId(id, tool.name), edits: has("edit") },
    ofModule: { looks: has("look", "know") },
    told: {
      title: label,
      description: `From "${label}", a module that the user added, for the photo on screen: ${tool.hint}`,
      inputSchema: Schema.toJsonSchemaDocument(Tool.inputOf(tool)).schema,
    },
    answer: (input, registry, by) =>
      callOf(registry, { ...{ id, tool: tool.name }, input, by }).pipe(
        Effect.mapError(({ message }) => cannot(message)),
        Effect.filterOrFail(
          (said) => JSON.stringify(said).length <= longestAnswer,
          () => cannot("It said more than an assistant can be told"),
        ),
        // It is what code of someone else says, and not Fade.
        Effect.map((said) => ({ value: { module: label, said } })),
      ),
  };
};

const abilities = new WeakMap<LiveModule, readonly Ability[]>();

/** The same ones every time: others would begin a new chat. */
const abilitiesOf = (live: LiveModule): readonly Ability[] => {
  const known = abilities.get(live);
  if (known) return known;
  const { tools = [] } = live.declaration;
  const made = tools.map((tool) => abilityOf(live, tool));
  abilities.set(live, made);
  return made;
};

/** The tools of all modules that are on. */
export const liveToolsAtom = make((get) =>
  get(liveOnAtom).flatMap(abilitiesOf),
).pipe(withEquality(sameItems));
