import { Effect } from "effect";

/** The browser reads a file after the click, and doesn't say when it is done. */
const ReadDelay = 60_000;

/** Saves a file that this page has, where the browser keeps downloads. */
export const save = (file: Blob, name: string): Effect.Effect<void> =>
  Effect.sync(() => {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), ReadDelay);
  });
