import type { Plan } from "@shikanime-studio/foundation/whats-new/plan";
import { plansEverywhere } from "@shikanime-studio/foundation/whats-new/plan-everywhere";

/** What is coming to Transfert, in the words of who uses it. */
export const plans: readonly Plan[] = [
  {
    stage: "next",
    words: {
      en: {
        title: "Send files you already keep",
        text: "Choose files from your folders in Boites, without uploading them again.",
      },
      fr: {
        title: "Envoyez des fichiers que vous gardez déjà",
        text: "Choisissez des fichiers dans vos dossiers de Boites, sans les envoyer une deuxième fois.",
      },
      ja: {
        title: "保存してあるファイルをそのまま送る",
        text: "Boites のフォルダーからファイルを選べます。もう一度アップロードする必要はありません。",
      },
    },
  },
  ...plansEverywhere,
];
