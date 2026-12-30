import { Data, Effect } from "effect";

/** The file did not get there, or nobody said that it did. */
export class UploadLost extends Data.TaggedError("UploadLost") {}

/**
 * Posts a file, and gives the status of the answer. `fetch` can't say how much
 * of it has gone.
 */
export const uploadFile = (
  address: string,
  file: Blob,
  onSent: (bytes: number) => void,
): Effect.Effect<number, UploadLost> =>
  Effect.callback<number, UploadLost>((resume) => {
    const request = new XMLHttpRequest();
    const lost = () => resume(Effect.fail(new UploadLost()));
    request.upload.onprogress = ({ loaded }) => onSent(loaded);
    request.onload = () => resume(Effect.succeed(request.status));
    request.onerror = lost;
    request.onabort = lost;
    request.open("POST", address);
    const body = new FormData();
    body.set("file", file);
    request.send(body);
    return Effect.sync(() => request.abort());
  });
