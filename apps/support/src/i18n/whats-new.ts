import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import ticket from "../../whats-new/images/ticket.webp";

/** What changed in Support, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Follow what you wrote to us",
        text: "What you send is now a ticket. Sign in to find it under Your tickets, read our answer and write more.",
      },
      fr: {
        title: "Suivez ce que vous nous écrivez",
        text: "Ce que vous envoyez est maintenant un ticket. Connectez-vous pour le retrouver sous Vos tickets, lire notre réponse et continuer la conversation.",
      },
      ja: {
        title: "送った内容をあとから確認できます",
        text: "送った内容はチケットになります。ログインすると「あなたのチケット」に表示され、返信を読んだり、続きを書いたりできます。",
      },
    },
    picture: {
      src: ticket,
      alt: {
        en: "A ticket about Fade, with a question and the answer of the studio",
        fr: "Un ticket sur Fade, avec une question et la réponse du studio",
        ja: "Fade についてのチケット。質問とスタジオからの返信",
      },
    },
  },
  ...everywhere,
];
