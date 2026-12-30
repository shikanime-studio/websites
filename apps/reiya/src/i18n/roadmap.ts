import type { Plan } from "@shikanime-studio/foundation/whats-new/plan";
import { plansEverywhere } from "@shikanime-studio/foundation/whats-new/plan-everywhere";

/** What is coming to Reiya, in the words of who uses it. */
export const plans: readonly Plan[] = [
  {
    stage: "now",
    words: {
      en: {
        title: "Many more characters and series",
        text: "New ones arrive every day, so you can find merch of the characters you love.",
      },
      fr: {
        title: "Beaucoup plus de personnages et de séries",
        text: "Il en arrive chaque jour, pour trouver des goodies des personnages que vous aimez.",
      },
      ja: {
        title: "キャラクターと作品がもっと増えます",
        text: "毎日新しく追加されます。好きなキャラクターのグッズを探しやすくなります。",
      },
    },
  },
  ...plansEverywhere,
];
