/**
 * Where Fade takes in the photos of a link, in a project of their own. Coming
 * back with the same link opens that one.
 */
export const takeLinkUrl = (fade: string, transfer: string): string =>
  `${fade}/?${new URLSearchParams({ link: transfer }).toString()}`;
