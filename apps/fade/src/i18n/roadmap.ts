import type { Plan } from "@shikanime-studio/foundation/whats-new/plan";
import { plansEverywhere } from "@shikanime-studio/foundation/whats-new/plan-everywhere";

/** What is coming to Fade, in the words of who uses it. */
export const plans: readonly Plan[] = [
  {
    stage: "next",
    words: {
      en: {
        title: "Ask for an edit without an account elsewhere",
        text: "When your device can't answer by itself, the studio's assistant will, free up to a daily limit, and only if you allow it.",
      },
      fr: {
        title: "Demandez une retouche sans autre compte",
        text: "Quand votre appareil ne peut pas répondre seul, l'assistant du studio le fera, gratuitement jusqu'à une limite par jour, et seulement si vous l'acceptez.",
      },
      ja: {
        title: "ほかのアカウントなしで、言葉で編集",
        text: "端末だけでは答えられないとき、許可した場合に限り、スタジオのアシスタントが 1 日の上限まで無料で代わりに答えます。",
      },
    },
  },
  ...plansEverywhere,
];
