import { Option, Predicate, Record, Schema } from "effect";
import { OnScreen } from "./ask-work";

/** What a tool was given, as far as the chat tells of it. */
export interface StepInput {
  /** Undefined for the photo that the ask was about. */
  readonly photo: string | undefined;
  /** What the model calls it. */
  readonly label: string | undefined;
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
  const { photo, label }: { photo?: unknown; label?: unknown } = input;
  return {
    photo: photo === OnScreen ? undefined : wordsIn(photo),
    label: wordsIn(label),
    sliders: Record.filter(input, Predicate.isNumber),
  };
}
