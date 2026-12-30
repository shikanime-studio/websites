import type { Plan } from "@shikanime-studio/foundation/whats-new/plan";
import { plansEverywhere } from "@shikanime-studio/foundation/whats-new/plan-everywhere";

/** What is coming to Fade, in the words of who uses it. */
export const plans: readonly Plan[] = [
  {
    stage: "now",
    words: {
      en: {
        title: "Ask for an edit more simply",
        text: "Say what you want in your own words. Signing in and choosing what answers will be one short step, right from the photo.",
      },
      fr: {
        title: "Demandez une retouche plus simplement",
        text: "Dites ce que vous voulez avec vos mots. Se connecter et choisir qui répond ne sera qu'une courte étape, depuis la photo.",
      },
      ja: {
        title: "もっと簡単に、言葉で編集",
        text: "してほしいことを自分の言葉で伝えられます。ログインとモデル選びは、写真の画面からすぐに済むようになります。",
      },
    },
  },
  {
    stage: "next",
    words: {
      en: {
        title: "Ask for an edit without an account elsewhere",
        text: "When your device can't answer by itself, a free model of the studio will, up to a daily limit, and only if you allow it.",
      },
      fr: {
        title: "Demandez une retouche sans autre compte",
        text: "Quand votre appareil ne peut pas répondre seul, un modèle gratuit du studio le fera, avec une limite par jour, et seulement si vous l'acceptez.",
      },
      ja: {
        title: "ほかのアカウントなしで、言葉で編集",
        text: "端末だけでは答えられないとき、許可した場合に限り、スタジオの無料モデルが 1 日の上限まで代わりに答えます。",
      },
    },
  },
  {
    stage: "next",
    words: {
      en: {
        title: "Plan a photoshoot with your project",
        text: "Say who, where and which looks when you make a project, and the plan stays beside its photos.",
      },
      fr: {
        title: "Préparez un shooting avec votre projet",
        text: "Dites qui, où et quelles tenues en créant un projet, et le plan reste à côté des photos.",
      },
      ja: {
        title: "プロジェクトと一緒に撮影を計画",
        text: "プロジェクトを作るときに、参加者、場所、衣装を決められます。計画は写真のそばに残ります。",
      },
    },
  },
  ...plansEverywhere,
];
