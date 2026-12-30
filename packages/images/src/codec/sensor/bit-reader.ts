/** How far bits are looked at past the end, which is no damage yet. */
const Slack = 8;
/** What a writer may leave behind the last bit, in bytes and as a part. */
const LeftOver = { least: 64, part: 0.01 } as const;

/** Reads bits from the highest of each byte on, up to 24 at once. */
export class BitReader {
  readonly #bytes: Uint8Array;
  /** Bits that were read ahead, the next one highest. */
  #ahead = 0;
  #count = 0;
  #at = 0;

  constructor(bytes: Uint8Array) {
    this.#bytes = bytes;
  }

  /** Past the end there are a few zeros, and then a `RangeError`. */
  #fill(): void {
    if (this.#at > this.#bytes.length + Slack) {
      throw new RangeError("The data ends before the pixels do");
    }
    while (this.#count <= 24) {
      // Out of the array, this is a zero.
      this.#ahead |= this.#bytes[this.#at]! << (24 - this.#count);
      this.#at += 1;
      this.#count += 8;
    }
  }

  /**
   * Damage in the middle turns all that follows into other bits, which seldom
   * end where the data does. Throws a `RangeError` if these did not.
   */
  finish(): void {
    const left = this.#bytes.length - this.#at + this.#count / 8;
    const most = Math.max(LeftOver.least, this.#bytes.length * LeftOver.part);
    if (left < 0 || left > most) {
      throw new RangeError("The pixels do not end where the data does");
    }
  }

  /** The next bits, which stay next. */
  peek(bits: number): number {
    if (this.#count < bits) this.#fill();
    // Shifting by 32 bits would shift by none.
    return (this.#ahead >>> 1) >>> (31 - bits);
  }

  /** Go past bits that were looked at. */
  skip(bits: number): void {
    this.#ahead <<= bits;
    this.#count -= bits;
  }

  take(bits: number): number {
    const value = this.peek(bits);
    this.skip(bits);
    return value;
  }

  /** How many zeros come before the next one, and go past that too. */
  takeZeros(): number {
    let zeros = 0;
    while (this.#ahead === 0) {
      zeros += this.#count;
      this.#count = 0;
      this.#fill();
    }
    const more = Math.clz32(this.#ahead);
    this.#ahead = (this.#ahead << more) << 1;
    this.#count -= more + 1;
    return zeros + more;
  }
}
