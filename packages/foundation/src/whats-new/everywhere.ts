import type { Change } from "./change";

/** What changed in every app that people sign in to. */
export const everywhere: readonly Change[] = [
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "One assistant for every app",
        text: "An assistant such as Claude can now use every app that is open on your computer, and not only Fade. Connect it in Settings, under Assistant. You choose in each app whether it may only look.",
      },
      fr: {
        title: "Un assistant pour toutes les apps",
        text: "Un assistant comme Claude peut maintenant utiliser toutes les apps ouvertes sur votre ordinateur, et plus seulement Fade. Connectez-le dans les réglages, sous Assistant. Vous choisissez dans chaque app s'il peut seulement regarder.",
      },
      ja: {
        title: "アシスタントをすべてのアプリで",
        text: "Claude などのアシスタントが、Fade だけでなく、パソコンで開いているどのアプリも使えるようになりました。設定の「アシスタント」から接続します。見るだけにするかどうかは、アプリごとに選べます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Theme and language at the top",
        text: "Change them on any page, without opening the settings: the half-filled circle is the theme, and the globe is the language. On a phone, both are behind the key of the settings. The links at the top are now the same on every page. On a phone, the list behind the app's name keeps the guide apart from the other apps.",
      },
      fr: {
        title: "Thème et langue en haut de la page",
        text: "Changez-les sur n'importe quelle page, sans ouvrir les réglages : le cercle à moitié plein pour le thème, le globe pour la langue. Sur téléphone, les deux sont derrière la touche des réglages. Les liens du haut sont maintenant les mêmes sur chaque page. Sur téléphone, la liste derrière le nom de l'app sépare le guide des autres apps.",
      },
      ja: {
        title: "テーマと言語が画面の上に",
        text: "設定を開かなくても、どのページからでも変更できます。半分塗られた丸がテーマ、地球のマークが言語です。スマートフォンでは、どちらも設定のキーの中にあります。上のリンクは、どのページでも同じになりました。スマートフォンでは、アプリ名から開く一覧で、ガイドとほかのアプリが分かれています。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "One warning sign",
        text: "A yellow triangle beside the bell shows when something is wrong. It lists what, and what helps. What can't be used now is greyed, with a label that says why.",
      },
      fr: {
        title: "Un seul signe d'alerte",
        text: "Un triangle jaune près de la cloche apparaît quand quelque chose ne va pas. Il dit quoi, et quoi faire. Ce qui est indisponible est grisé, avec une étiquette qui dit pourquoi.",
      },
      ja: {
        title: "警告をひとつに",
        text: "問題があるときだけ、ベルの横に黄色い三角が出ます。何が起きているか、どうすればよいかを確認できます。今使えないものは灰色になり、理由がラベルで表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Settings you can find your way in",
        text: "Settings are now a list of sections, the same in every app. Open one, and only that is on screen. The guide and what's new are in the list too.",
      },
      fr: {
        title: "Des réglages où l'on se retrouve",
        text: "Les réglages sont maintenant une liste de rubriques, la même dans toutes les apps. Ouvrez-en une, et elle seule s'affiche. Le guide et les nouveautés y sont aussi.",
      },
      ja: {
        title: "見つけやすくなった設定",
        text: "設定が項目ごとの一覧になり、どのアプリでも同じ並びになりました。開いた項目だけが表示されます。ガイドと新着情報も一覧から開けます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Errors reach us by themselves",
        text: "When a page breaks, we learn what kind of error it was, where in our code, and in which browser. Not what you were doing, and not who you are. The privacy page says more.",
      },
      fr: {
        title: "Les erreurs nous parviennent d'elles-mêmes",
        text: "Quand une page casse, nous apprenons le type d'erreur, l'endroit dans notre code et le navigateur. Ni ce que vous faisiez, ni qui vous êtes. La page de confidentialité en dit plus.",
      },
      ja: {
        title: "エラーが自動で届くように",
        text: "ページで不具合が起きると、エラーの種類、コードの中の場所、ブラウザーの種類が私たちに届きます。操作の内容や、どなたであるかは届きません。詳しくはプライバシーのページをご覧ください。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Pages that are easier to read",
        text: "The lines of the grid no longer run behind words and buttons. They stay at the sides of a wide window.",
      },
      fr: {
        title: "Des pages plus faciles à lire",
        text: "Les lignes de la grille ne passent plus derrière les textes et les boutons. Elles restent sur les côtés d'une fenêtre large.",
      },
      ja: {
        title: "読みやすくなったページ",
        text: "文字やボタンの後ろに格子の線が入らなくなりました。線は広いウィンドウの左右にだけ表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Why something doesn't work here",
        text: "When your browser or device can't do something, its button stays in place, greyed. The yellow triangle beside it says why, and what helps.",
      },
      fr: {
        title: "Pourquoi quelque chose ne marche pas ici",
        text: "Quand votre navigateur ou votre appareil ne sait pas faire une chose, son bouton reste en place, grisé. Le triangle jaune à côté dit pourquoi, et ce qui aide.",
      },
      ja: {
        title: "ここで使えない理由がわかる",
        text: "ブラウザーや端末が対応していない機能は、ボタンがグレーで表示されます。横の黄色い三角を押すと、理由と対処方法を読めます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Each app has its own logo",
        text: "The header and the list of apps show the logo of each app, so you see at once where you are.",
      },
      fr: {
        title: "Chaque app a son logo",
        text: "L'en-tête et la liste des apps montrent le logo de chacune. Vous voyez tout de suite où vous êtes.",
      },
      ja: {
        title: "アプリごとのロゴ",
        text: "ヘッダーとアプリの一覧に各アプリのロゴが表示され、どのアプリを開いているかすぐにわかります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "A guide in every app",
        text: "Open Guide, the last of the app's pages, to learn it step by step. What's new is at the end of its list. The guide itself is only in English for now.",
      },
      fr: {
        title: "Un guide dans chaque app",
        text: "Ouvrez Guide, la dernière des pages de l'app, pour la découvrir pas à pas. Les nouveautés sont à la fin de sa liste. Le guide lui-même n'existe qu'en anglais pour le moment.",
      },
      ja: {
        title: "すべてのアプリにガイド",
        text: "アプリの最後のページ「ガイド」で、使い方を順番に学べます。新着情報はその一覧の最後にあります。ガイドの本文は今のところ英語のみです。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Easier on a phone",
        text: "Text is larger, and every button has room for a finger. Links go out through the share sheet of your phone.",
      },
      fr: {
        title: "Plus facile sur téléphone",
        text: "Le texte est plus grand, et chaque bouton laisse la place au doigt. Les liens partent par le menu de partage de votre téléphone.",
      },
      ja: {
        title: "スマートフォンで使いやすく",
        text: "文字が大きくなり、どのボタンも指で押しやすくなりました。リンクはスマートフォンの共有メニューから送れます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Every icon says what it does",
        text: "Rest the mouse on an icon, or reach it with the keyboard, to read its name.",
      },
      fr: {
        title: "Chaque icône dit ce qu'elle fait",
        text: "Laissez la souris sur une icône, ou atteignez-la au clavier, pour lire son nom.",
      },
      ja: {
        title: "アイコンの名前を表示",
        text: "アイコンにマウスを合わせるか、キーボードで選ぶと、名前が表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "One bell for all your apps",
        text: "The bell tells you what happened in every Shikanime Studio app. In the settings, choose which apps may tell you something, and whether your device shows it while no app is open.",
      },
      fr: {
        title: "Une seule cloche pour toutes vos apps",
        text: "La cloche vous dit ce qui s'est passé dans toutes les apps de Shikanime Studio. Dans les réglages, choisissez lesquelles peuvent vous prévenir, et si votre appareil l'affiche quand aucune app n'est ouverte.",
      },
      ja: {
        title: "すべてのアプリの通知がひとつに",
        text: "ベルを開くと、Shikanime Studio のすべてのアプリの通知を見られます。どのアプリから受け取るか、アプリを開いていないときも端末に表示するかは、設定で選べます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Opens without a connection",
        text: "Install the app from the menu of your browser. It opens anywhere, and shows what it last read.",
      },
      fr: {
        title: "S'ouvre sans connexion",
        text: "Installez l'app depuis le menu de votre navigateur. Elle s'ouvre partout, et montre ce qu'elle a lu en dernier.",
      },
      ja: {
        title: "オフラインでも開けます",
        text: "ブラウザのメニューからアプリをインストールできます。どこでも開けて、最後に読み込んだ内容が表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "One language and one theme everywhere",
        text: "Choose the language and a light or dark look in the settings. The other apps follow.",
      },
      fr: {
        title: "Une langue et un thème partout",
        text: "Choisissez la langue et l'affichage clair ou sombre dans les réglages. Les autres apps suivent.",
      },
      ja: {
        title: "言語とテーマを共通に",
        text: "設定で言語と、ライトまたはダークの表示を選ぶと、ほかのアプリにも反映されます。",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Sign in with one tap",
        text: "If you're signed in to your studio account, a small card offers to let you in without leaving the page.",
      },
      fr: {
        title: "Se connecter d'un geste",
        text: "Si vous avez ouvert votre compte du studio, une petite carte vous propose d'entrer sans quitter la page.",
      },
      ja: {
        title: "ワンタップでログイン",
        text: "スタジオのアカウントにログインしていれば、小さなカードから、ページを離れずにログインできます。",
      },
    },
  },
];
