import { Data } from "effect";

/** How far the picture at an address is. */
export type Picture = Data.TaggedEnum<{
  /** There is no address, so there is nothing to wait for. */
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  None: {};
  Loading: { readonly src: string };
  Shown: { readonly src: string };
  Failed: { readonly src: string };
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Picture = Data.taggedEnum<Picture>();

/** What happens to a picture. An answer says which address it is about. */
export type PictureEvent = Data.TaggedEnum<{
  Asked: { readonly src: string | undefined };
  Loaded: { readonly src: string };
  Broke: { readonly src: string };
}>;

// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const PictureEvent = Data.taggedEnum<PictureEvent>();

const addressOf = Picture.$match({
  None: () => undefined,
  Loading: ({ src }) => src,
  Shown: ({ src }) => src,
  Failed: ({ src }) => src,
});

/**
 * The state after an event. It is the same object where nothing changes, and an
 * answer about an address that is no longer asked for changes nothing.
 */
export function next(picture: Picture, event: PictureEvent): Picture {
  const isSame = addressOf(picture) === event.src;
  return PictureEvent.$match(event, {
    Asked: ({ src }) => {
      if (isSame) return picture;
      return src === undefined ? Picture.None() : Picture.Loading({ src });
    },
    Loaded: ({ src }) =>
      isSame && picture._tag !== "Shown" ? Picture.Shown({ src }) : picture,
    Broke: ({ src }) =>
      isSame && picture._tag !== "Failed" ? Picture.Failed({ src }) : picture,
  });
}

/** For `data-picture`, by which the ring of the sheet knows when to turn. */
export const markOf = Picture.$match({
  None: () => "none" as const,
  Loading: () => "loading" as const,
  Shown: () => "shown" as const,
  Failed: () => "failed" as const,
});
