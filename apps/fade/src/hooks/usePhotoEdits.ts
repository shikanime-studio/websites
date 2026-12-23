import type { PhotoEdits } from "../lib/edits";
import type { FileItem } from "../lib/fs";
import { useAtom } from "@effect/atom-react";
import { useEffect, useState } from "react";
import { createAutosave } from "../lib/autosave";
import { commit, createEdits, systemStamp } from "../lib/edits";
import { activeEditsAtom } from "../lib/edits-atoms";
import { loadEdits, photoKey, saveEdits } from "../lib/edits-store";

/** A drag of a slider is one version: it is recorded once it rests this long. */
const AutosaveDelay = 500;

const reportFailure = (error: unknown) => {
  console.error("Could not load or save the edits:", error);
};

/**
 * Load the edits of the photo on screen, and save them as they change. Leaving
 * the photo or the page saves at once.
 */
export function usePhotoEdits(fileItem: FileItem | null): void {
  const [active, setActive] = useAtom(activeEditsAtom);
  const [autosave] = useState(() =>
    createAutosave<PhotoEdits>((key, edits) => {
      const saved = commit(edits, systemStamp);
      setActive((now) => {
        if (now?.key !== key) return now;
        // An edit made since stays on screen, and is saved in its turn.
        return now.edits === edits
          ? { key, edits: saved, saved }
          : { ...now, saved };
      });
      saveEdits(key, saved).catch(reportFailure);
    }, AutosaveDelay),
  );

  useEffect(() => {
    if (!fileItem) return;
    let current = true;
    const load = async () => {
      const key = photoKey(await fileItem.handle.getFile());
      const edits =
        (await loadEdits(key).catch((error: unknown) => {
          reportFailure(error);
          return null;
        })) ?? createEdits(systemStamp);
      if (!current) return;
      setActive({ key, edits, saved: edits });
    };
    load().catch(reportFailure);
    return () => {
      current = false;
      autosave.flush();
      setActive(null);
    };
  }, [autosave, fileItem, setActive]);

  useEffect(() => {
    if (active && active.edits !== active.saved) {
      autosave.schedule(active.key, active.edits);
    }
  }, [active, autosave]);

  useEffect(() => {
    const flush = () => autosave.flush();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [autosave]);
}
