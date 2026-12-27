import type { SourceState } from "../lib/project-place";
import type { Project } from "../lib/projects";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet, useAtomSuspense } from "@effect/atom-react";
import { Cause, Effect, Exit, Option } from "effect";
import { pickDirectory } from "../lib/fs";
import { folderPlace } from "../lib/place";
import {
  askAgainAtom,
  moveSourceAtom,
  sourcesAtom,
} from "../lib/project-atoms";
import { countPhotos, photosOf } from "../lib/projects";
import { photosText } from "./photos-text";

const isFolder = ({ source }: SourceState): boolean => source.kind === "folder";

/** Only for a folder can the browser ask: a drive says no by itself. */
const isAsking = (state: SourceState): boolean =>
  isFolder(state) && state.reach === "asks";

/** Why some photos do not show, or nothing when all of them do. */
function problemOf(state: SourceState): string | null {
  const { reach, missing, source } = state;
  if (reach === "here") {
    return missing > 0 ? `${photosText(missing)} not found` : null;
  }
  if (source.kind === "drive") {
    return "The drive does not answer, or you are signed out of it";
  }
  return isAsking(state) ? "Your browser wants to ask first" : "Not connected";
}

/** Where the photos of a project come from, and what to do when they are gone. */
export function SourceList({ project }: { project: Project }) {
  const states = useAtomSuspense(sourcesAtom).value;
  const askAgain = useAtomSet(askAgainAtom);
  return (
    <ul
      aria-label="Photos from"
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {states.map((state) => {
        const { source, reach, missing } = state;
        const problem = problemOf(state);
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
                {`${problem}. Their edits are safe.`}
              </p>
            )}
            {reach !== "here" && !canFind && (
              <Button
                label={isAsking(state) ? "Allow" : "Try again"}
                aria-label={
                  isAsking(state)
                    ? `Allow reading ${source.name}`
                    : `Try ${source.name} again`
                }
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
  const [moving, move] = useAtom(moveSourceAtom, { mode: "promiseExit" });
  const toast = useToast();
  const find = async () => {
    const picked = await Effect.runPromise(Effect.option(pickDirectory));
    if (Option.isNone(picked)) return;
    const place = folderPlace(picked.value);
    const exit = await move({ source, place });
    if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: `The photos of “${name}” are not in that folder.`,
        type: "error",
      });
    }
  };
  return (
    <Button
      aria-label={`Find the folder of ${name}`}
      isLoading={moving.waiting}
      label="Find the folder"
      onClick={() => void find()}
      size="sm"
      variant="secondary"
    />
  );
}
