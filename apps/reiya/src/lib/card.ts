import type { Card } from "@shikanime-studio/reiya-sdk/contract";

interface Face {
  readonly name: string | null;
  readonly avatarImageUrl: string | null;
  readonly avatarImageWidth: number | null;
  readonly avatarImageHeight: number | null;
}

/** The first letters of someone who has no picture. */
export const initialsFace = (label: string) => ({
  src: `https://placehold.co/100x100/ccc/FFF?text=${encodeURIComponent(label)}`,
  width: 100,
  height: 100,
});

/** The picture of who made something. */
export const faceOf = (maker: Face | null) =>
  maker?.avatarImageUrl
    ? {
        src: maker.avatarImageUrl,
        width: maker.avatarImageWidth ?? 0,
        height: maker.avatarImageHeight ?? 0,
      }
    : initialsFace(maker?.name ?? "?");

/** A name, or why there is none. */
export const named = (
  name: string | null | undefined,
  nameless: NonNullable<Card["artist"]["nameless"]>,
) => (name ? { name } : { name: "", nameless });

/** Whether it opens over the page. All else has a page of its own. */
export const opensInWindow = (address: string): boolean =>
  address.startsWith("/characters/");
