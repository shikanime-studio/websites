import type { DataChannel } from "../device/channel";

/**
 * Both ends of a data channel, in memory. As in a browser, what is sent waits
 * for a while, and a channel breaks when a message is too large.
 */

class End extends EventTarget implements DataChannel {
  other: End | undefined;
  readyState: RTCDataChannelState = "open";
  bufferedAmount = 0;
  bufferedAmountLowThreshold = 0;
  binaryType = "blob";
  readonly #most: number;

  constructor(most: number) {
    super();
    this.#most = most;
  }

  send(data: Uint8Array<ArrayBuffer>) {
    if (this.readyState !== "open") throw new Error("It is not open");
    if (data.length > this.#most) throw new Error("It is too large");
    this.bufferedAmount += data.length;
    const { buffer } = data.slice();
    setTimeout(() => {
      this.bufferedAmount -= data.length;
      if (this.bufferedAmount <= this.bufferedAmountLowThreshold) {
        this.dispatchEvent(new Event("bufferedamountlow"));
      }
      if (this.other?.readyState !== "open") return;
      this.other.dispatchEvent(new MessageEvent("message", { data: buffer }));
    });
  }

  close() {
    for (const end of [this, this.other]) {
      if (!end || end.readyState === "closed") continue;
      end.readyState = "closed";
      end.dispatchEvent(new Event("close"));
    }
  }
}

export function channelPair(most = 64 * 1024) {
  const [here, there] = [new End(most), new End(most)];
  here.other = there;
  there.other = here;
  return { here, there };
}

/** By hand, as a test runner takes seconds to compare a whole photo. */
export const isSameBytes = (one: Uint8Array, other: Uint8Array): boolean =>
  one.length === other.length && one.every((byte, at) => byte === other[at]);

export const joined = async (chunks: BlobPart[]): Promise<Uint8Array> =>
  new Uint8Array(await new Blob(chunks).arrayBuffer());
