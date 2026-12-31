/** Writes bits, the first of them highest in each byte. */
export class BitWriter {
  #bits: string[] = [];

  /** The low `count` bits of a number. */
  put(value: number, count: number): void {
    if (count > 0) this.#bits.push(value.toString(2).padStart(count, "0"));
  }

  /** The last byte is filled up with ones, as a JPEG has it, or with zeros. */
  finish(fill: "0" | "1" = "0"): Uint8Array {
    const all = this.#bits.join("");
    return Uint8Array.from({ length: Math.ceil(all.length / 8) }, (_, i) =>
      Number.parseInt(all.slice(i * 8, i * 8 + 8).padEnd(8, fill), 2),
    );
  }
}
