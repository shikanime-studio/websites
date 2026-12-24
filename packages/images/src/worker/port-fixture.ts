/**
 * The two ends of a message channel that hands over the values themselves. Node
 * cannot clone a `File`, a file handle or an `ImageBitmap` as browsers do.
 */
export function connectPorts() {
  /** Everything that was moved instead of cloned. */
  const moved: unknown[] = [];
  const ends = [new EventTarget(), new EventTarget()] as const;
  const port = (own: EventTarget, other: EventTarget) =>
    Object.assign(own, {
      postMessage: (
        data: unknown,
        options?: unknown[] | { transfer?: unknown[] },
      ) => {
        const transfer = Array.isArray(options) ? options : options?.transfer;
        moved.push(...(transfer ?? []));
        queueMicrotask(() =>
          other.dispatchEvent(new MessageEvent("message", { data })),
        );
      },
      start: () => {},
      close: () => {},
    }) as unknown as MessagePort;
  return {
    moved,
    page: port(ends[0], ends[1]),
    worker: port(ends[1], ends[0]),
  };
}
