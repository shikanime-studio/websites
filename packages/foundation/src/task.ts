import type { ActionState } from "@shikanime-studio/design";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import { Cause, Data, Option } from "effect";
import { match } from "effect/reactivity/AsyncResult";

/** Something that someone asked for, and how far it is. */
export type Task = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Idle: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Running: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Done: {};
  /** With what to tell them: what went wrong, and what helps. */
  Failed: { readonly why: string };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Task = Data.taggedEnum<Task>();

/** Without words it was stopped, and there is nothing to tell. */
const taskFailed = (cause: Cause.Cause<string>): Task =>
  Option.match(Cause.findErrorOption(cause), {
    onNone: () => Task.Idle(),
    onSome: (why) => Task.Failed({ why }),
  });

/** What a page shows of an answer: once it is asked again, the wait only. */
export const taskOf = (result: AsyncResult<unknown, string>): Task =>
  result.waiting
    ? Task.Running()
    : match(result, {
        onInitial: () => Task.Idle(),
        onSuccess: () => Task.Done(),
        onFailure: ({ cause }) => taskFailed(cause),
      });

const actions = {
  Idle: "rest",
  Running: "doing",
  Done: "done",
  Failed: "failed",
} as const satisfies Record<Task["_tag"], ActionState>;

/** What the button of a task shows. */
export const actionOf = ({ _tag }: Task): ActionState => actions[_tag];

/** The same of an answer, for a button whose errors are told elsewhere. */
export const actionOfResult = (
  result: AsyncResult<unknown, unknown>,
): ActionState =>
  result.waiting
    ? "doing"
    : match(result, {
        onInitial: () => "rest",
        onSuccess: () => "done",
        // It was stopped, and there is nothing to tell.
        onFailure: ({ cause }) =>
          Cause.hasInterruptsOnly(cause) ? "rest" : "failed",
      });
