/** What one text has that another one has not, line by line. */

export interface Line {
  readonly _tag: "added" | "removed" | "same";
  readonly text: string;
}

/** Two long texts that share little would take a table of this many places. */
const MostPlaces = 4_000_000;

const linesOf =
  (_tag: Line["_tag"]) =>
  (texts: readonly string[]): readonly Line[] =>
    texts.map((text) => ({ _tag, text }));
const [added, removed, same] = [
  linesOf("added"),
  linesOf("removed"),
  linesOf("same"),
];

/** Those that both have in the same order are as many as there can be. */
function between(
  before: readonly string[],
  after: readonly string[],
): readonly Line[] {
  const width = after.length + 1;
  if ((before.length + 1) * width > MostPlaces) {
    return [...removed(before), ...added(after)];
  }
  // How many lines the ends of both have in common, from each place on.
  const common = new Uint32Array((before.length + 1) * width);
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      const at = i * width + j;
      common[at] =
        before[i] === after[j]
          ? common[at + width + 1]! + 1
          : Math.max(common[at + width]!, common[at + 1]!);
    }
  }
  const lines: Line[] = [];
  let [i, j] = [0, 0];
  while (i < before.length || j < after.length) {
    const at = i * width + j;
    if (i < before.length && j < after.length && before[i] === after[j]) {
      lines.push({ _tag: "same", text: before[i]! });
      i++;
      j++;
    } else if (
      j === after.length ||
      (i < before.length && common[at + width]! >= common[at + 1]!)
    ) {
      lines.push({ _tag: "removed", text: before[i]! });
      i++;
    } else {
      lines.push({ _tag: "added", text: after[j]! });
      j++;
    }
  }
  return lines;
}

/** All lines of both, each once where both have it. */
export function changedLines(
  before: readonly string[],
  after: readonly string[],
): readonly Line[] {
  const least = Math.min(before.length, after.length);
  let start = 0;
  while (start < least && before[start] === after[start]) start++;
  let end = 0;
  while (
    end < least - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }
  return [
    ...same(before.slice(0, start)),
    ...between(
      before.slice(start, before.length - end),
      after.slice(start, after.length - end),
    ),
    ...same(before.slice(before.length - end)),
  ];
}

/** The changes with a few lines around each, one list for each place. */
export function changedPlaces(
  lines: readonly Line[],
  around = 3,
): readonly (readonly Line[])[] {
  const isNear = lines.map(() => false);
  lines.forEach(({ _tag }, at) => {
    if (_tag !== "same")
      isNear.fill(true, Math.max(0, at - around), at + around + 1);
  });
  const places: Line[][] = [];
  lines.forEach((line, at) => {
    if (!isNear[at]) return;
    if (at === 0 || !isNear[at - 1]) places.push([]);
    places.at(-1)!.push(line);
  });
  return places;
}
