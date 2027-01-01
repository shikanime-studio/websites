import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import chooseFiles from "../../guide/images/choose-files.webp";
import received from "../../guide/images/received.webp";
import sayMore from "../../guide/images/say-more.webp";
import boites from "../../whats-new/images/boites.webp";
import emails from "../../whats-new/images/emails.webp";

/** What changed in Transfert, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Send files to a handle or an email address",
        text: "In Send it to, write the handle that someone chose in Accounts, or an email address, and press Add for each further person. Who has the handle finds your files in the notifications of every app. They don't see your email address, and you don't see theirs.",
      },
      fr: {
        title: "Envoyez des fichiers à un identifiant ou à une adresse e-mail",
        text: "Dans Envoyer à, écrivez l'identifiant que la personne a choisi dans Accounts, ou une adresse e-mail, puis appuyez sur Ajouter pour chaque personne de plus. Qui a cet identifiant trouve vos fichiers dans les notifications de toutes les apps, sans voir votre adresse e-mail, et vous ne voyez pas la sienne.",
      },
      ja: {
        title: "ユーザー名でもメールアドレスでも送れます",
        text: "「送る相手」に、相手が Accounts で決めたユーザー名かメールアドレスを入力します。続けて送る人ごとに「追加」を押してください。ユーザー名で送ると、相手はどのアプリの通知からでもファイルを開けます。お互いのメールアドレスは相手に表示されません。",
      },
    },
    picture: {
      src: emails,
      alt: {
        en: "A handle and an email address that get the link, and a third address in the field",
        fr: "Un identifiant et une adresse e-mail qui reçoivent le lien, et une troisième adresse dans le champ",
        ja: "リンクが届くユーザー名とメールアドレス、入力中の 3 件目のアドレス",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Your drive is now Boites",
        text: "Transfert only sends files now, and Boites keeps them. What you had in your Transfert drive is still in your Google Drive, in the folder Transfert. Add it to Boites to send it from here.",
      },
      fr: {
        title: "Votre drive, c'est maintenant Boites",
        text: "Transfert ne fait plus qu'envoyer des fichiers, et Boites les garde. Ce que vous aviez dans votre drive de Transfert est toujours dans votre Google Drive, dans le dossier Transfert. Ajoutez-le à Boites pour l'envoyer d'ici.",
      },
      ja: {
        title: "ドライブは Boites になりました",
        text: "Transfert はファイルを送るだけになり、保存は Boites が行います。Transfert のドライブにあったものは、Google ドライブの「Transfert」フォルダに残っています。Boites に追加すると、ここから送れます。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Send more than 100 MB from your device",
        text: "Choose your files as always, and press Get a link. Large ones go through your Boites, where they take room until the link ends. The first time, press Connect Boites.",
      },
      fr: {
        title: "Envoyez plus de 100 Mo depuis votre appareil",
        text: "Choisissez vos fichiers comme d'habitude, puis créez un lien. Les plus lourds passent par votre Boites, où ils prennent de la place jusqu'à la fin du lien. La première fois, connectez Boites.",
      },
      ja: {
        title: "端末から 100 MB を超えるファイルを送れます",
        text: "いつものようにファイルを選んでリンクを作るだけです。大きなファイルは Boites を通り、リンクが終わるまで Boites の容量を使います。初回だけ Boites への接続を許可してください。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Send files of any size from Boites",
        text: "Press Choose from Boites and check the files you want, in any folder. The link is ready at once, as nothing is uploaded again. It gives them as they are now, also if you change or delete them later.",
      },
      fr: {
        title: "Envoyez des fichiers de toute taille depuis Boites",
        text: "Appuyez sur Choisir dans Boites et cochez les fichiers voulus, dans n'importe quel dossier. Le lien est prêt aussitôt, car rien n'est envoyé de nouveau. Il les donne tels qu'ils sont maintenant, même si vous les modifiez ou les supprimez ensuite.",
      },
      ja: {
        title: "Boites のファイルなら大きさを気にせず送れます",
        text: "「Boites から選ぶ」を押して、どのフォルダからでも送りたいファイルを選べます。もう一度アップロードしないので、リンクはすぐにできます。あとで変更したり削除したりしても、相手には今の内容が届きます。",
      },
    },
    picture: {
      src: boites,
      alt: {
        en: "Two photos chosen in a folder of Boites, to send with a link",
        fr: "Deux photos choisies dans un dossier de Boites, à envoyer avec un lien",
        ja: "リンクで送るために Boites のフォルダで選んだ 2 枚の写真",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Photos from Fade arrive ready to send",
        text: "Press A Transfert link in Fade's Export, and Transfert opens with the photos and their name in place. Once you have the link, one button takes you back.",
      },
      fr: {
        title: "Les photos de Fade arrivent prêtes à partir",
        text: "Appuyez sur Un lien Transfert dans Fade : Transfert s'ouvre avec les photos et leur nom déjà en place. Une fois le lien prêt, un bouton vous ramène.",
      },
      ja: {
        title: "Fade の写真がそのまま送れます",
        text: "Fade で「Transfert のリンク」を押すと、写真と名前が入った状態で Transfert が開きます。リンクができたら、ボタンひとつで戻れます。",
      },
    },
    picture: {
      src: sayMore,
      alt: {
        en: "Three photos to send, with a name and a message",
        fr: "Trois photos à envoyer, avec un nom et un message",
        ja: "名前とメッセージをつけて送る 3 枚の写真",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See Sony RAW photos on the page",
        text: "Sony RAW files (.ARW) now show their picture before you download them, as Fujifilm ones do.",
      },
      fr: {
        title: "Voyez les RAW de Sony sur la page",
        text: "Les fichiers RAW de Sony (.ARW) montrent maintenant leur image avant le téléchargement, comme ceux de Fujifilm.",
      },
      ja: {
        title: "ソニーの RAW をページで確認",
        text: "ソニーの RAW ファイル（.ARW）も、富士フイルムの RAW と同じように、ダウンロードする前に画像を見られるようになりました。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Transfert says when it is full itself",
        text: "A drive in the studio's storage now holds 1 GB, and everyone's files share 5 GB. Nothing you kept is deleted. For more room, keep your files in your Google Drive.",
      },
      fr: {
        title: "Transfert dit quand il est plein lui-même",
        text: "Un espace dans le stockage du studio contient maintenant 1 Go, et les fichiers de tout le monde partagent 5 Go. Rien de ce que vous avez gardé n'est supprimé. Pour plus de place, gardez vos fichiers dans votre Google Drive.",
      },
      ja: {
        title: "Transfert 自体がいっぱいのときに知らせます",
        text: "スタジオの保存場所のドライブは 1 GB まで、全員のファイルは合わせて 5 GB までになりました。保存済みのファイルは削除されません。もっと必要なときは、Google ドライブに保存してください。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Request files from others",
        text: "Press Request files to make a link where anyone can send you files, without an account. Only you can open them, and the bell tells you when they arrive.",
      },
      fr: {
        title: "Recevez des fichiers des autres",
        text: "Appuyez sur Recevoir des fichiers pour créer un lien où chacun peut vous envoyer des fichiers, sans compte. Vous seul pouvez les ouvrir, et la cloche vous prévient quand ils arrivent.",
      },
      ja: {
        title: "ファイルを送ってもらう",
        text: "アカウントがない人からもファイルを受け取れるリンクを作れます。開けるのは自分だけで、届くとベルでお知らせします。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Email a link",
        text: "Write who gets your files, and Transfert emails them the link. It tells you for each address whether the email was sent, and why not.",
      },
      fr: {
        title: "Envoyez un lien par e-mail",
        text: "Écrivez à qui vont vos fichiers, et Transfert leur envoie le lien par e-mail. Pour chaque adresse, il dit si l'e-mail est parti, ou pourquoi non.",
      },
      ja: {
        title: "リンクをメールで送る",
        text: "送り先のアドレスを入力すると、リンクをメールで届けます。送れたかどうか、送れなかった理由もアドレスごとに表示します。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Say more with a link, and choose when it ends",
        text: "Give a link a name, a message and a password, and let it last 1, 3, 7 or 30 days. All of it can be changed after you sent it. You can also drop files and folders on the page.",
      },
      fr: {
        title: "Un lien en dit plus, et finit quand vous voulez",
        text: "Donnez au lien un nom, un message et un mot de passe, et choisissez s'il dure 1, 3, 7 ou 30 jours. Tout se modifie après l'envoi. Vous pouvez aussi déposer des fichiers et des dossiers sur la page.",
      },
      ja: {
        title: "リンクに名前や期限をつける",
        text: "リンクに名前、メッセージ、パスワードをつけ、期限を 1 日、3 日、7 日、30 日から選べます。送った後でも変更できます。ファイルやフォルダーをページにドロップすることもできます。",
      },
    },
    picture: {
      src: sayMore,
      alt: {
        en: "Three photos to send, with a name and a message",
        fr: "Trois photos à envoyer, avec un nom et un message",
        ja: "名前とメッセージをつけて送る 3 枚の写真",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Your drive no longer stands still",
        text: "Files that you added could stay at “Waiting to be sent” after you loaded the page again. They now go on being sent at once.",
      },
      fr: {
        title: "Votre espace ne se bloque plus",
        text: "Des fichiers ajoutés pouvaient rester à « En attente d'envoi » après un rechargement de la page. Leur envoi reprend maintenant aussitôt.",
      },
      ja: {
        title: "ドライブが止まらなくなりました",
        text: "ページを読み込み直すと、追加したファイルが送信待ちのままになることがありました。これからはすぐに送信が続きます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Your files stay out of search engines",
        text: "Transfert now tells search engines to leave out the files and links you send.",
      },
      fr: {
        title: "Vos fichiers restent hors des moteurs de recherche",
        text: "Les moteurs de recherche ont maintenant pour consigne d'ignorer les fichiers et les liens que vous envoyez.",
      },
      ja: {
        title: "ファイルは検索結果に出ません",
        text: "送ったファイルとリンクを検索結果に載せないよう、Transfert が検索エンジンに伝えます。",
      },
    },
  },
  {
    doneOn: "2026-12-29",
    words: {
      en: {
        title: "Keep your files in your Google Drive",
        text: "Connect your Google Drive in the settings, and your drive in Transfert keeps its files there. The people of your projects can open them without a Google account.",
      },
      fr: {
        title: "Gardez vos fichiers dans votre Google Drive",
        text: "Connectez votre Google Drive dans les réglages, et votre espace dans Transfert y garde ses fichiers. Les membres de vos projets les ouvrent sans compte Google.",
      },
      ja: {
        title: "Google ドライブに保存",
        text: "設定で Google ドライブを接続すると、Transfert のドライブのファイルがそこに保存されます。プロジェクトのメンバーは Google アカウントがなくても開けます。",
      },
    },
  },
  {
    doneOn: "2026-12-29",
    words: {
      en: {
        title: "Use the drive without a connection",
        text: "Add files and folders anywhere: they go to the drive once you're connected. Keep a file on your device to open it offline.",
      },
      fr: {
        title: "Utilisez votre espace sans connexion",
        text: "Ajoutez des fichiers et des dossiers partout : ils partent dès que la connexion revient. Gardez un fichier sur votre appareil pour l'ouvrir hors ligne.",
      },
      ja: {
        title: "オフラインでドライブを使う",
        text: "どこでもファイルやフォルダーを追加でき、接続が戻ると送られます。端末に保存したファイルはオフラインでも開けます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Files wait for a connection",
        text: "If the connection breaks off, your files stay on the page and are sent when it's back. You can close the page in between.",
      },
      fr: {
        title: "Les fichiers attendent la connexion",
        text: "Si la connexion se coupe, vos fichiers restent sur la page et partent à son retour. Vous pouvez fermer la page entre-temps.",
      },
      ja: {
        title: "接続が戻るまでファイルを保持",
        text: "接続が切れても、ファイルはページに残り、戻ると送信されます。その間にページを閉じてもかまいません。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "A folder for each project",
        text: "Share a project with others in Accounts, and Transfert has a folder for it that only its people can open.",
      },
      fr: {
        title: "Un dossier pour chaque projet",
        text: "Partagez un projet dans Accounts, et Transfert lui donne un dossier que seuls ses membres peuvent ouvrir.",
      },
      ja: {
        title: "プロジェクトごとのフォルダー",
        text: "Accounts でプロジェクトを共有すると、そのメンバーだけが開けるフォルダーが Transfert にできます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Know when your files are downloaded",
        text: "The bell tells you the first time someone downloads what you sent.",
      },
      fr: {
        title: "Sachez quand vos fichiers sont téléchargés",
        text: "La cloche vous prévient la première fois que quelqu'un télécharge votre envoi.",
      },
      ja: {
        title: "ダウンロードをお知らせ",
        text: "送ったファイルが初めてダウンロードされると、ベルでお知らせします。",
      },
    },
  },
  {
    doneOn: "2026-12-26",
    words: {
      en: {
        title: "Look before you download",
        text: "Photos, Fujifilm RAW, video, sound, PDF and text open on the page. Download one file, or all of them.",
      },
      fr: {
        title: "Regardez avant de télécharger",
        text: "Photos, RAW Fujifilm, vidéos, sons, PDF et textes s'ouvrent sur la page. Téléchargez un seul fichier, ou tous.",
      },
      ja: {
        title: "ダウンロード前にプレビュー",
        text: "写真、富士フイルムの RAW、動画、音声、PDF、テキストをページで開けます。1 つずつでも、まとめてでもダウンロードできます。",
      },
    },
    picture: {
      src: received,
      alt: {
        en: "What someone gets: three photos and a button to download them",
        fr: "Ce que l'on reçoit : trois photos et un bouton pour les télécharger",
        ja: "受け取る側の画面：3 枚の写真とダウンロードのボタン",
      },
    },
  },
  {
    doneOn: "2026-12-10",
    words: {
      en: {
        title: "Send many files with one link",
        text: "Put up to 50 files behind a link, and stop the link whenever you like.",
      },
      fr: {
        title: "Envoyez plusieurs fichiers avec un seul lien",
        text: "Mettez jusqu'à 50 fichiers derrière un lien, et arrêtez-le quand vous voulez.",
      },
      ja: {
        title: "複数のファイルを 1 つのリンクで",
        text: "1 つのリンクで 50 個までのファイルを送れます。リンクはいつでも止められます。",
      },
    },
    picture: {
      src: chooseFiles,
      alt: {
        en: "The first page of Transfert, with a button to choose files",
        fr: "La première page de Transfert, avec un bouton pour choisir des fichiers",
        ja: "ファイルを選ぶボタンがある Transfert の最初のページ",
      },
    },
  },
  ...everywhere,
];
