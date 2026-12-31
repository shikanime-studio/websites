import type { Laying } from "@shikanime-studio/images";
import {
  InkSchema,
  LayingSchema,
  LettersSchema,
  PictureIdSchema,
} from "@shikanime-studio/images";
import { Schema } from "effect";

/** What someone chose to put on the photos that they export. */

/** What the settings call it, next to the rendering modules. */
export const WatermarkId = "watermark";

export const KindSchema = Schema.Literals(["none", "text", "picture"]);
export type Kind = typeof KindSchema.Type;

/** A text and a logo are both kept, for whoever goes back to the other. */
export const ChoiceSchema = Schema.Struct({
  kind: KindSchema,
  text: Schema.String,
  letters: LettersSchema,
  ink: InkSchema,
  /** Of the logo, which is kept as the pictures of backdrops are. */
  picture: Schema.optional(PictureIdSchema),
  ...LayingSchema.fields,
});
export type Choice = typeof ChoiceSchema.Type;

export const UsualChoice: Choice = {
  ...{ kind: "none", text: "", letters: "sans", ink: "white" },
  ...{ anchor: { across: "right", down: "bottom" }, size: 0.25 },
  ...{ margin: 0.03, opacity: 0.8 },
};

/** What it starts with: the name of who is signed in, or the year. */
export const usualText = (name: string | undefined, now: Date): string =>
  `© ${name ?? now.getFullYear()}`;

/** Whether someone wants a logo, and has not chosen which. */
export const lacksLogo = ({ kind, picture }: Choice): boolean =>
  kind === "picture" && picture === undefined;

/** What there is to see of a choice. */
export type Shown =
  | (Pick<Choice, "text" | "letters" | "ink"> & { readonly _tag: "text" })
  | { readonly _tag: "picture"; readonly id: string };

/** Nothing for a text without letters, or a logo that nobody chose yet. */
export function shownOf(choice: Choice): Shown | null {
  const { kind, picture, letters, ink } = choice;
  const text = choice.text.trim();
  switch (kind) {
    case "none":
      return null;
    case "text":
      return text === "" ? null : { _tag: "text", text, letters, ink };
    case "picture":
      return picture === undefined ? null : { _tag: "picture", id: picture };
  }
}

export const layingOf = ({
  anchor,
  size,
  margin,
  opacity,
}: Choice): Laying => ({ anchor, size, margin, opacity });

/** A logo is wanted, and nobody chose which. */
export class LogoUnchosen extends Schema.TaggedError<LogoUnchosen>()(
  "LogoUnchosen",
  {},
) {}

/** The logo is not in this browser any more. */
export class WatermarkMissing extends Schema.TaggedError<WatermarkMissing>()(
  "WatermarkMissing",
  { id: Schema.String },
) {}
