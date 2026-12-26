import { Schema } from "effect";

/**
 * What an assistant can ask of Fade. The bridge offers these, and the page
 * answers them, each going by the same definition.
 */

const Photo = Schema.String.annotate({
  description: "The id of a photo, as list_photos gives it",
});

const Fraction = Schema.Finite.check(
  Schema.isBetween({ minimum: 0, maximum: 1 }),
);

const whole = (minimum: number, maximum: number, description: string) =>
  Schema.Int.check(Schema.isBetween({ minimum, maximum })).annotate({
    description,
  });

/** The pixels along the longest side when none are asked for. */
export const PreviewLongEdge = 1024;
export const MostPhotos = 100;

export const tools = {
  list_photos: {
    title: "List photos",
    description:
      "The photos and other files of the folder that is open in Fade, wherever it is kept, in order, with the one on screen and those that have edits.",
    input: Schema.Struct({
      offset: Schema.optionalKey(
        whole(0, 1_000_000, "How many files to skip. 0 when left out"),
      ),
      limit: Schema.optionalKey(
        whole(
          1,
          MostPhotos,
          `The most files to list. ${MostPhotos} when left out`,
        ),
      ),
    }),
  },
  get_photo: {
    title: "Get a photo's edits",
    description:
      "How a photo was taken, its edits as they are now, and its versions and forks, newest version first. The edits are steps in the order they are drawn: overlays, and splits whose branches start from the same picture and are blended again.",
    input: Schema.Struct({ photo: Photo }),
  },
  view_photo: {
    title: "Look at a photo",
    description:
      "A preview of a photo with its edits, and how bright its pixels are. Ask for an area to judge sharpness and detail.",
    input: Schema.Struct({
      photo: Photo,
      version: Schema.optionalKey(
        Schema.String.annotate({
          description:
            "The id of a version. The edits as they are now when left out",
        }),
      ),
      longEdge: Schema.optionalKey(
        whole(
          64,
          2048,
          `Pixels along the longest side. ${PreviewLongEdge} when left out`,
        ),
      ),
      area: Schema.optionalKey(
        Schema.Struct({
          left: Fraction,
          top: Fraction,
          width: Fraction,
          height: Fraction,
        }).annotate({
          description:
            "Only this part, as fractions of the photo once it is cropped",
        }),
      ),
    }),
  },
  list_modules: {
    title: "List settings",
    description:
      "Every setting an edit can have, by module, with its range and default, and the presets.",
    input: Schema.Struct({}),
  },
  show_photo: {
    title: "Show a photo",
    description: "Put a photo on the user's screen in Fade.",
    input: Schema.Struct({ photo: Photo }),
  },
} as const;

export type ToolName = keyof typeof tools;
export type ToolInput<Name extends ToolName> =
  (typeof tools)[Name]["input"]["Type"];

export const toolNames = Object.keys(tools) as ToolName[];
