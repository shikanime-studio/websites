/** What could end the script that a text is in, or its line. */
const Unsafe = /[<>\u2028\u2029]/g;

const escaped = (character: string) =>
  String.raw`\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`;

/** A text as code, which is safe wherever the code ends up. */
export const literal = (text: string) =>
  JSON.stringify(text).replaceAll(Unsafe, escaped);
