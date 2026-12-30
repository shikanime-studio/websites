import { SubjectRpcs } from "@shikanime-studio/app/access/subjects";
import { answerRpc } from "@shikanime-studio/app/rpc-server";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { Effect } from "effect";
import { conventionCard } from "../lib/subject-card";
import { getConvention } from "./handlers";

const Handlers = SubjectRpcs.toLayer({
  card: ({ key, language }) =>
    Effect.promise(async () => {
      const convention = await getConvention(key);
      return convention === null
        ? null
        : conventionCard(convention, languageOf(language) ?? defaultLanguage);
    }),
});

/** What the other apps of the studio ask of a convention. Anyone may. */
export const answerSubjects = (request: Request): Promise<Response> =>
  answerRpc(SubjectRpcs, Handlers, request);
