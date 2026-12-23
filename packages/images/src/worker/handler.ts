import type { ImageWorkerRequest } from "./protocol";
import type { Workspace } from "./workspace";
import { Schema } from "effect";
import { readExif } from "../codec/exif-read";
import { readPreview } from "../codec/preview";
import { ImageWorkerRequestSchema } from "./schema";

/**
 * The worker's whole vocabulary. Reads are a pure function of the request and
 * also run in-process when a Worker is not available (SSR, tests). Edits need
 * the workspace, which only a dedicated worker can have.
 */
export async function handleImageRequest(
  input: unknown,
  workspace?: Workspace,
): Promise<unknown> {
  const decoded = Schema.decodeUnknownOption(ImageWorkerRequestSchema)(input);
  if (decoded._tag === "None") {
    throw new Error("Invalid image worker request");
  }
  const request = decoded.value as ImageWorkerRequest;
  if (request.kind === "exif" || request.kind === "preview") {
    const { file, mimeType } = request.input;
    const source = { mimeType, getFile: () => Promise.resolve(file) };
    return request.kind === "exif"
      ? await readExif(source)
      : await readPreview(source);
  }

  if (!workspace) throw new Error("Editing needs a dedicated worker");
  switch (request.kind) {
    case "open":
      return await workspace.open(request.input.file, request.input.mimeType);
    case "edit": {
      const { session, id, value } = request.input;
      return await workspace.edit(session, id, value);
    }
    case "save":
      return await workspace.save(request.input.session, request.input.target);
    case "close":
      return await workspace.close(
        request.input.session,
        request.input.discard,
      );
  }
}
