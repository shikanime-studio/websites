import type { WebSocketLike } from "effect/socket/Socket";

/**
 * A data channel between two browsers, as a socket. It takes small messages
 * only, and closes when too much waits in it, so what is said goes in pieces
 * and waits here.
 */

/** What is used of `RTCDataChannel`. */
export interface DataChannel {
  readonly readyState: RTCDataChannelState;
  readonly bufferedAmount: number;
  bufferedAmountLowThreshold: number;
  binaryType: string;
  readonly send: (data: Uint8Array<ArrayBuffer>) => void;
  readonly close: () => void;
  readonly addEventListener: (
    type: "bufferedamountlow" | "close" | "message" | "open",
    listener: (event: Event) => void,
  ) => void;
}

const KiB = 1024;
const MiB = 1024 ** 2;
/** Every browser takes a message of this size from every other. */
export const PieceSize = 64 * KiB;
/** Bytes on their way, enough to keep a fast network busy. */
const HighWater = 4 * MiB;
const LowWater = 1 * MiB;
/** The most that is said in one go, as the serialization has it too. */
const MostSaid = 16 * MiB;

/** The first byte of a piece. */
const More = 0;
const Last = 1;

/** Cuts what is said in pieces, of which each says whether it is the last. */
export function piecesOf(data: Uint8Array): Uint8Array<ArrayBuffer>[] {
  const room = PieceSize - 1;
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let at = 0;
  do {
    const part = data.subarray(at, at + room);
    at += room;
    const piece = new Uint8Array(part.length + 1);
    piece[0] = at < data.length ? More : Last;
    piece.set(part, 1);
    pieces.push(piece);
  } while (at < data.length);
  return pieces;
}

const States = { connecting: 0, open: 1, closing: 2, closed: 3 } as const;
const encoder = new TextEncoder();

class ChannelSocket extends EventTarget implements WebSocketLike {
  readonly #channel: DataChannel;
  readonly #waiting: Uint8Array<ArrayBuffer>[] = [];
  #heard: Uint8Array[] = [];
  #size = 0;
  /** What was said before someone listened. */
  #early: MessageEvent[] | null = [];

  constructor(channel: DataChannel) {
    super();
    this.#channel = channel;
    channel.binaryType = "arraybuffer";
    channel.bufferedAmountLowThreshold = LowWater;
    channel.addEventListener("open", () =>
      this.dispatchEvent(new Event("open")),
    );
    channel.addEventListener("bufferedamountlow", () => this.#flush());
    channel.addEventListener("message", (event) => this.#hear(event));
    channel.addEventListener("close", () => {
      this.#waiting.length = 0;
      const lost = { code: 1006, reason: "" };
      this.dispatchEvent(Object.assign(new Event("close"), lost));
    });
  }

  override addEventListener(
    ...[type, listener, options]: Parameters<EventTarget["addEventListener"]>
  ) {
    super.addEventListener(type, listener, options);
    if (type !== "message" || !this.#early) return;
    const early = this.#early;
    this.#early = null;
    for (const event of early) this.dispatchEvent(event);
  }

  get readyState() {
    return States[this.#channel.readyState];
  }

  send(data: string | Uint8Array<ArrayBuffer>) {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    this.#waiting.push(...piecesOf(bytes));
    this.#flush();
  }

  close() {
    this.#channel.close();
  }

  #flush() {
    while (
      this.#channel.readyState === "open" &&
      this.#channel.bufferedAmount < HighWater
    ) {
      const piece = this.#waiting.shift();
      if (!piece) return;
      this.#channel.send(piece);
    }
  }

  #hear(event: Event) {
    const data = "data" in event ? event.data : null;
    // Nothing else is said by a Fade, so whoever says it is none.
    if (!(data instanceof ArrayBuffer) || data.byteLength === 0) {
      this.close();
      return;
    }
    const [mark] = new Uint8Array(data, 0, 1);
    this.#heard.push(new Uint8Array(data, 1));
    this.#size += data.byteLength - 1;
    if (this.#size > MostSaid) {
      this.close();
      return;
    }
    if (mark === More) return;
    const whole = new Uint8Array(this.#size);
    let at = 0;
    for (const part of this.#heard) {
      whole.set(part, at);
      at += part.length;
    }
    this.#heard = [];
    this.#size = 0;
    const said = new MessageEvent("message", { data: whole });
    if (this.#early) this.#early.push(said);
    else this.dispatchEvent(said);
  }
}

/** A channel as a socket, for what talks over one. */
export const socketOf = (channel: DataChannel): WebSocketLike =>
  new ChannelSocket(channel);
