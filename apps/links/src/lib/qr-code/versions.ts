/** The sizes of a QR code, each with the bytes that it has room for. */

export interface Version {
  readonly number: number;
  /** All its bytes, those that put others right included. */
  readonly bytes: number;
  /** How many of these each block has to put it right. */
  readonly correction: number;
  /** Into how many blocks the bytes are split. */
  readonly blocks: number;
  /** Where the middle of its small squares is, in both directions. */
  readonly marks: readonly number[];
}

/**
 * The first ten, where a reader can miss 15 percent. The norm has forty, and
 * these have room for any address of a page of Links.
 */
const versions: readonly Version[] = [
  { number: 1, bytes: 26, correction: 10, blocks: 1, marks: [] },
  { number: 2, bytes: 44, correction: 16, blocks: 1, marks: [6, 18] },
  { number: 3, bytes: 70, correction: 26, blocks: 1, marks: [6, 22] },
  { number: 4, bytes: 100, correction: 18, blocks: 2, marks: [6, 26] },
  { number: 5, bytes: 134, correction: 24, blocks: 2, marks: [6, 30] },
  { number: 6, bytes: 172, correction: 16, blocks: 4, marks: [6, 34] },
  { number: 7, bytes: 196, correction: 18, blocks: 4, marks: [6, 22, 38] },
  { number: 8, bytes: 242, correction: 22, blocks: 4, marks: [6, 24, 42] },
  { number: 9, bytes: 292, correction: 22, blocks: 5, marks: [6, 26, 46] },
  { number: 10, bytes: 346, correction: 26, blocks: 5, marks: [6, 28, 50] },
];

/** How many bytes are left for what it says and how long that is. */
export const roomOf = ({ bytes, correction, blocks }: Version): number =>
  bytes - correction * blocks;

/** How many bits say how long the text is. */
export const lengthBits = ({ number }: Version): number =>
  number < 10 ? 8 : 16;

/** The smallest with room for so many bytes of text. */
export const versionFor = (length: number): Version | undefined =>
  versions.find(
    (each) => 4 + lengthBits(each) + length * 8 <= roomOf(each) * 8,
  );
