import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { SubjectAway } from "@shikanime-studio/sorties-sdk/contract";
import type { AccountsAway, NotAllowed } from "../access/contract";
import type { SortiesSilent } from "./contract";
import { defineCatalogs } from "@shikanime-studio/design/i18n";

/** The words around planning a sortie in another app than Sorties. */
export const { catalogs: planningWords, useWords: usePlanningWords } =
  defineCatalogs({
    en: {
      "planning.name": "Title",
      "planning.nameHint": "Where are you going?",
      "planning.noName": "Give it a title first.",
      "planning.make": "Plan the sortie",
      "planning.notAllowed": "{app} needs your permission to plan sorties.",
      "planning.away": "Sorties does not answer now. Try again in a while.",
      "planning.again": "Try again",
      "planning.hint":
        "Anyone with the link can join. Choose the date together in Sorties.",
      "planning.done": "Done",
      "planning.open": "Open the sortie",
    },
    fr: {
      "planning.name": "Titre",
      "planning.nameHint": "Où allez-vous ?",
      "planning.noName": "Donnez-lui d'abord un titre.",
      "planning.make": "Organiser la sortie",
      "planning.notAllowed":
        "{app} a besoin de votre autorisation pour organiser des sorties.",
      "planning.away": "Sorties ne répond pas. Réessayez dans un moment.",
      "planning.again": "Réessayer",
      "planning.hint":
        "Toute personne ayant le lien peut participer. Choisissez la date ensemble dans Sorties.",
      "planning.done": "Terminé",
      "planning.open": "Ouvrir la sortie",
    },
    ja: {
      "planning.name": "タイトル",
      "planning.nameHint": "どこへ行きますか？",
      "planning.noName": "先にタイトルを入力してください。",
      "planning.make": "予定を立てる",
      "planning.notAllowed": "予定を立てるには、{app} への許可が必要です。",
      "planning.away":
        "Sorties が応答しません。しばらくしてからもう一度お試しください。",
      "planning.again": "もう一度試す",
      "planning.hint":
        "リンクを知っている人は誰でも参加できます。日付は Sorties で一緒に決められます。",
      "planning.done": "完了",
      "planning.open": "予定を開く",
    },
  });

/** What planning a sortie can end with, besides what any call can. */
export type PlanningFailure =
  | AccountsAway
  | AppAway
  | NotAllowed
  | SortiesSilent
  | SubjectAway;

/** One without words does not compile. */
export const failureKey = {
  AccountsAway: "planning.away",
  AppAway: "planning.away",
  NotAllowed: "planning.notAllowed",
  SortiesSilent: "planning.away",
  SubjectAway: "planning.away",
} as const satisfies Record<PlanningFailure["_tag"], string>;
