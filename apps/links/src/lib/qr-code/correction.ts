/**
 * The bytes that let a reader put right what it could not see: the code of
 * Reed and Solomon, over the 256 numbers that QR codes count with.
 */

/** The polynomial that keeps a product within a byte, as the norm has it. */
const Modulus = 0x11d;

/** Two numbers of the field, multiplied. */
export function times(a: number, b: number): number {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >> 7) * Modulus);
    product ^= ((b >> bit) & 1) * a;
  }
  return product;
}

/** What the bytes are divided by, without its first factor, which is 1. */
function divisorOf(count: number): number[] {
  const divisor = Array.from({ length: count }, (_, at): number =>
    at === count - 1 ? 1 : 0,
  );
  let root = 1;
  for (let turn = 0; turn < count; turn++) {
    for (let at = 0; at < count; at++) {
      divisor[at] = times(divisor[at] ?? 0, root) ^ (divisor[at + 1] ?? 0);
    }
    root = times(root, 2);
  }
  return divisor;
}

/** As many bytes to put `data` right with as `count` says. */
export function correctionOf(data: readonly number[], count: number): number[] {
  const divisor = divisorOf(count);
  let rest = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ (rest[0] ?? 0);
    rest = divisor.map((each, at) => (rest[at + 1] ?? 0) ^ times(each, factor));
  }
  return rest;
}
