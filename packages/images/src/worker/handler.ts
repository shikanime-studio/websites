import type { Darkroom } from "./darkroom";
import type { ImageWorkerRequest } from "./protocol";
import type { Workspace } from "./workspace";
import { Schema } from "effect";
import { readExif } from "../codec/exif-read";
import { readPreview } from "../codec/preview";
import { createThumbnail } from "../engine/thumbnail";
import { ImageWorkerRequestSchema } from "./schema";

/** What only a dedicated worker can have: private files and a GPU of its own. */
export interface WorkerServices {
  readonly workspace: Workspace;
  readonly darkroom: Darkroom;
}

/**
 * The worker's whole vocabulary. Reads are a pure function of the request and
 * also run in-process when a Worker is not available (SSR, tests).
 */
export async function handleImageRequest(
  input: unknown,
  services?: WorkerServices,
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

  if (!services) throw new Error(`${request.kind} needs a dedicated worker`);
  const { workspace, darkroom } = services;
  switch (request.kind) {
    case "thumbnail": {
      const { file, mimeType, longEdge } = request.input;
      return await createThumbnail(file, mimeType, longEdge);
    }
    case "load":
      return await darkroom.load(request.input.file, request.input.mimeType);
    case "render": {
      const { photo, overlays, options } = request.input;
      return await darkroom.render(photo, overlays, options);
    }
    case "unload":
      return await darkroom.unload(request.input.photo);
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
