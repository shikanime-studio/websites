import type { Plan } from "./plan";

/** What is coming to every app that people sign in to. */
export const plansEverywhere: readonly Plan[] = [
  {
    stage: "now",
    words: {
      en: {
        title: "All your files in one place",
        text: "Boites will hold what you make and get in every app, in folders that you arrange as you like.",
      },
      fr: {
        title: "Tous vos fichiers au même endroit",
        text: "Boites réunira ce que vous créez et recevez dans chaque app, dans des dossiers rangés comme vous voulez.",
      },
      ja: {
        title: "すべてのファイルをひとつの場所に",
        text: "それぞれのアプリで作ったものや受け取ったものが Boites に集まり、好きなようにフォルダーで整理できます。",
      },
    },
  },
  {
    stage: "next",
    words: {
      en: {
        title: "Keep your files in your own Google Drive",
        text: "Connect it once, and your files stay in your Drive, with the room you already have there.",
      },
      fr: {
        title: "Gardez vos fichiers dans votre Google Drive",
        text: "Connectez-le une fois, et vos fichiers restent dans votre Drive, avec la place que vous y avez déjà.",
      },
      ja: {
        title: "自分の Google ドライブに保存",
        text: "一度つなげば、ファイルは自分のドライブに保存され、いまある容量をそのまま使えます。",
      },
    },
  },
];
