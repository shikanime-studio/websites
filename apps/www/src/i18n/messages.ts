import type { Catalogs } from "@shikanime-studio/design/i18n/catalogs";
import { useLocale } from "@astryxdesign/core/i18n";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";

const en = {
  title: "Shikanime Studio — Apps for photographers, cosplayers and fans",
  description:
    "We are proud dreamers. We make apps for photographers, cosplayers and fans, to make life fun again.",
  sections: "Sections",
  mission: "Mission",
  ecosystem: "Ecosystem",
  contact: "Contact",
  "opening.first": "Let’s make",
  "opening.second": "life fun again",
  "opening.stop": ".",
  "opening.lead":
    "We are proud dreamers, and this is our dream. Our apps help you plan a cosplay shoot, edit the photos, send them to friends, and find artists at your next convention.",
  "mission.kicker": "Our mission",
  "mission.title": "We turn dreams into things you can use",
  "mission.dream": "Our dream",
  "mission.dreamText":
    "Bring the joy back into life, for everyone who loves anime, comics and games.",
  "mission.work": "What we do for it",
  "mission.workText":
    "We make small apps that each do one job well: organise a photoshoot, edit photos, send files, find the artists behind the merch.",
  "mission.people": "Who dreams with us",
  "mission.peopleText":
    "Photographers, cosplayers, artists and fans: people who make things because they love to.",
  "apps.kicker": "What we make",
  "apps.title": "Studio ecosystem",
  "apps.app": "App",
  "apps.for": "For",
  "apps.madeFor": "Made for",
  "apps.address": "Address",
  "apps.open": "Open",
  "contact.title": "Say hello",
  "contact.lead":
    "A question, a dream of your own, or something that broke? Write to us.",
  "contact.careers": "Want to work with us?",
  "contact.careersLink": "See careers on LinkedIn",
  legal: "Legal and privacy",
  "legal.terms": "Terms of use",
  "legal.privacy": "Privacy",
  "legal.notice": "Legal notice",
  "lost.title": "404 • Lost in Animation",
  "lost.kicker": "No signal",
  "lost.heading": "This page went on an anime side quest.",
  "lost.lead": "It promised to be back by episode 12.",
  "lost.home": "Go home",
  "Fade.audience": "Photographers",
  "Fade.description":
    "Open a folder and edit your photos right in the browser. Nothing to install, nothing to upload.",
  "Sorties.audience": "Friends, and whoever goes out with them",
  "Sorties.description":
    "Dinner, a museum, a photoshoot: send one link, and find a date everyone has free.",
  "Reiya.audience": "Fans and makers",
  "Reiya.description":
    "Browse merch, the artists who make it, and the conventions where they sell it.",
  "Transfert.audience": "Anyone with files to send",
  "Transfert.description": "Send files with a link. You choose when it ends.",
  "Boites.audience": "Anyone with files to keep",
  "Boites.description":
    "Your folders and files on every device, in your own Google Drive if you like.",
  "Links.audience": "Anyone with links to share",
  "Links.description":
    "All your links on one page, with your next sorties and a QR code to show.",
  "Accounts.audience": "Everyone who uses our apps",
  "Accounts.description": "One account for all our apps, so you sign in once.",
  "Docs.audience": "The curious",
  "Docs.description": "See how our apps are made, and how to use them.",
};

