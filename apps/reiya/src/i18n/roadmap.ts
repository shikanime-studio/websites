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
  {
    stage: "next",
    words: {
      en: {
        title: "Artists add their own merch",
        text: "Show what you make, and link to the shop where you sell it.",
      },
      fr: {
        title: "Les artistes ajoutent leurs goodies",
        text: "Montrez ce que vous créez, avec un lien vers la boutique où vous le vendez.",
      },
      ja: {
        title: "アーティストが自分のグッズを追加できます",
        text: "作ったものを紹介し、販売しているショップへのリンクを付けられます。",
      },
    },
  },
  ...plansEverywhere,
];
