import { causesOf, firstPlacesOf } from "./causes";
import { kindOf } from "./kind";
import { builtFile, plainOf, scrub } from "./scrub";

/** An error as OpenTelemetry has it, without what could say who someone is. */
export interface ExceptionRecord {
  readonly name: string;
  readonly message: string;
  readonly stack: string;
}

/** What someone logged, as one line. */
export const textOf = (part: unknown): string => {
  const plain = plainOf(part);
  return typeof plain === "string" ? plain : JSON.stringify(plain);
};

const wordsOf = (error: unknown): string =>
  scrub(error instanceof Error ? error.message : textOf(error));

/** Its kind, and what it says, which for many of ours is nothing. */
function sayingOf(error: unknown): string {
  const said = wordsOf(error);
  return said === "" ? kindOf(error) : `${kindOf(error)}: ${said}`;
}

/** `name file:1:2`, as JavaScript writes it in a stack. */
function frameOf(place: string): string {
  const cut = place.indexOf(" ");
  const [name, file] = [place.slice(0, cut), place.slice(cut + 1)];
  return name === "?" ? `    at ${file}` : `    at ${name} (${file})`;
}

/**
 * The stack as JavaScript writes one: that is what OpenTelemetry asks for, and
 * how Cloudflare knows it for a stack.
 */
function stackOf(name: string, places: string): string {
  if (places === "") return name;
  return [name, ...places.split("\n").map(frameOf)].join("\n");
}

/** Several errors as one: the first, with what it says and what caused it. */
export function recordOfException(errors: readonly unknown[]): ExceptionRecord {
  const all = errors.flatMap(causesOf);
  const [first, ...causes] = all;
  const name = kindOf(first);
  return {
    name,
    // Its kind is said beside it, so only the causes repeat theirs.
    message: [wordsOf(first) || name, ...causes.map(sayingOf)].join(
      "; caused by ",
    ),
    stack: stackOf(name, firstPlacesOf(all, builtFile)),
  };
}
