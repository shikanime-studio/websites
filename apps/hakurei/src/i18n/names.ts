const name =
  /^(?:card\.\w+|answer\.\w+|land\.\w+|story\.(?:first|second|third|fourth))$/;
const sentences = ["land.title", "land.text", "land.scroll"];

/**
 * Whether a message is the name of something. Names are written with the brush,
 * and all other words are printed.
 */
export const isName = (key: string): boolean =>
  name.test(key) && !sentences.includes(key);