/** The words of the site, in every language. */
export const messages: Catalogs<keyof typeof en> = {
  en,
  fr: {
    title:
      "Shikanime Studio — Des apps pour les photographes, cosplayeurs et fans",
    description:
      "Nous sommes de fiers rêveurs. Nous créons des apps pour les photographes, les cosplayeurs et les fans, pour redonner du fun à la vie.",
    sections: "Sections",
    mission: "Mission",
    ecosystem: "Écosystème",
    contact: "Contact",
    "opening.first": "Redonnons du fun",
    "opening.second": "à la vie",
    "opening.stop": ".",
    "opening.lead":
      "Nous sommes de fiers rêveurs, et voici notre rêve. Nos apps vous aident à organiser un shooting cosplay, à retoucher les photos, à les envoyer à vos amis et à trouver des artistes à votre prochaine convention.",
    "mission.kicker": "Notre mission",
    "mission.title": "Nous faisons de nos rêves des outils pour vous",
    "mission.dream": "Notre rêve",
    "mission.dreamText":
      "Ramener la joie dans la vie de tous ceux qui aiment les anime, les BD et les jeux.",
    "mission.work": "Ce que nous faisons pour lui",
    "mission.workText":
      "Nous créons de petites apps qui font chacune une seule chose, et bien : organiser un shooting, retoucher des photos, envoyer des fichiers, trouver les artistes derrière le merch.",
    "mission.people": "Qui rêve avec nous",
    "mission.peopleText":
      "Photographes, cosplayeurs, artistes et fans : des gens qui créent parce qu'ils aiment ça.",
    "apps.kicker": "Ce que nous créons",
    "apps.title": "L'écosystème du studio",
    "apps.app": "App",
    "apps.for": "Pour",
    "apps.madeFor": "Pensé pour",
    "apps.address": "Adresse",
    "apps.open": "Ouvrir",
    "contact.title": "Dites bonjour",
    "contact.lead":
      "Une question, un rêve à vous, ou quelque chose de cassé ? Écrivez-nous.",
    "contact.careers": "Envie de travailler avec nous ?",
    "contact.careersLink": "Voir les offres sur LinkedIn",
    legal: "Mentions légales et vie privée",
    "legal.terms": "Conditions d'utilisation",
    "legal.privacy": "Confidentialité",
    "legal.notice": "Mentions légales",
    "lost.title": "404 • Perdu dans l'animation",
    "lost.kicker": "Pas de signal",
    "lost.heading": "Cette page est partie en quête annexe d'anime.",
    "lost.lead": "Elle a promis de revenir avant l'épisode 12.",
    "lost.home": "Retour à l'accueil",
    "Fade.audience": "Les photographes",
    "Fade.description":
      "Ouvrez un dossier et retouchez vos photos dans le navigateur. Rien à installer, rien à téléverser.",
    "Sorties.audience": "Les amis, et ceux qui sortent avec eux",
    "Sorties.description":
      "Un dîner, un musée, un shooting : envoyez un lien, et trouvez une date où tout le monde est libre.",
    "Reiya.audience": "Les fans et les créateurs",
    "Reiya.description":
      "Parcourez le merch, les artistes qui le créent et les conventions où ils le vendent.",
    "Transfert.audience": "Tous ceux qui ont des fichiers à envoyer",
    "Transfert.description":
      "Envoyez des fichiers avec un lien. Vous choisissez quand il expire.",
    "Boites.audience": "Tous ceux qui ont des fichiers à garder",
    "Boites.description":
      "Vos dossiers et vos fichiers sur chaque appareil, dans votre Google Drive si vous voulez.",
    "Links.audience": "Tous ceux qui ont des liens à partager",
    "Links.description":
      "Tous vos liens sur une seule page, avec vos prochaines sorties et un QR code à montrer.",
    "Accounts.audience": "Tous ceux qui utilisent nos apps",
    "Accounts.description":
      "Un seul compte pour toutes nos apps : vous vous connectez une fois.",
    "Docs.audience": "Les curieux",
    "Docs.description":
      "Découvrez comment nos apps sont faites, et comment les utiliser.",
  },
  ja: {
    title:
      "Shikanime Studio — フォトグラファー、コスプレイヤー、ファンのためのアプリ",
    description:
      "私たちは誇り高き夢想家です。フォトグラファー、コスプレイヤー、ファンのためのアプリで、人生をもう一度楽しくします。",
    sections: "セクション",
    mission: "ミッション",
    ecosystem: "エコシステム",
    contact: "お問い合わせ",
    "opening.first": "もう一度、",
    "opening.second": "人生を楽しもう",
    "opening.stop": "。",
    "opening.lead":
      "私たちは誇り高き夢想家です。そしてこれが私たちの夢です。コスプレ撮影の計画、写真の編集、友だちへの送信、次のイベントでのアーティスト探しを、私たちのアプリがお手伝いします。",
    "mission.kicker": "私たちのミッション",
    "mission.title": "夢を、使えるかたちに",
    "mission.dream": "私たちの夢",
    "mission.dreamText":
      "アニメ、マンガ、ゲームを愛するすべての人の毎日に、よろこびを取り戻すこと。",
    "mission.work": "そのためにしていること",
    "mission.workText":
      "ひとつのことをきちんとこなす、小さなアプリを作っています。撮影の計画、写真の編集、ファイルの送信、グッズを作るアーティスト探し。",
    "mission.people": "ともに夢を見る人たち",
    "mission.peopleText":
      "フォトグラファー、コスプレイヤー、アーティスト、ファン。好きだから作る人たちです。",
    "apps.kicker": "私たちが作るもの",
    "apps.title": "スタジオのエコシステム",
    "apps.app": "アプリ",
    "apps.for": "用途",
    "apps.madeFor": "対象",
    "apps.address": "アドレス",
    "apps.open": "開く",
    "contact.title": "ご連絡ください",
    "contact.lead":
      "ご質問、あなたの夢、うまく動かないこと。何でもお寄せください。",
    "contact.careers": "私たちと一緒に働きませんか？",
    "contact.careersLink": "LinkedIn で採用情報を見る",
    legal: "規約とプライバシー",
    "legal.terms": "利用規約",
    "legal.privacy": "プライバシー",
    "legal.notice": "運営者情報",
    "lost.title": "404 • アニメの中で迷子",
    "lost.kicker": "信号なし",
    "lost.heading": "このページはアニメのサブクエストに出かけました。",
    "lost.lead": "第 12 話までには戻ると約束していました。",
    "lost.home": "ホームへ戻る",
    "Fade.audience": "フォトグラファー",
    "Fade.description":
      "フォルダを開いて、ブラウザでそのまま写真を編集できます。インストールもアップロードも不要です。",
    "Sorties.audience": "友だちと出かけるすべての人",
    "Sorties.description":
      "食事、美術館、撮影。リンクをひとつ送って、みんなが空いている日を見つけましょう。",
    "Reiya.audience": "ファンと作り手",
    "Reiya.description":
      "グッズと、それを作るアーティスト、販売されるイベントを見て回れます。",
    "Transfert.audience": "ファイルを送りたいすべての人",
    "Transfert.description":
      "リンクでファイルを送信。いつまで有効かを選べます。",
    "Boites.audience": "ファイルを保管したいすべての人",
    "Boites.description":
      "フォルダとファイルを、どの端末からでも。ご自身の Google ドライブにも保存できます。",
    "Links.audience": "リンクをまとめたいすべての人",
    "Links.description":
      "すべてのリンクと次の予定を 1 ページに。QR コードで見せられます。",
    "Accounts.audience": "私たちのアプリを使うすべての人",
    "Accounts.description":
      "すべてのアプリで使えるひとつのアカウント。ログインは一度だけ。",
    "Docs.audience": "知りたがりの人",
    "Docs.description": "アプリの仕組みと使い方がわかります。",
  },
};

/**
 * The words in the language of the page. The one blank in them is filled where
 * it is shown, so this does without `defineCatalogs`, which brings the reader
 * of ICU messages along.
 */
export const useWords = () =>
  messages[languageOf(useLocale()) ?? defaultLanguage];
