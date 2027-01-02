import type { ToldTool } from "@shikanime-studio/mcp";
import type { Answered, CannotDo } from "@shikanime-studio/mcp/answers";
import type { OpenList } from "@shikanime-studio/plugins";
import type { Effect as Effectful } from "effect/Effect";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { MessageKey } from "../../i18n/messages";
import type { EditsStore } from "../edits/edits-store";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";

/** Something that an assistant can ask of Fade. */
export interface Ability {
  /** What the assistant calls it. */
  readonly id: string;
  /** Whether it changes something, and is only for who may edit. */
  readonly edits: boolean;
  /**
   * What the assistant is told of it. Those that Fade comes with go without,
   * since `packages/mcp` describes them.
   */
  readonly told?: Omit<ToldTool, "name" | "edits">;
  /**
   * For one of a module that is added. It works on the photo on screen, and
   * says nothing of that in what it is asked.
   */
  readonly ofModule?: {
    /** Whether what it says may tell of the photo. */
    readonly looks: boolean;
  };
  /** Reads the input itself, since it comes from another program. */
  readonly answer: (
    input: unknown,
    registry: AtomRegistry,
    by: string,
  ) => Effectful<Answered, CannotDo, EditsStore>;
}

/** One that a plugin adds, with a switch of its own. */
export interface AssistantTool extends Ability {
  /** What the user calls it. */
  readonly label: MessageKey;
  readonly order: number;
  /** Whether the others are no use without it. */
  readonly isAlwaysOn: boolean;
}

/** What plugins add tools for assistants to. */
export class AssistantToolList extends Context.Service<
  AssistantToolList,
  OpenList.OpenList<AssistantTool>
>()("fade/AssistantToolList") {}

export const assistantToolPlugin = (tool: AssistantTool): Plugin.Plugin =>
  Plugin.make({
    id: `fade.assistant.${tool.id}`,
    needs: [AssistantToolList],
    start: Effect.gen(function* () {
      const list = yield* AssistantToolList;
      yield* list.add(tool);
    }),
  });

export const compareAssistantTools = (
  a: AssistantTool,
  b: AssistantTool,
): number => a.order - b.order;

/** What the settings call it, next to the rendering modules. */
export const assistantSwitch = ({ id }: AssistantTool): string =>
  `assistant.${id}`;

/** Those that Fade comes with, put here by what connects assistants. */
export const ownAssistantToolsAtom = keepAlive(
  make<readonly AssistantTool[]>([]),
);
