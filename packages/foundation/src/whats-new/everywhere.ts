import type { Change } from "./change";
import again from "./images/again.webp";
import apps from "./images/apps.webp";
import assistant from "./images/assistant.webp";
import boites from "./images/boites.webp";
import loading from "./images/loading.webp";
import look from "./images/look.webp";
import offline from "./images/offline.webp";
import pressed from "./images/pressed.webp";
import reading from "./images/reading.webp";
import searchKey from "./images/search-key.webp";
import searchText from "./images/search-text.webp";
import search from "./images/search.webp";
import settings from "./images/settings.webp";
import toInstall from "./images/to-install.webp";

/** What changed in every app that people sign in to. */
export const everywhere: readonly Change[] = [
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Search inside the guide, not only by name",
        text: "Write any words in the search of an app. It finds them in the guide and shows the sentence they are in. Exporting finds export too. In Transfert, a link is found by its message. In Sorties, an outing is found by who is invited.",
      },
      fr: {
        title: "Cherchez dans le guide, pas seulement par nom",
        text: "Écrivez n'importe quels mots dans la recherche d'une app. Elle les trouve dans le guide et montre la phrase où ils sont. Au pluriel ou au singulier, c'est pareil. Dans Transfert, un lien se trouve par son message. Dans Sorties, une sortie se trouve par ses invités.",
      },
      ja: {
        title: "名前だけでなく、ガイドの本文も検索できます",
        text: "アプリの検索に言葉を入力すると、ガイドの中から見つけて、その文を表示します。Transfert ではメッセージからリンクを、Sorties では招待した人からお出かけを探せます。",
      },
    },
    picture: {
      src: searchText,
      alt: {
        en: "The search of Fade for “skin texture”, with parts of the guide and the sentences where the words are",
        fr: "La recherche de Fade pour «\u00A0skin texture\u00A0», avec des parties du guide et les phrases où sont les mots",
        ja: "Fade で「skin texture」を検索した画面。ガイドの項目と、言葉を含む文が並んでいます",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Lists and cards come all at once",
        text: "What a page shows now waits for its pictures, and comes in one go. Nothing flickers or moves while it loads. What takes longer than a second no longer holds up the rest.",
      },
      fr: {
        title: "Les listes et les cartes arrivent d'un coup",
        text: "Ce qu'une page montre attend maintenant ses images, et arrive en une fois. Plus rien ne clignote ni ne bouge pendant le chargement. Ce qui prend plus d'une seconde ne retient pas le reste.",
      },
      ja: {
        title: "一覧とカードがまとめて表示されます",
        text: "ページの内容は、画像がそろってから一度に表示されるようになりました。読み込み中にちらついたり動いたりしません。1 秒以上かかるものは、ほかの表示を待たせません。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Sign in once for the assistant on your computer",
        text: "With our program on your computer, there is no code to type any more. Ask your assistant about one of the apps, press Allow on the page that opens, and it works in every app. If an app is only open on your phone, your assistant reaches it there.",
      },
      fr: {
        title:
          "Connectez-vous une seule fois pour l'assistant de votre ordinateur",
        text: "Avec notre programme sur votre ordinateur, il n'y a plus de code à saisir. Parlez d'une app à votre assistant, appuyez sur Autoriser dans la page qui s'ouvre, et il fonctionne dans toutes les apps. Si une app n'est ouverte que sur votre téléphone, il la trouve là.",
      },
      ja: {
        title: "パソコンのアシスタントは一度のログインで",
        text: "パソコンのプログラムを使うとき、コードの入力は不要になりました。アシスタントにアプリのことを聞き、開いたページで「許可する」を押すと、すべてのアプリで使えます。スマートフォンでだけ開いているアプリにもつながります。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Search is back at the top",
        text: "On a phone, the key to search is at the top of every app again. The yellow triangle has left that place: what is wrong is now said where it is wrong.",
      },
      fr: {
        title: "La recherche revient en haut",
        text: "Sur téléphone, le bouton de recherche est de nouveau en haut de chaque app. Le triangle jaune n'y est plus : ce qui ne va pas est maintenant dit là où ça ne va pas.",
      },
      ja: {
        title: "検索ボタンが画面上部に戻りました",
        text: "スマートフォンでも、すべてのアプリで検索ボタンが画面の上にあります。黄色い三角はそこからなくなり、問題はその場所に表示されます。",
      },
    },
    picture: {
      src: searchKey,
      alt: {
        en: "The top of Fade on a small screen, with the key to search beside the bell",
        fr: "Le haut de Fade sur un petit écran, avec le bouton de recherche près de la cloche",
        ja: "小さな画面の Fade の上部。ベルの横に検索ボタンがあります",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Choose where notifications come, in any app",
        text: "In the settings of every app, Notifications now has the switches for this device and for email. You no longer have to open Accounts for it. What you choose counts for all apps.",
      },
      fr: {
        title: "Choisissez où arrivent les notifications, dans chaque app",
        text: "Dans les réglages de chaque app, Notifications a maintenant les boutons pour cet appareil et pour l'e-mail. Plus besoin d'ouvrir Accounts. Votre choix vaut pour toutes les apps.",
      },
      ja: {
        title: "通知の届け先をどのアプリでも選べます",
        text: "すべてのアプリの設定の「通知」で、この端末とメールへの通知を切り替えられます。Accounts を開く必要はありません。設定はすべてのアプリに反映されます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Use the apps from Claude, ChatGPT and others",
        text: "Each app has an address for your assistant now, so there is nothing to install. Press Copy address in Settings, under Assistant, add it in Claude or ChatGPT, and sign in. Keep the app open: the assistant works through it, and in Fade it sees your photos as previews.",
      },
      fr: {
        title: "Utilisez les apps depuis Claude, ChatGPT et d'autres",
        text: "Chaque app a maintenant une adresse pour votre assistant : plus rien à installer. Appuyez sur Copier l'adresse dans les réglages, sous Assistant, ajoutez-la dans Claude ou ChatGPT, et connectez-vous. Gardez l'app ouverte : l'assistant passe par elle, et dans Fade il voit vos photos en aperçu.",
      },
      ja: {
        title: "Claude や ChatGPT からアプリを使えます",
        text: "各アプリにアシスタント用のアドレスができ、インストールは不要になりました。設定の「アシスタント」でアドレスをコピーし、Claude や ChatGPT に追加してログインします。アプリは開いたままにしてください。Fade では、写真がプレビューとして見えます。",
      },
    },
    picture: {
      src: assistant,
      alt: {
        en: "The settings of Fade, with the address for an assistant",
        fr: "Les réglages de Fade, avec l'adresse pour un assistant",
        ja: "Fade の設定画面。アシスタント用のアドレスが表示されています",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Try again right where something failed",
        text: "When a part of a page can't be read, it says why and has a key to try again. The rest of the page stays as it is. What needs an account is grey, with the key to sign in beside it.",
      },
      fr: {
        title: "Réessayez là où quelque chose a échoué",
        text: "Quand une partie d'une page ne peut pas être lue, elle dit pourquoi et un bouton permet de réessayer. Le reste de la page ne change pas. Ce qui demande un compte est gris, avec le bouton de connexion à côté.",
      },
      ja: {
        title: "失敗した場所でそのままやり直せます",
        text: "ページの一部を読み込めないときは、その場所に理由とやり直しのボタンが出ます。ページのほかの部分はそのままです。アカウントが必要なものはグレーになり、すぐ横にログインのボタンが出ます。",
      },
    },
    picture: {
      src: again,
      alt: {
        en: "The security page of an account says why it can't show the devices, with a key to try again",
        fr: "La page de sécurité d'un compte dit pourquoi elle ne peut pas montrer les appareils, avec un bouton pour réessayer",
        ja: "アカウントのセキュリティページに、端末を表示できない理由とやり直しのボタンが出ています",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "See what needs a connection",
        text: "When your connection is gone, a short message says so, and only what needs it turns grey. Go on with the rest: nothing you typed is lost, and everything comes back with the connection.",
      },
      fr: {
        title: "Voyez ce qui a besoin d'une connexion",
        text: "Quand la connexion est coupée, un court message l'indique, et seul ce qui en a besoin devient gris. Continuez avec le reste : rien de ce que vous avez écrit n'est perdu, et tout revient avec la connexion.",
      },
      ja: {
        title: "接続が必要なものがわかります",
        text: "接続が切れると短いメッセージでお知らせし、接続が必要なものだけがグレーになります。ほかの操作はそのまま続けられます。入力した内容は消えず、接続が戻るとすべて元どおりになります。",
      },
    },
    picture: {
      src: offline,
      alt: {
        en: "A message says that there is no connection, and that what is greyed needs one",
        fr: "Un message indique qu'il n'y a pas de connexion, et que ce qui est gris en a besoin",
        ja: "接続がなく、グレーのものには接続が必要だというメッセージが出ています",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Sign out of every app at once",
        text: "Press Sign out in any app, and you are signed out of all of them in this browser. Your other devices stay signed in. To begin with, every app needs you to sign in once more.",
      },
      fr: {
        title: "Déconnectez-vous de toutes les apps à la fois",
        text: "Choisissez Se déconnecter dans une app, et vous l'êtes de toutes dans ce navigateur. Vos autres appareils restent connectés. Pour commencer, chaque app vous demande de vous connecter une fois de plus.",
      },
      ja: {
        title: "すべてのアプリから一度にログアウト",
        text: "どのアプリでも「ログアウト」を押すと、このブラウザーのすべてのアプリからログアウトします。ほかの端末はログインしたままです。最初に一度だけ、各アプリでログインし直してください。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "See that your press worked",
        text: "A button that needs a moment turns a ring until it is done. Then it shows a tick, or an exclamation mark if it didn't work, and you read why.",
      },
      fr: {
        title: "Voyez si votre action a réussi",
        text: "Un bouton qui a besoin d'un moment affiche un cercle qui tourne jusqu'à la fin. Il montre ensuite une coche, ou un point d'exclamation en cas d'échec, et vous lisez pourquoi.",
      },
      ja: {
        title: "操作の結果がボタンでわかります",
        text: "時間のかかる操作では、終わるまでボタンの中で輪が回ります。成功するとチェックマーク、失敗すると感嘆符が出て、理由も表示されます。",
      },
    },
    picture: {
      src: pressed,
      alt: {
        en: "A tick in the button that pasted edits on three photos",
        fr: "Une coche dans le bouton qui a collé des retouches sur trois photos",
        ja: "3 枚の写真に編集を貼り付けたボタンに、チェックマークが出ています",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "See which pictures are still loading",
        text: "A ring turns in the place of each picture and each face until it is there. If a picture can't be shown, a small icon says so.",
      },
      fr: {
        title: "Voyez quelles images chargent encore",
        text: "Un cercle tourne à la place de chaque image et de chaque portrait jusqu'à son arrivée. Si une image ne peut pas s'afficher, une petite icône l'indique.",
      },
      ja: {
        title: "読み込み中の画像がひと目でわかります",
        text: "画像や顔写真が表示されるまで、その場所で輪が回ります。表示できない画像には、小さなアイコンが出ます。",
      },
    },
    picture: {
      src: loading,
      alt: {
        en: "Fade's modules, some with their picture and others with a ring in its place",
        fr: "Les modules de Fade, certains avec leur image, d'autres avec un cercle à sa place",
        ja: "Fade のモジュールの一覧。画像が出ているものと、輪が回っているものがあります",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Easier to use for everyone",
        text: "With a keyboard, the first press of Tab now leads past the top bar, straight to the page. Lights stop blinking after two blinks, faint text is stronger, and each page has a title of its own in your browser's tabs.",
      },
      fr: {
        title: "Plus facile à utiliser pour tout le monde",
        text: "Au clavier, le premier appui sur Tab permet maintenant de passer la barre du haut et d'aller droit à la page. Les voyants s'arrêtent après deux clignotements, les textes trop pâles sont plus lisibles, et chaque page a son propre titre dans les onglets du navigateur.",
      },
      ja: {
        title: "だれにでも使いやすく",
        text: "キーボードで最初に Tab を押すと、上のバーを飛ばして本文へ進めます。ランプの点滅は 2 回で止まり、薄かった文字は読みやすくなりました。ブラウザのタブには、ページごとのタイトルが出ます。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Talk with us on Discord",
        text: "Send a question, share an idea or report a fault on our Discord server. The link is on this page, in every app, and takes the place of the feedback form. For your account or your files, write to us by email.",
      },
      fr: {
        title: "Parlez avec nous sur Discord",
        text: "Posez une question, partagez une idée ou signalez un problème sur notre serveur Discord. Le lien est sur cette page, dans chaque app, et remplace le formulaire d'avis. Pour votre compte ou vos fichiers, écrivez-nous par e-mail.",
      },
      ja: {
        title: "Discord で話しましょう",
        text: "質問、アイデア、不具合の報告は、Discord サーバーへどうぞ。リンクはどのアプリでもこのページにあり、ご意見フォームの代わりになります。アカウントやファイルについては、メールでお送りください。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Boites is in the list of apps",
        text: "Press the name of the app at the top to open Boites, where your folders and files are, on every device.",
      },
      fr: {
        title: "Boites est dans la liste des apps",
        text: "Appuyez sur le nom de l'app, en haut, pour ouvrir Boites : vos dossiers et vos fichiers y sont, sur chaque appareil.",
      },
      ja: {
        title: "アプリの一覧に Boites が加わりました",
        text: "画面上のアプリの名前を押すと、Boites を開けます。フォルダとファイルを、どの端末からでも使えます。",
      },
    },
    picture: {
      src: boites,
      alt: {
        en: "The list behind the name of the app, with Boites after Transfert",
        fr: "La liste derrière le nom de l'app, avec Boites après Transfert",
        ja: "アプリの名前から開く一覧。Transfert の次に Boites があります",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Find anything, in every app",
        text: "Press the magnifier at the top, or Ctrl K (⌘ K on a Mac), and type a name: a file, a sortie, a link, a page or a setting. An orange line shows where it is, and Enter takes you there. On a phone, press the name of the app, then Search.",
      },
      fr: {
        title: "Trouvez tout, dans chaque app",
        text: "Appuyez sur la loupe en haut, ou sur Ctrl K (⌘ K sur un Mac), et tapez un nom : un fichier, une sortie, un lien, une page ou un réglage. Un trait orange montre où il se trouve, et Entrée vous y emmène. Sur un téléphone, appuyez sur le nom de l'app, puis sur Rechercher.",
      },
      ja: {
        title: "どのアプリでも、何でも検索",
        text: "画面の上の虫めがね、または Ctrl K（Mac では ⌘ K）を押して、ファイル、お出かけ、リンク、ページ、設定などの名前を入力します。オレンジの線が場所を示し、Enter でそこへ移動します。スマートフォンでは、アプリの名前を押してから「検索」を選びます。",
      },
    },
    picture: {
      src: search,
      alt: {
        en: "The search for notifications, and a line around the key of the settings",
        fr: "La recherche de « notifications », et un trait autour du bouton des réglages",
        ja: "「notifications」の検索と、設定のボタンを囲む線",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Install the app from the app itself",
        text: "When you come back on another day, a small card offers to install the app. Say no once, and it stays away. You can also install it from the settings key at the top, at any time. Both are there in browsers that can do it in one press, such as Chrome.",
      },
      fr: {
        title: "Installer l'app depuis l'app",
        text: "Quand vous revenez un autre jour, une petite carte vous propose d'installer l'app. Refusez une fois, et elle ne revient plus. La touche des réglages, en haut, permet aussi de l'installer à tout moment. Les deux sont là dans les navigateurs qui le font en un geste, comme Chrome.",
      },
      ja: {
        title: "アプリの中からインストール",
        text: "別の日にまた開くと、小さなカードがインストールをご案内します。一度断れば、もう表示されません。画面上の設定キーからも、いつでもインストールできます。どちらも、Chrome など、ワンタップでインストールできるブラウザで表示されます。",
      },
    },
    picture: {
      src: toInstall,
      alt: {
        en: "Fade, with a card at the foot that says Install Fade, a button Install and a cross",
        fr: "Fade, avec en bas une carte qui dit Installer Fade, un bouton Installer et une croix",
        ja: "Fade の画面。下のカードに「Fade をインストール」、インストールのボタン、閉じるボタンがあります",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Fewer icons at the top",
        text: "The theme and the language are now behind one icon, the two sliders. Press it on any page to turn an app dark or light, or to change its language. Your choice counts in every app. Your account is behind your photo, without your name beside it.",
      },
      fr: {
        title: "Moins d'icônes en haut",
        text: "Le thème et la langue sont maintenant derrière une seule icône, les deux curseurs. Appuyez dessus sur n'importe quelle page pour passer en sombre ou en clair, ou pour changer de langue. Votre choix vaut dans toutes les apps. Votre compte est derrière votre photo, sans votre nom à côté.",
      },
      ja: {
        title: "画面の上のアイコンが減りました",
        text: "テーマと言語は、2 本のスライダーのアイコンにまとまりました。どのページからでも、ダークとライトの切り替えや言語の変更ができます。選んだ内容はすべてのアプリで使われます。アカウントは、お名前なしの写真から開きます。",
      },
    },
    picture: {
      src: look,
      alt: {
        en: "What the icon opens: the theme, the language and all settings",
        fr: "Ce que l'icône ouvre : le thème, la langue et tous les réglages",
        ja: "アイコンから開くパネル。テーマ、言語、すべての設定",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Your visits are no longer recorded",
        text: "The question whether Fade, Links and shikanime.studio may record your visit is gone, because none of them does. The choice is gone from Settings too.",
      },
      fr: {
        title: "Vos visites ne sont plus enregistrées",
        text: "Fade, Links et shikanime.studio ne posent plus de question sur l'enregistrement de votre visite, car aucun ne le fait. Le choix a aussi disparu des réglages.",
      },
      ja: {
        title: "操作の記録をやめました",
        text: "Fade、Links、shikanime.studio は操作を記録しなくなったため、記録してよいかをたずねることもありません。設定からもこの項目がなくなりました。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "You see what leaves the app",
        text: "A button or a link with a small arrow opens another app or another site. Rest the mouse on it to read which one.",
      },
      fr: {
        title: "Vous voyez ce qui quitte l'app",
        text: "Un bouton ou un lien avec une petite flèche ouvre une autre app ou un autre site. Laissez la souris dessus pour lire lequel.",
      },
      ja: {
        title: "アプリの外に出るリンクがわかる",
        text: "小さな矢印の付いたボタンやリンクは、別のアプリやサイトを開きます。マウスを合わせると、行き先が表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Read the terms and the privacy page without leaving",
        text: "The terms of use, the privacy page and the legal notice now open inside the app you are in, in your language. You find them in the settings, under Legal and privacy.",
      },
      fr: {
        title: "Lisez les conditions et la confidentialité sans quitter l'app",
        text: "Les conditions d'utilisation, la page de confidentialité et les mentions légales s'ouvrent maintenant dans l'app où vous êtes, dans votre langue. Vous les trouvez dans les réglages, sous Mentions légales et vie privée.",
      },
      ja: {
        title: "規約とプライバシーをアプリの中で読めます",
        text: "利用規約、プライバシー、運営者情報が、お使いのアプリの中で、選んだ言語で開くようになりました。設定の「規約とプライバシー」にあります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Jump to the part of the guide you need",
        text: "Beside each page of the guide is now a list of what is on it. On a phone, press On this page. Docs and the legal pages look the same.",
      },
      fr: {
        title: "Allez droit au passage du guide qu'il vous faut",
        text: "À côté de chaque page du guide se trouve maintenant la liste de ce qu'elle contient. Sur téléphone, appuyez sur Sur cette page. La documentation et les pages légales se présentent de la même façon.",
      },
      ja: {
        title: "ガイドの読みたいところへすぐに",
        text: "ガイドの各ページの横に、そのページの内容の一覧が付きました。スマートフォンでは「このページの内容」を押してください。ドキュメントと規約のページも同じ形です。",
      },
    },
    picture: {
      src: reading,
      alt: {
        en: "A page of the guide, with all pages on the left and its parts on the right",
        fr: "Une page du guide, avec toutes les pages à gauche et ses parties à droite",
        ja: "ガイドのページ。左にすべてのページ、右にそのページの内容",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Pages stay still while they load",
        text: "What you read or are about to press no longer moves when a picture, a list or your name arrives a moment later. When something goes wrong, you read why below the button you pressed.",
      },
      fr: {
        title: "Les pages ne bougent plus pendant qu'elles chargent",
        text: "Ce que vous lisez ou allez toucher reste à sa place quand une image, une liste ou votre nom arrive un instant plus tard. En cas de problème, l'explication s'affiche sous le bouton que vous avez touché.",
      },
      ja: {
        title: "読み込み中もページが動きません",
        text: "画像や一覧、お名前が少し遅れて表示されても、読んでいる文章や押そうとしているボタンの位置は変わりません。うまくいかなかったときは、押したボタンの下に理由が表示されます。",
      },
    },
  },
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
        title: "A refresh keeps your place",
        text: "Refresh a page, and the window or the tab that was open is still there. The back button closes a window before it leaves the page.",
      },
      fr: {
        title: "Actualiser ne vous fait plus perdre votre place",
        text: "Actualisez une page : la fenêtre ou l'onglet qui était ouvert est toujours là. Le bouton retour ferme d'abord la fenêtre, puis quitte la page.",
      },
      ja: {
        title: "再読み込みしても元の場所のまま",
        text: "ページを再読み込みしても、開いていたウィンドウやタブはそのままです。戻るボタンは、ページを離れる前にウィンドウを閉じます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "News, and what comes next",
        text: "This page now has a place of its own beside the guide, with pictures and a short list of what we are making. On a phone, press the name of the app.",
      },
      fr: {
        title: "Les nouveautés, et la suite",
        text: "Cette page a maintenant sa place à côté du guide, avec des images et une courte liste de ce que nous préparons. Sur téléphone, appuyez sur le nom de l'app.",
      },
      ja: {
        title: "新着情報と、これからのこと",
        text: "このページがガイドの横に独立しました。画像と、開発中のものの短い一覧があります。スマートフォンでは、アプリの名前を押してください。",
      },
    },
    picture: {
      src: apps,
      alt: {
        en: "The list behind the name of the app, with Guide and News above the other apps",
        fr: "La liste derrière le nom de l'app, avec le Guide et les Nouveautés au-dessus des autres apps",
        ja: "アプリ名から開く一覧。ほかのアプリの上にガイドと新着情報があります",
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
        text: "Settings are now a list of sections, the same in every app. Open one, and only that is on screen.",
      },
      fr: {
        title: "Des réglages où l'on se retrouve",
        text: "Les réglages sont maintenant une liste de rubriques, la même dans toutes les apps. Ouvrez-en une, et elle seule s'affiche.",
      },
      ja: {
        title: "見つけやすくなった設定",
        text: "設定が項目ごとの一覧になり、どのアプリでも同じ並びになりました。開いた項目だけが表示されます。",
      },
    },
    picture: {
      src: settings,
      alt: {
        en: "The settings, with the list of sections and one of them open",
        fr: "Les réglages, avec la liste des rubriques et l'une d'elles ouverte",
        ja: "項目の一覧と、開いたひとつの項目が見える設定",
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
        text: "Open Guide, at the end of the app's pages, to learn it step by step. The guide itself is only in English for now.",
      },
      fr: {
        title: "Un guide dans chaque app",
        text: "Ouvrez Guide, à la fin des pages de l'app, pour la découvrir pas à pas. Le guide lui-même n'existe qu'en anglais pour le moment.",
      },
      ja: {
        title: "すべてのアプリにガイド",
        text: "アプリのページの最後にある「ガイド」で、使い方を順番に学べます。ガイドの本文は今のところ英語のみです。",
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
