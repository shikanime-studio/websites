import { Data, Effect } from "effect";

/** The file did not get there, or nobody said that it did. */
export class UploadLost extends Data.TaggedError("UploadLost") {}

export interface Upload {
  readonly method: "POST" | "PUT";
  readonly address: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body: Blob | FormData;
  /** Told now and then how many bytes of it have gone. */
  readonly onSent: (bytes: number) => void;
}

/**
 * Sends a file, and gives the status of the answer. `fetch` can't say how much
 * of it has gone.
 */
export const upload = ({
  method,
  address,
  headers = {},
  body,
  onSent,
}: Upload): Effect.Effect<number, UploadLost> =>
  Effect.callback<number, UploadLost>((resume) => {
    const request = new XMLHttpRequest();
    const lost = () => resume(Effect.fail(new UploadLost()));
    request.upload.onprogress = ({ loaded }) => onSent(loaded);
    request.onload = () => resume(Effect.succeed(request.status));
    request.onerror = lost;
    request.onabort = lost;
    request.open(method, address);
    for (const [name, value] of Object.entries(headers)) {
      request.setRequestHeader(name, value);
    }
    request.send(body);
    return Effect.sync(() => request.abort());
  });
