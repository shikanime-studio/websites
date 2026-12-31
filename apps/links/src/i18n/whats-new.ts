import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import ownPage from "../../whats-new/images/own-page.webp";
import qrCode from "../../whats-new/images/qr-code.webp";

/** What changed in Links, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Make your own page of links",
        text: "Sign in, press Add a link and paste an address. Your page is at your handle. Its QR code opens it from another phone, and can be saved as a picture.",
      },
      fr: {
        title: "Créez votre page de liens",
        text: "Connectez-vous, appuyez sur Ajouter un lien et collez une adresse. Votre page est à votre identifiant. Son QR code l'ouvre depuis un autre téléphone et s'enregistre en image.",
      },
      ja: {
        title: "自分のリンクページを作れます",
        text: "ログインして「リンクを追加」を押し、アドレスを貼り付けます。ページのアドレスはあなたのユーザー名です。QR コードを見せれば相手のスマホで開け、画像としても保存できます。",
      },
    },
    picture: {
      src: qrCode,
      alt: {
        en: "The QR code of a page, over its address and a key to save it",
        fr: "Le QR code d'une page, au-dessus de son adresse et d'un bouton pour l'enregistrer",
        ja: "ページの QR コード。下にアドレスと保存ボタン",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Show a sortie on your page",
        text: "Paste the link of a sortie, or press Show on my Links page in Sorties. Its date stands beside it, and it leaves your page once it is over.",
      },
      fr: {
        title: "Montrez une sortie sur votre page",
        text: "Collez le lien d'une sortie, ou appuyez sur Montrer sur ma page Links dans Sorties. Sa date s'affiche, et elle quitte votre page une fois terminée.",
      },
      ja: {
        title: "予定をページに載せられます",
        text: "予定のリンクを貼り付けるか、Sorties で「Links のページに載せる」を押します。日付が表示され、終わるとページから消えます。",
      },
    },
    picture: {
      src: ownPage,
      alt: {
        en: "A page with three links, the last one to a picnic in Sorties",
        fr: "Une page avec trois liens, le dernier vers un pique-nique dans Sorties",
        ja: "3 つのリンクがあるページ。最後は Sorties のピクニックの予定",
      },
    },
  },
  ...everywhere,
];
