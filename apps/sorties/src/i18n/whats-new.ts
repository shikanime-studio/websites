import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import chooseDate from "../../guide/images/choose-date.webp";
import dateSet from "../../guide/images/date-set.webp";
import join from "../../guide/images/join.webp";
import plan from "../../guide/images/plan.webp";
import files from "../../whats-new/images/files.webp";
import linksPage from "../../whats-new/images/links-page.webp";

/** What changed in Sorties, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "See and save files on the sortie",
        text: "Press See files beside what someone sent. Photos, videos and documents open right there, and you can save one or all of them without going to Transfert.",
      },
      fr: {
        title: "Voyez et enregistrez les fichiers sur la sortie",
        text: "Appuyez sur Voir les fichiers à côté de ce que quelqu'un a envoyé. Photos, vidéos et documents s'ouvrent sur place, et vous pouvez en enregistrer un ou tous sans passer par Transfert.",
      },
      ja: {
        title: "届いたファイルを予定のページで見て保存",
        text: "送られたファイルの横の「ファイルを見る」を押すと、写真や動画、書類をその場で見られます。Transfert を開かずに、1 つずつでも、まとめてでも保存できます。",
      },
    },
    picture: {
      src: files,
      alt: {
        en: "Three photos that someone sent, on the page of a sortie, with Save all under them",
        fr: "Trois photos envoyées, sur la page d'une sortie, avec Tout enregistrer en dessous",
        ja: "予定のページに並んだ 3 枚の写真と、その下の「すべて保存」",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Show a sortie on your Links page",
        text: "On your sortie, press Show on my Links page. Its title and its date appear on your page, where anyone can open it and join. It leaves the page once it is over.",
      },
      fr: {
        title: "Montrez une sortie sur votre page Links",
        text: "Sur votre sortie, appuyez sur Montrer sur ma page Links. Son titre et sa date s'affichent sur votre page, où tout le monde peut l'ouvrir et s'y joindre. Elle quitte la page une fois terminée.",
      },
      ja: {
        title: "予定を Links のページに載せられます",
        text: "自分の予定で「Links のページに載せる」を押すと、タイトルと日付があなたのページに表示され、誰でも開いて参加できます。終わるとページから消えます。",
      },
    },
    picture: {
      src: linksPage,
      alt: {
        en: "The link of a sortie, with Show on my Links page under it",
        fr: "Le lien d'une sortie, avec Montrer sur ma page Links en dessous",
        ja: "予定のリンクと、その下の「Links のページに載せる」",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Know when someone shares where they are",
        text: "Everyone on a sortie gets a notification each time someone begins to share where they are, on any day. Before, it came only once, on the day itself. Notes are gone from sorties, which now fit on a shorter page.",
      },
      fr: {
        title: "Sachez quand quelqu'un partage sa position",
        text: "Tous les participants à une sortie reçoivent une notification chaque fois que quelqu'un commence à partager sa position, quel que soit le jour. Avant, elle ne venait qu'une fois, le jour même. Les notes ont disparu des sorties, dont la page est plus courte.",
      },
      ja: {
        title: "誰かが現在地を共有したら、すぐにわかる",
        text: "誰かが現在地の共有を始めるたびに、日にちに関係なく、予定の参加者全員に通知が届きます。これまでは当日の一度だけでした。予定のメモはなくなり、ページが短くなりました。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Every sortie works the same way",
        text: "Choose a date and a place, see who is coming, find each other on the day, and send files. Everyone on a sortie can now send them. Photoshoots have become sorties like any other, with their people and their photos. Public pages and Edit in Fade are gone.",
      },
      fr: {
        title: "Toutes les sorties fonctionnent pareil",
        text: "Choisissez une date et un lieu, voyez qui vient, retrouvez-vous le jour J et envoyez des fichiers\u00A0: tous les participants peuvent maintenant en envoyer. Les shootings sont devenus des sorties comme les autres, avec leurs participants et leurs photos. Les pages publiques et Retoucher dans Fade ont disparu.",
      },
      ja: {
        title: "どの予定も同じ使い方に",
        text: "日程と場所を決めて、参加者を確かめ、当日に合流し、ファイルを送る。ファイルは参加者全員が送れるようになりました。撮影も、参加者と写真をそのままに、ほかと同じ予定になりました。公開ページと「Fade で編集」はなくなりました。",
      },
    },
    picture: {
      src: dateSet,
      alt: {
        en: "The page of a sortie, with its date and who is coming.",
        fr: "La page d'une sortie, avec sa date et les participants.",
        ja: "日程と参加者が表示された予定のページ。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "A refresh keeps your place",
        text: "Refresh the page of a sortie, and the agenda is still on the same week, with the same form open and what you typed in it. The back button of your phone closes a form before it leaves the page.",
      },
      fr: {
        title: "La page reste où vous en étiez",
        text: "Actualisez la page d'une sortie\u00A0: l'agenda reste sur la même semaine et le même formulaire reste ouvert, avec ce que vous avez écrit. Le bouton retour du téléphone ferme d'abord le formulaire, puis quitte la page.",
      },
      ja: {
        title: "再読み込みしても元の画面のまま",
        text: "予定のページを再読み込みしても、予定表は同じ週のまま、開いていたフォームも入力した内容もそのまま残ります。スマートフォンの戻るボタンは、まずフォームを閉じます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Everything on the page of a sortie",
        text: "Files, notes and finding each other are no longer folded away under More. Each part has an icon, and the agenda comes first when you look for a date.",
      },
      fr: {
        title: "Tout est sur la page de la sortie",
        text: "Les fichiers, les notes et la carte du jour J ne sont plus cachés sous Plus. Chaque partie a son icône, et l'agenda vient en premier quand vous cherchez une date.",
      },
      ja: {
        title: "予定のページにすべてを表示",
        text: "ファイル、メモ、当日の地図は「その他」の中ではなく、ページにそのまま表示されます。項目ごとにアイコンがつき、日程を探すときは予定表が最初に出ます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Press a time on the agenda",
        text: "The agenda is there as soon as you make a sortie. Go to any week, and press a time: that sets the date. To type one instead, open the menu with three dots.",
      },
      fr: {
        title: "Appuyez sur une heure dans l'agenda",
        text: "L'agenda s'affiche dès que vous créez une sortie. Allez à la semaine voulue et appuyez sur une heure\u00A0: la date est fixée. Pour la saisir vous-même, ouvrez le menu à trois points.",
      },
      ja: {
        title: "予定表で時間を押すだけ",
        text: "予定を作るとすぐに予定表が表示されます。好きな週に移動して時間を押すと、日程が決まります。自分で入力するには、三点メニューを開いてください。",
      },
    },
    picture: {
      src: chooseDate,
      alt: {
        en: "A week with its hours, to press one",
        fr: "Une semaine avec ses heures, à choisir d'un geste",
        ja: "時間を押して選べる 1 週間の表",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Know why something did not work",
        text: "When Sorties can't do something, it now says why and what helps: a handle that is taken, a request that was answered already, an invitation that has ended, or a field to correct.",
      },
      fr: {
        title: "Sachez pourquoi quelque chose n'a pas marché",
        text: "Quand Sorties ne peut pas faire quelque chose, l'application dit maintenant pourquoi et quoi faire\u00A0: un identifiant déjà pris, une demande qui a déjà sa réponse, une invitation terminée ou un champ à corriger.",
      },
      ja: {
        title: "うまくいかない理由がわかるように",
        text: "Sorties が操作を行えないとき、その理由と対処を表示します。使用中のハンドル、回答済みのリクエスト、終了した招待、直すべき入力欄などです。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Find each other on a live map",
        text: "On the day, one map shows the place and everyone who shares where they are, as they move. The bell tells the others when someone starts sharing and when they arrive.",
      },
      fr: {
        title: "Retrouvez-vous sur une carte en direct",
        text: "Le jour J, une carte montre le lieu et tous ceux qui partagent leur position, à mesure qu'ils bougent. La cloche prévient les autres quand quelqu'un commence à partager et quand il arrive.",
      },
      ja: {
        title: "ライブ地図で合流",
        text: "当日は、待ち合わせ場所と、現在地を共有している人の動きがひとつの地図に出ます。共有を始めたときと到着したときは、ベルでほかの人に知らせます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Know when a link wasn't copied",
        text: "When your browser refuses to copy a link, Sorties now says so.",
      },
      fr: {
        title: "Sachez quand un lien n'est pas copié",
        text: "Quand votre navigateur refuse de copier un lien, Sorties vous le dit maintenant.",
      },
      ja: {
        title: "リンクをコピーできないときにお知らせ",
        text: "ブラウザーがリンクのコピーを拒んだとき、Sorties がそのことをお知らせします。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "One place for files",
        text: "Photos and files of a sortie are now sent the same way, with Transfert, and are deleted after a week. Photos and folders from before are still on the page.",
      },
      fr: {
        title: "Un seul endroit pour les fichiers",
        text: "Les photos et les fichiers d'une sortie s'envoient maintenant de la même façon, avec Transfert, et sont supprimés après une semaine. Les photos et les dossiers d'avant restent sur la page.",
      },
      ja: {
        title: "ファイルの場所をひとつに",
        text: "おでかけの写真もファイルも、同じように Transfert で送れます。1 週間後に削除されます。以前の写真とフォルダーは、ページに残っています。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "What matters now comes first",
        text: "The page of a sortie follows the moment: the link before anyone has joined, where everyone is on the day, and the photos and files after it.",
      },
      fr: {
        title: "L'essentiel du moment en premier",
        text: "La page d'une sortie suit le moment : le lien tant que personne n'a rejoint, où se trouve chacun le jour même, puis les photos et les fichiers.",
      },
      ja: {
        title: "今必要なものが最初に",
        text: "おでかけのページは時期に合わせて並びます。誰も参加していないうちはリンク、当日はみんなの居場所、終わったあとは写真とファイルが最初に出ます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "A sortie ends by itself",
        text: "Once its day has passed, a sortie is over. There is nothing left to press.",
      },
      fr: {
        title: "Une sortie se termine toute seule",
        text: "Une fois le jour passé, la sortie est terminée. Vous n'avez plus rien à toucher.",
      },
      ja: {
        title: "おでかけは自動で終了",
        text: "その日が過ぎると、おでかけは終了になります。ボタンを押す必要はありません。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Guests see what to do",
        text: "Whoever opens your link first reads who invites them, with one button to join.",
      },
      fr: {
        title: "Vos invités savent quoi faire",
        text: "Qui ouvre votre lien lit d'abord qui l'invite, avec un seul bouton pour rejoindre.",
      },
      ja: {
        title: "招待された人にもわかりやすく",
        text: "リンクを開くと、誰からの招待かが最初に表示され、ボタンひとつで参加できます。",
      },
    },
    picture: {
      src: join,
      alt: {
        en: "A sortie as a guest sees it, with a button to join",
        fr: "Une sortie vue par un invité, avec un bouton pour participer",
        ja: "招待された人の画面。参加するボタンがあります",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Choose the place on a map",
        text: "Tap the place on a map, look for it by name, or just write it down.",
      },
      fr: {
        title: "Choisissez le lieu sur une carte",
        text: "Touchez le lieu sur une carte, cherchez-le par son nom, ou écrivez-le simplement.",
      },
      ja: {
        title: "地図で場所を選ぶ",
        text: "地図をタップするか、名前で検索するか、そのまま入力できます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Invite people by their name",
        text: "Sorties suggests who came along before, and people with a studio account who agreed to be found.",
      },
      fr: {
        title: "Invitez les gens par leur nom",
        text: "Sorties propose ceux qui sont déjà venus, et les personnes avec un compte du studio qui acceptent qu'on les trouve.",
      },
      ja: {
        title: "名前で招待",
        text: "以前一緒に出かけた人と、検索されることに同意したスタジオアカウントの人が候補に表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Go to a convention together",
        text: "Plan a sortie from the page of a convention in Reiya. The days, the place and the booths come along.",
      },
      fr: {
        title: "Allez ensemble à une convention",
        text: "Préparez une sortie depuis la page d'une convention dans Reiya. Les jours, le lieu et les stands suivent.",
      },
      ja: {
        title: "一緒にイベントへ",
        text: "Reiya のイベントページから計画できます。日程、場所、ブースの情報も引き継がれます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "A shared folder for the photos",
        text: "Keep the photos of a sortie in a folder that stays. Open them in Fade, and the finished ones come back to it.",
      },
      fr: {
        title: "Un dossier partagé pour les photos",
        text: "Gardez les photos d'une sortie dans un dossier qui reste. Ouvrez-les dans Fade, et les photos terminées y reviennent.",
      },
      ja: {
        title: "写真の共有フォルダー",
        text: "写真を期限のないフォルダーに保存できます。Fade で開いて編集すると、仕上がった写真が戻ってきます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Send any file to everyone who came",
        text: "Share RAW files, video or a zip on the page of a sortie, sent with Transfert.",
      },
      fr: {
        title: "Envoyez tous types de fichiers aux participants",
        text: "Partagez des RAW, des vidéos ou un zip sur la page d'une sortie, envoyés avec Transfert.",
      },
      ja: {
        title: "参加者にどんなファイルも送れる",
        text: "RAW、動画、zip などを Transfert を通して共有できます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Plan without a connection",
        text: "Plan, change, join or leave in the metro. It's sent when you're back online, and you can take it back until then.",
      },
      fr: {
        title: "Préparez une sortie sans connexion",
        text: "Créez, modifiez, rejoignez ou quittez une sortie dans le métro. Tout part quand la connexion revient, et vous pouvez l'annuler d'ici là.",
      },
      ja: {
        title: "オフラインで計画",
        text: "地下鉄の中でも、作成、変更、参加、退出ができます。接続が戻ると送信され、それまでは取り消せます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Start with one question",
        text: "Say what the sortie is and get its link. The rest can wait, and buttons appear when you need them.",
      },
      fr: {
        title: "Commencez par une seule question",
        text: "Dites ce qu'est la sortie et obtenez son lien. Le reste peut attendre, et les boutons apparaissent quand vous en avez besoin.",
      },
      ja: {
        title: "ひとつの質問から始める",
        text: "何をするかを入力するだけでリンクができます。残りは後からでもよく、ボタンは必要なときに表示されます。",
      },
    },
    picture: {
      src: plan,
      alt: {
        en: "The first page is one question: What are you planning?",
        fr: "La première page est une question : que prévoyez-vous ?",
        ja: "何を計画するかをたずねる最初のページ",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Request a shoot from a photographer",
        text: "Request a shoot on the page of a photographer, and it goes straight to them.",
      },
      fr: {
        title: "Réservez une séance avec un photographe",
        text: "Proposez une séance sur la page d'un photographe, et elle lui arrive directement.",
      },
      ja: {
        title: "カメラマンに撮影を依頼",
        text: "カメラマンのページから撮影を依頼すると、本人に直接届きます。",
      },
    },
  },
  {
    doneOn: "2026-12-26",
    words: {
      en: {
        title: "Hikari is now Sorties",
        text: "Photoshoots are still here, and there is room for dinners, museums and walks with friends.",
      },
      fr: {
        title: "Hikari devient Sorties",
        text: "Les séances photo sont toujours là, avec une place pour les dîners, les musées et les balades entre amis.",
      },
      ja: {
        title: "Hikari は Sorties になりました",
        text: "撮影の計画はこれまでどおり、友だちとの食事や美術館、散歩にも使えます。",
      },
    },
  },
  ...everywhere,
];
