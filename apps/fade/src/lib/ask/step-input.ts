import { Option, Predicate, Record, Schema } from "effect";
import { OnScreen } from "./ask-work";

/** What a tool was given, as far as the chat tells of it. */
export interface StepInput {
  /** Undefined for the photo that the ask was about. */
  readonly photo: string | undefined;
  /** What the model calls it. */
  readonly label: string | undefined;
  /** What it noted for later. */
  readonly note: string | undefined;
  /** The name of the skill that it read. */
  readonly skill: string | undefined;
  readonly sliders: Readonly<Record<string, number>>;
}

const read = Schema.decodeUnknownOption(
  Schema.Record(Schema.String, Schema.Unknown),
);

const wordsIn = (value: unknown) =>
  typeof value === "string" && value.trim() !== "" ? value : undefined;

/** The model wrote it, so anything can be in there. */
export function inputOf(given: unknown): StepInput {
  const input = Option.getOrElse(read(given), () => ({}));
  const {
    photo,
    label,
    text,
    name,
  }: { photo?: unknown; label?: unknown; text?: unknown; name?: unknown } =
    input;
  return {
    photo: photo === OnScreen ? undefined : wordsIn(photo),
    label: wordsIn(label),
    note: wordsIn(text),
    skill: wordsIn(name),
    sliders: Record.filter(input, Predicate.isNumber),
  };
}
