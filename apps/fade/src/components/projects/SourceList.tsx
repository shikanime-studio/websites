import type { MessageKey } from "../../i18n/messages";
import type { SourceState } from "../../lib/projects/project-place";
import type { Project } from "../../lib/projects/projects";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { Cause, Effect, Exit, Option } from "effect";
import { useWords } from "../../i18n/messages";
import { boxStateAtom } from "../../lib/box/box-atoms";
import { boxTrouble } from "../../lib/box/box-message";
import { pickDirectory } from "../../lib/photos/fs";
import { BoxKind, folderPlace } from "../../lib/projects/place";
import {
  askAgainAtom,
  moveSourceAtom,
  sourcesAtom,
} from "../../lib/projects/project-atoms";
import { countPhotos, isFormer, photosOf } from "../../lib/projects/projects";
import { Needing } from "../attention/Needing";

const isFolder = ({ source }: SourceState): boolean => source.kind === "folder";

/** Only for a folder can the browser ask: a drive says no by itself. */
const isAsking = (state: SourceState): boolean =>
  isFolder(state) && state.reach === "asks";

/**
 * Why some photos do not show, or nothing when all of them do. `box` is what
 * keeps the project from its files in Boites.
 */
function problemOf(
  state: SourceState,
  box: MessageKey | null,
): MessageKey | null {
  const { reach, missing, source } = state;
  if (reach === "here") return missing > 0 ? "source.missing" : null;
  if (isFormer(source)) return "source.former";
  if (source.kind === BoxKind) return box ?? "source.drive";
  if (source.kind === "drive") return "source.drive";
  return isAsking(state) ? "source.asks" : "source.away";
}

/** Where the photos of a project come from, and what to do when they are gone. */
export function SourceList({ project }: { project: Project }) {
  const t = useWords();
  const states = useAtomSuspense(sourcesAtom).value;
  const [asking, askAgain] = useAtom(askAgainAtom);
  const box = boxTrouble(useAtomValue(boxStateAtom));
  return (
    <ul
      aria-label={t("source")}
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {states.map((state) => {
        const { source, reach, missing } = state;
        const problem = problemOf(state, box);
        const canFind = isFolder(state) && (reach === "away" || missing > 0);
        return (
          <li key={source.id} className="flex flex-col items-start gap-1.5">
            <div className="flex w-full items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-medium">
                {source.name}
              </span>
              <span className="text-secondary shrink-0 font-mono text-xs tabular-nums">
                {countPhotos(photosOf(project, source.id))}
              </span>
            </div>
            {problem && (
              <p className="text-secondary m-0 text-xs">
                {t(problem, { count: missing })}
              </p>
            )}
            {reach !== "here" && !canFind && !isFormer(source) && (
              <Button
                label={t(isAsking(state) ? "source.allow" : "fade.tryAgain")}
                aria-label={t(
                  isAsking(state) ? "source.allowOf" : "source.tryOf",
                  { name: source.name },
                )}
                isLoading={asking.waiting}
                onClick={() => askAgain()}
                size="sm"
                variant="secondary"
              />
            )}
            {canFind && <FindFolder source={source.id} name={source.name} />}
          </li>
        );
      })}
    </ul>
  );
}

function FindFolder({ source, name }: { source: string; name: string }) {
  const t = useWords();
  const [moving, move] = useAtom(moveSourceAtom, { mode: "promiseExit" });
  const toast = useToast();
  const find = async () => {
    const picked = await Effect.runPromise(Effect.option(pickDirectory));
    if (Option.isNone(picked)) return;
    const place = folderPlace(picked.value);
    const exit = await move({ source, place });
    if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: t("source.notThere", { name }),
        type: "error",
      });
    }
  };
  return (
    <>
      <Needing of="folders">
        {(off) => (
          <Button
            {...off}
            aria-label={t("source.findOf", { name })}
            isLoading={moving.waiting}
            label={t("source.find")}
            onClick={() => void find()}
            size="sm"
            variant="secondary"
          />
        )}
      </Needing>
    </>
  );
}
