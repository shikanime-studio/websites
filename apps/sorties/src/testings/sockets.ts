import type { WebSocketLike } from "effect/socket/Socket";

/**
 * Both ends of a socket, in memory, as `WebSocketPair` of a Worker gives them:
 * what the page says waits until its server accepts.
 */
export function socketPair() {
  const [page, server] = [new End(), new End()];
  page.accept();
  page.other = server;
  server.other = page;
  return { page, server };
}

class End extends EventTarget implements WebSocketLike {
  other: End | undefined;
  readyState = 1;
  #waiting: unknown[] | null = [];

  accept() {
    const waiting = this.#waiting ?? [];
    this.#waiting = null;
    for (const data of waiting) this.hear(data);
  }

  hear(data: unknown) {
    if (this.#waiting) {
      this.#waiting.push(data);
      return;
    }
    queueMicrotask(() => {
      if (this.readyState !== 1) return;
      this.dispatchEvent(new MessageEvent("message", { data }));
    });
  }

  send(data: unknown) {
    if (this.readyState !== 1) throw new Error("It is closed");
    this.other?.hear(data);
  }

  close(code = 1005) {
    this.end(code);
    this.other?.end(code);
  }

  /** The network is gone: each end only finds out. */
  lose() {
    this.close(1006);
  }

  end(code: number) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.dispatchEvent(Object.assign(new Event("close"), { code, reason: "" }));
  }
}
