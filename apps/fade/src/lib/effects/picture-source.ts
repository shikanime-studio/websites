import { effectExamples } from "@shikanime-studio/effects";

/** The parts of an effect with a picture that people set without its code. */

/** How a picture goes over the photo, as the example calls it. */
export const Blends = ["texture", "lighten", "darken", "cover"] as const;
export type Blend = (typeof Blends)[number];

const PictureInSource =
  /(\bPicture\.make\(\s*\{\s*id:\s*["'`])([0-9a-f]{32})(["'`])/;
const BlendInSource = /(\bconst blend = ["'`])([a-z]+)(["'`])/;
const LabelInSource = /(\blabel:\s*)"[^"\n]*"/;

/** The first picture that an effect names. */
export const pictureIn = (source: string): string | undefined =>
  PictureInSource.exec(source)?.[2];

/** How it goes over the photo, where the code still says it that way. */
export const blendIn = (source: string): Blend | undefined => {
  const found = BlendInSource.exec(source)?.[2];
  return Blends.find((blend) => blend === found);
};

const inPlace =
  (part: RegExp) =>
  (source: string, value: string): string =>
    source.replace(
      part,
      (_, before: string, _old: string, after: string) =>
        `${before}${value}${after}`,
    );

/** The same effect with another picture. */
export const withPicture = inPlace(PictureInSource);

/** The same effect, with its picture over the photo in another way. */
export const withBlend: (source: string, blend: Blend) => string =
  inPlace(BlendInSource);

const FileEnding = /\.[^.]*$/;
const Gaps = /[\s_]+/g;
/** Half of an emoji, where a name was cut in the middle of it. */
const HalfLetter = /[\uD800-\uDBFF]$/;

/** As long as the name of an effect can be. */
const MostName = 40;

/** What to call an effect after the file of its picture. */
export const nameOfFile = (file: string): string =>
  file
    .replace(FileEnding, "")
    .replace(Gaps, " ")
    .trim()
    .slice(0, MostName)
    .replace(HalfLetter, "")
    .trim();

export interface PictureEffect {
  /** The example has a name of its own, for when there is none. */
  readonly name: string;
  readonly picture: string;
  readonly blend: Blend;
}

/** The code of an effect that puts a picture over the photo. */
export function sourceWith({ name, picture, blend }: PictureEffect): string {
  const own = withBlend(withPicture(effectExamples.picture, picture), blend);
  if (name === "") return own;
  return own.replace(
    LabelInSource,
    (_, before: string) => `${before}${JSON.stringify(name)}`,
  );
}
