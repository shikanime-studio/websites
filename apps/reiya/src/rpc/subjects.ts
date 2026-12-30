import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { SubjectRpcs } from "@shikanime-studio/sdk/subjects";
import { Effect, Layer } from "effect";
import { conventionCard } from "../lib/subject-card";
import { telemetry } from "../lib/telemetry";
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
  answerRpc(SubjectRpcs, Layer.merge(Handlers, telemetry), request);
