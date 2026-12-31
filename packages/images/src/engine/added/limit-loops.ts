/**
 * A shader can't be stopped once it runs, and one without an end takes the
 * screen of the whole computer with it. So no loop of an added effect goes on
 * for ever: all loops of one pixel have this many rounds together, and then
 * each ends where it is.
 */
export const MostRounds = 10_000;

/** Counts the rounds. No shader may have something of this name. */
export const RoundsName = "fade_rounds";

const guardOf = (most: number) =>
  `${RoundsName} += 1u; if (${RoundsName} > ${most}u) { break; }`;

const isEndOfLine = /[\n\v\f\r\u0085\u2028\u2029]/;

/** WGSL has comments within comments, and no texts that look like one. */
export function withoutComments(code: string): string {
  let kept = "";
  let depth = 0;
  for (let at = 0; at < code.length; at++) {
    const two = code.slice(at, at + 2);
    if (two === "/*") {
      depth++;
      at++;
    } else if (depth > 0) {
      if (two !== "*/") continue;
      depth--;
      at++;
      if (depth === 0) kept += " ";
    } else if (two === "//") {
      while (at < code.length && !isEndOfLine.test(code[at]!)) at++;
      kept += "\n";
    } else {
      kept += code[at];
    }
  }
  return kept;
}

/**
 * Every kind of loop in WGSL starts with one of these words, which nothing else
 * can be called. What comes before its body holds no brace.
 */
const LoopHead =
  /(?<![\p{L}\p{N}_])(?:for|while|loop)(?![\p{L}\p{N}_])[^{]*\{/gu;

/** An effect that draws several times shares its rounds out among them. */
export const limitLoops = (code: string, most = MostRounds): string =>
  `var<private> ${RoundsName}: u32;\n${withoutComments(code).replace(
    LoopHead,
    (head) => `${head} ${guardOf(most)}`,
  )}`;
