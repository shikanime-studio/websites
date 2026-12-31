import type { IsDark } from "./squares";

/** Where each mask turns a square of the text over. */
export const masks: readonly IsDark[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** A row that a reader may take for the edge of a large square. */
const likeCorner = /(?=0000(1011101)|(1011101)0000)/g;
const longRun = /0{5,}|1{5,}/g;

/** How hard one row is to read: long runs, and what looks like a corner. */
function troubleIn(row: string): number {
  const runs = row.match(longRun) ?? [];
  const corners = [...row.matchAll(likeCorner)].length;
  return runs.reduce((sum, run) => sum + run.length - 2, 0) + corners * 40;
}

const isBlock = (rows: readonly string[], x: number, y: number) => {
  const four = [y, y + 1].map((at) => rows[at]?.slice(x, x + 2)).join("");
  return four === "0000" || four === "1111";
};

/** How hard a code is to read. The mask that makes it the easiest is taken. */
export function troubleOf(size: number, isDark: IsDark): number {
  const line = Array.from({ length: size }, (_, at) => at);
  const drawn = (at: (a: number, b: number) => boolean) =>
    line.map((a) => line.map((b) => (at(a, b) ? "1" : "0")).join(""));
  const rows = drawn((y, x) => isDark(x, y));
  const columns = drawn((x, y) => isDark(x, y));
  const blocks = line.flatMap((y) => line.filter((x) => isBlock(rows, x, y)));
  const dark = rows.join("").replaceAll("0", "").length;
  const uneven = Math.floor(Math.abs((dark * 20) / size ** 2 - 10)) * 10;
  return (
    [...rows, ...columns].reduce((sum, row) => sum + troubleIn(row), 0) +
    blocks.length * 3 +
    uneven
  );
}
