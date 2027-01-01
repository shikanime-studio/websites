import type { DriveFolder, Place } from "../../lib/projects/place";
import type { Picked } from "../../lib/projects/project-atoms";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { Drives } from "../../lib/drive/drives";
import { pickDirectory, pickFiles } from "../../lib/photos/fs";
import { drivesAtom } from "../../lib/plugins/plugin-atoms";
import {
  folderPlace,
  keepStorage,
  openDrivePlace,
} from "../../lib/projects/place";
import {
  copiesOf,
  wantedFiles,
  wholePlace,
} from "../../lib/projects/project-atoms";
import { countPhotos } from "../../lib/projects/projects";
import { shootDay, shootName } from "../../lib/projects/shoot-name";
import { useWhy } from "../useWhy";

/** A folder, once it is known that there is something in it. */
const pickedPlace = (place: Place) =>
  Effect.map(wantedFiles(place), (files): Picked => ({
    name: place.name,
    count: countPhotos(files),
    additions: wholePlace(place),
  }));

/** Asks for photos, and hands on what was picked. Says so when it can't. */
export function usePhotoPicker(onPick: (picked: Picked) => void) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const drives = useAtomValue(drivesAtom);
  const tag = formattingTag[useLanguage()];

  const fail = (body: string) =>
    Effect.sync(() => {
      toast({ body, type: "error" });
    });
  const hand = (picked: Picked) =>
    picked.count > 0
      ? Effect.sync(() => onPick(picked))
      : fail(t("add.empty", { name: picked.name }));

  const pickFolder = () =>
    pickDirectory.pipe(
      Effect.flatMap((handle) => pickedPlace(folderPlace(handle))),
      Effect.flatMap(hand),
      Effect.catchTags({
        PickCancelled: () => Effect.void,
        PickerMissing: () => Effect.void,
      }),
      Effect.catchCause((cause) => fail(why(cause))),
      Effect.runPromise,
    );

  const pickPhotos = () =>
    Effect.gen(function* () {
      const files = yield* pickFiles;
      if (files.length === 0) return;
      // Firefox asks the user, and the photos do not wait for the answer.
      yield* Effect.forkDetach(keepStorage);
      yield* hand({
        name: shootName(shootDay(files, Date.now()), tag),
        count: countPhotos(files),
        additions: copiesOf(files),
      });
    }).pipe(Effect.runPromise);

  const pickDrive = (folder: DriveFolder) =>
    openDrivePlace(folder).pipe(
      Effect.flatMap((place) =>
        place
          ? Effect.flatMap(pickedPlace(place), hand)
          : fail(t("drive.noAnswer")),
      ),
      Effect.catchCause((cause) => fail(why(cause))),
      Effect.provideService(Drives, drives),
      Effect.runPromise,
    );

  return { pickFolder, pickPhotos, pickDrive };
}
