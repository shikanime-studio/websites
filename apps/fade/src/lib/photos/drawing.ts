import { Data } from "effect";

/**
 * How far the drawing of a photo is. `frame` counts what was drawn, so that
 * waiting is measured from the last thing that someone saw.
 */
export type Progress = Data.TaggedEnum<{
  /** What is on screen is what was asked for. */
  Rest: { readonly frame: number };
  Drawing: { readonly frame: number; readonly wanted: object };
  /** For so long that someone wonders whether anything happens. */
  Slow: { readonly frame: number; readonly wanted: object };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Progress = Data.taggedEnum<Progress>();

export type ProgressEvent = Data.TaggedEnum<{
  Asked: { readonly drawing: object };
  /** Also when it failed: nothing more comes of it. */
  Drawn: { readonly drawing: object };
  Waited: { readonly frame: number };
  /** Nothing draws it any more. */
  Left: Record<never, never>;
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const ProgressEvent = Data.taggedEnum<ProgressEvent>();

const afterDrawn = (progress: Progress, drawing: object): Progress => {
  if (progress._tag === "Rest") return progress;
  const frame = progress.frame + 1;
  return progress.wanted === drawing
    ? Progress.Rest({ frame })
    : { ...progress, frame };
};

/** One that was asked for later is drawn next, and those between never are. */
export const next = (progress: Progress, event: ProgressEvent): Progress =>
  ProgressEvent.$match(event, {
    Asked: ({ drawing }) =>
      progress._tag === "Rest"
        ? Progress.Drawing({ frame: progress.frame, wanted: drawing })
        : { ...progress, wanted: drawing },
    Drawn: ({ drawing }) => afterDrawn(progress, drawing),
    Waited: ({ frame }) =>
      progress._tag === "Drawing" && progress.frame === frame
        ? Progress.Slow({ frame, wanted: progress.wanted })
        : progress,
    Left: () => Progress.Rest({ frame: progress.frame }),
  });
