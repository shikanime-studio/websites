import { fontLinks } from "@shikanime-studio/design/fonts";

type Tags = Record<string, string>[];

/** What the root route of an app puts in the head of every page. */
export function studioHead(
  {
    css,
    title,
    description,
    meta = [],
    links = [],
  }: {
    /** The address of the app's `global.css`. */
    css: string;
    /** Left out by an app whose pages each say their own. */
    title?: string;
    description?: string;
    meta?: Tags;
    links?: Tags;
  },
  isDevelopment: boolean = import.meta.env.DEV,
) {
  return {
    meta: [
      { charSet: "utf-8" },
      ...(title === undefined ? [] : [{ title }]),
      ...(description === undefined
        ? []
        : [{ name: "description", content: description }]),
      ...meta,
    ],
    links: [
      ...fontLinks,
      { rel: "stylesheet", href: css },
      // In development, StyleX serves its rules from here and not from `css`.
      ...(isDevelopment
        ? [{ rel: "stylesheet", href: "/virtual:stylex.css" }]
        : []),
      ...links,
    ],
  };
}
