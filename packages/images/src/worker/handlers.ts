import { Effect } from "effect";
import { readExif } from "../codec/exif/exif-read";
import { createThumbnail } from "../engine/thumbnail";
import { ImageRpcs } from "./contract";
import { Darkroom } from "./darkroom";
import { Workspace } from "./workspace";

const sourceOf = ({
  file,
  mimeType,
}: {
  readonly file: File;
  readonly mimeType?: string | undefined;
}) => ({ file, mimeType });

/** Which service answers each request. */
export const handlersLayer = ImageRpcs.toLayer(
  Effect.gen(function* () {
    const darkroom = yield* Darkroom;
    const workspace = yield* Workspace;
    return ImageRpcs.of({
      exif: (photo) => readExif(sourceOf(photo)),
      thumbnail: (photo) => createThumbnail(sourceOf(photo), photo.longEdge),
      gpu: () => darkroom.gpu,
      load: (photo) => darkroom.load(sourceOf(photo)),
      render: ({ photo, overlays, options }) =>
        darkroom.render(photo, overlays, options),
      export: ({ photo, overlays, options }) =>
        darkroom.export(photo, overlays, options),
      people: ({ photo, found }) => darkroom.setPeople(photo, found),
      tryEffect: ({ effect }) => darkroom.tryEffect(effect),
      unload: ({ photo }) => darkroom.unload(photo),
      open: ({ file, mimeType }) => workspace.open(file, mimeType),
      edit: ({ session, id, value }) => workspace.edit(session, id, value),
      save: ({ session, target }) => workspace.save(session, target),
      close: ({ session, discard }) => workspace.close(session, discard),
    });
  }),
);
