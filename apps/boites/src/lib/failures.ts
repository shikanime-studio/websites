import type {
  InsideItself,
  ReadError,
  WriteError,
} from "@shikanime-studio/vfs";
import type { useWords } from "../i18n/messages";
import type { NoRoomHere } from "./files/files-atoms";
import { Match } from "effect";

/** All that can go wrong with what someone asks Boites to do. */
export type Failure = NoRoomHere | ReadError | WriteError | InsideItself;

/** What to tell someone about it. One without words does not compile. */
export const wordsFor = (t: ReturnType<typeof useWords>) =>
  Match.typeTags<Failure, string>()({
    BadName: ({ name }) => t("problem.badName", { name }),
    Changed: () => t("problem.changed"),
    Denied: () => t("problem.denied"),
    Full: () => t("problem.full"),
    InsideItself: () => t("problem.insideItself"),
    NameTaken: ({ name }) => t("problem.nameTaken", { name }),
    NoRoomHere: () => t("problem.noRoomHere"),
    NotFound: () => t("problem.notFound"),
    StudioFull: () => t("problem.studioFull"),
    Unavailable: () => t("problem.unavailable"),
    WrongSize: () => t("problem.wrongSize"),
  });
