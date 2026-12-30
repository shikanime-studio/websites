import { Schema } from "effect";

export { TooManyPixels } from "@shikanime-studio/encoders/errors";

/**
 * Everything that can go wrong with a photo, as values. They are schemas, so
 * that a failure in the worker reaches the page as the same class.
 */

/** The file is damaged, or holds nothing that this browser can decode. */
export class UnreadablePhoto extends Schema.TaggedError<UnreadablePhoto>()(
  "UnreadablePhoto",
  { message: Schema.String },
) {}

/** The XMP in a photo or beside it is not as it should be. None is believed. */
export class XmpDamaged extends Schema.TaggedError<XmpDamaged>()("XmpDamaged", {
  reason: Schema.String,
}) {}

/** A file that has no steps of Fade in it, or is no TIFF. */
export class StepsMissing extends Schema.TaggedError<StepsMissing>()(
  "StepsMissing",
  {},
) {}

/** The steps in a file are not as Fade writes them. None is believed. */
export class StepsDamaged extends Schema.TaggedError<StepsDamaged>()(
  "StepsDamaged",
  { reason: Schema.String },
) {}

/** The notes of a photo don't fit together, such as a length past its end. */
export class NotesDamaged extends Schema.TaggedError<NotesDamaged>()(
  "NotesDamaged",
  { reason: Schema.String },
) {}

/** This browser has no WebGPU, or its GPU cannot be used. */
export class NoGpu extends Schema.TaggedError<NoGpu>()("NoGpu", {
  /** The browser has WebGPU, but not for this graphics card. */
  isRefused: Schema.optionalKey(Schema.Boolean),
}) {}

export class OutOfGpuMemory extends Schema.TaggedError<OutOfGpuMemory>()(
  "OutOfGpuMemory",
  {},
) {}

/** The GPU could not finish a frame, most often because it was lost. */
export class DrawFailed extends Schema.TaggedError<DrawFailed>()("DrawFailed", {
  message: Schema.String,
}) {}

/** The shader of an effect that someone added is not one that can draw. */
export class EffectRefused extends Schema.TaggedError<EffectRefused>()(
  "EffectRefused",
  { message: Schema.String },
) {}

/**
 * A drawing with these effects, which someone added, did not end in time. Until
 * they are left out, the GPU may draw nothing else either.
 */
export class EffectTooSlow extends Schema.TaggedError<EffectTooSlow>()(
  "EffectTooSlow",
  { effects: Schema.Array(Schema.String) },
) {}

/** The photo or working copy with this id is not open, or not any more. */
export class NotOpen extends Schema.TaggedError<NotOpen>()("NotOpen", {
  id: Schema.String,
}) {}

/** Another working copy of the same photo is open. */
export class AlreadyOpen extends Schema.TaggedError<AlreadyOpen>()(
  "AlreadyOpen",
  { file: Schema.String },
) {}

/** The field does not exist, or cannot hold this value. */
export class EditRefused extends Schema.TaggedError<EditRefused>()(
  "EditRefused",
  { reason: Schema.String },
) {}

/** A write to the working copy stopped half way: close it and open another. */
export class CopyDamaged extends Schema.TaggedError<CopyDamaged>()(
  "CopyDamaged",
  {},
) {}

/** The photo changed since it was opened, and was left alone. */
export class PhotoChanged extends Schema.TaggedError<PhotoChanged>()(
  "PhotoChanged",
  {},
) {}

/** The disk refused: it is full, or permission was taken away. */
export class StorageFailed extends Schema.TaggedError<StorageFailed>()(
  "StorageFailed",
  { message: Schema.String },
) {}

/** What a rejected promise said, for the errors that carry a message. */
export const messageOf = (cause: unknown): string =>
  cause instanceof Error ? cause.message : String(cause);
