/**
 * Where Fade takes in the photos of a link. With a shared project they go in
 * the one that this device has for it, and else in one of their own.
 */
export const takeLinkUrl = (
  fade: string,
  transfer: string,
  project: string | null,
): string =>
  `${fade}/?${new URLSearchParams({
    link: transfer,
    ...(project === null ? {} : { shared: project }),
  }).toString()}`;
