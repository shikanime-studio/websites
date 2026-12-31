import { Day } from "@shikanime-studio/std";
import { Schema } from "effect";

/** What this device remembers of the invitation, one for each app. */
export const MemorySchema = Schema.Union([
  /** They have not opened the app here before. */
  Schema.TaggedStruct("New", {}),
  /** The day that they first did. */
  Schema.TaggedStruct("Seen", { on: Day.Text }),
  /** They installed it or said no, and are not asked again. */
  Schema.TaggedStruct("Settled", {}),
]);
export type Memory = typeof MemorySchema.Type;

/** The first visit is kept. What was remembered already stays. */
export const visit = (memory: Memory, today: string): Memory =>
  memory._tag === "New" ? { _tag: "Seen", on: today } : memory;

/** Whether to invite someone: only who came back on a later day. */
export const isInvited = (memory: Memory, today: string): boolean =>
  memory._tag === "Seen" && memory.on < today;

const two = (value: number) => String(value).padStart(2, "0");

/** The day that it is where the person is. */
export const dayHere = (now: Date): string =>
  [
    String(now.getFullYear()).padStart(4, "0"),
    two(now.getMonth() + 1),
    two(now.getDate()),
  ].join("-");
