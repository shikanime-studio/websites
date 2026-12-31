import { fontLinks } from "@shikanime-studio/design/fonts";

type Tags = Record<string, string>[];

/**
 * In development, StyleX serves its rules from here and not from the app's
 * `css`. A page starts with those of the code that ran so far, and the script
 * brings the others, once more code is loaded.
 */
const stylexInDevelopment = {
  links: [{ rel: "stylesheet", href: "/virtual:stylex.css" }],
  scripts: [{ type: "module", src: "/@id/virtual:stylex:runtime" }],
};
const nothing = { links: [], scripts: [] };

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
  const stylex = isDevelopment ? stylexInDevelopment : nothing;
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
      ...stylex.links,
      ...links,
    ],
    scripts: stylex.scripts,
  };
}
