/** Everything before the ending of a file, and the ending with its dot. */
const Parts = /^(.+?)(\.[^.]*)?$/s;

/**
 * The name for a file in a folder that may have one like it already:
 * `a.jpg`, or else `a (2).jpg` and so on.
 */
export function freeName(name: string, taken: ReadonlySet<string>): string {
  const [, start = name, ending = ""] = Parts.exec(name) ?? [];
  let free = name;
  for (let count = 2; taken.has(free); count++) {
    free = `${start} (${String(count)})${ending}`;
  }
  return free;
}
