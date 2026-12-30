import type { ToolDefinition } from "./apps/inputs";
import type { Answer } from "./messages";
import type { Reply, Request } from "./page";
import { Effect, Schema } from "effect";

/** How a page answers what an assistant asks, whichever app it is. */

/** Why an app cannot do what was asked, said so that an assistant can go on. */
export class CannotDo extends Schema.TaggedError<CannotDo>()("CannotDo", {
  message: Schema.String,
}) {}

export const cannot = (message: string) => new CannotDo({ message });

export type Answered = Omit<Extract<Answer, { _tag: "answer" }>, "_tag" | "id">;

/** An answer for each tool, which gets the input that the tool describes. */
export type AnswersOf<
  Tools extends Readonly<Record<string, ToolDefinition>>,
  R = never,
> = {
  readonly [Name in keyof Tools]: (
    input: Tools[Name]["input"]["Type"],
  ) => Effect.Effect<Answered, CannotDo, R>;
};

/** Whatever goes wrong is an answer too. */
export const replyOf = <R>(
  title: string,
  answered: Effect.Effect<Answered, CannotDo, R>,
): Effect.Effect<Reply, never, R> =>
  answered.pipe(
    Effect.map((answer): Reply => ({ _tag: "answer", ...answer })),
    Effect.catch(({ message }) =>
      Effect.succeed<Reply>({ _tag: "failure", message }),
    ),
    Effect.catchDefect((defect) =>
      Effect.as(Effect.logError("Could not answer the assistant:", defect), {
        _tag: "failure" as const,
        message: `Something went wrong in ${title}.`,
      }),
    ),
  );

/** Said when a tool edits, and the user has not allowed that. */
export const mayOnlyLook = (title: string) =>
  cannot(
    `The user lets you look only. Ask them to choose Look and edit in ${title}, in Settings under Assistant.`,
  );

/**
 * Answers for the tools of an app. The program checks what comes in as well,
 * but may be another version of itself, so it is read again here.
 */
export const answering =
  <Tools extends Readonly<Record<string, ToolDefinition>>, R = never>(
    title: string,
    tools: Tools,
    answers: AnswersOf<Tools, R>,
  ) =>
  ({ tool: name, input }: Request, canEdit: boolean) =>
    replyOf(
      title,
      Effect.gen(function* () {
        const tool = Object.hasOwn(tools, name) ? tools[name] : undefined;
        const answer = answers[name];
        if (!tool || !answer) {
          return yield* cannot(
            `${title} has no tool named ${name}. Ask the user to reload it.`,
          );
        }
        if (tool.edits && !canEdit) return yield* mayOnlyLook(title);
        const read = yield* Schema.decodeUnknownEffect(tool.input)(input, {
          onExcessProperty: "error",
        }).pipe(Effect.mapError(({ message }) => cannot(message)));
        return yield* answer(read);
      }),
    );
