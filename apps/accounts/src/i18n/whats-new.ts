import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import signIn from "../../guide/images/sign-in.webp";

/** What changed in Accounts, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See how much room you have",
        text: "Your room in every app, on the first page, shows what your links and your drive in Transfert take, and how much is left. If you connected your Google Drive, it is there too.",
      },
      fr: {
        title: "Voyez la place qu'il vous reste",
        text: "Votre place dans chaque app, sur la première page, montre ce que prennent vos liens et votre drive dans Transfert, et ce qu'il reste. Si vous avez connecté votre Google Drive, il y est aussi.",
      },
      ja: {
        title: "使用量と残りの容量がわかります",
        text: "最初のページから、Transfert のリンクとドライブの使用量と残りの容量を確認できます。Google ドライブを接続していれば、それも表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Choose your handle",
        text: "One name for you in every app. Choose it in your profile. Your public page in Sorties is at this name.",
      },
      fr: {
        title: "Choisissez votre identifiant",
        text: "Un seul nom pour vous dans toutes les apps. Choisissez-le dans votre profil. Votre page publique dans Sorties est à ce nom.",
      },
      ja: {
        title: "ユーザー名を決める",
        text: "すべてのアプリで使う、あなただけの名前です。プロフィールで決められます。Sorties の公開ページのアドレスになります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Shared projects are in Fade now",
        text: "Your projects, their people and your invitations moved to Fade, where the photos are. Old addresses here take you there.",
      },
      fr: {
        title: "Les projets partagés sont maintenant dans Fade",
        text: "Vos projets, leurs membres et vos invitations sont passés dans Fade, là où sont les photos. Les anciennes adresses d'ici vous y mènent.",
      },
      ja: {
        title: "共有プロジェクトは Fade に移りました",
        text: "プロジェクト、メンバー、招待は、写真のある Fade に移りました。ここの以前のアドレスを開くと Fade に移動します。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Notifications by email",
        text: "Turn on By email in the settings, and what the apps tell you also comes to the address of your account. For now it reaches only a few addresses, and says so when it can't reach yours.",
      },
      fr: {
        title: "Les notifications par e-mail",
        text: "Activez Par e-mail dans les réglages, et ce que les apps vous disent arrive aussi à l'adresse de votre compte. Pour l'instant, seules quelques adresses en reçoivent, et le réglage vous dit si la vôtre n'en fait pas partie.",
      },
      ja: {
        title: "メールでの通知",
        text: "設定で「メール」をオンにすると、アプリの通知がアカウントのアドレスにも届きます。今のところ届くアドレスは限られていて、送信できない場合はその場で表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Errors say what helps",
        text: "When something doesn't work, the app tells you why and what you can do, such as sign in again or wait for a connection.",
      },
      fr: {
        title: "Les erreurs disent quoi faire",
        text: "Quand quelque chose ne marche pas, l'app vous dit pourquoi et ce que vous pouvez faire, comme vous reconnecter ou attendre le réseau.",
      },
      ja: {
        title: "エラーのときに何をすればよいか",
        text: "うまくいかないときは、その理由と、ログインし直す、接続を待つなど、できることが表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Let friends find you by your name",
        text: "Turn it on in your profile, and people who plan something can invite you without knowing your address. It's off until you choose it.",
      },
      fr: {
        title: "Laissez vos amis vous trouver par votre nom",
        text: "Activez-le dans votre profil, et ceux qui préparent une sortie peuvent vous inviter sans connaître votre adresse. C'est désactivé tant que vous ne le choisissez pas.",
      },
      ja: {
        title: "名前で見つけてもらう",
        text: "プロフィールでオンにすると、計画を立てる人がメールアドレスを知らなくてもあなたを招待できます。自分で選ぶまではオフです。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Share a project with others",
        text: "Give a project a name and its people, and choose who can add files and who can look. It has a folder in Transfert.",
      },
      fr: {
        title: "Partagez un projet",
        text: "Donnez un nom et des membres à un projet, et choisissez qui peut ajouter des fichiers et qui peut seulement regarder. Il a un dossier dans Transfert.",
      },
      ja: {
        title: "プロジェクトを共有",
        text: "名前とメンバーを決め、ファイルを追加できる人と閲覧だけの人を選べます。Transfert にフォルダーができます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Clear terms, and no recording without your yes",
        text: "The terms and the privacy page are in the settings. Visits are only recorded if you agree, and you can change your mind.",
      },
      fr: {
        title:
          "Des conditions claires, et aucun enregistrement sans votre accord",
        text: "Les conditions et la page de confidentialité sont dans les réglages. Les visites ne sont enregistrées que si vous acceptez, et vous pouvez changer d'avis.",
      },
      ja: {
        title: "わかりやすい規約と、同意のない記録の廃止",
        text: "利用規約とプライバシーのページを設定から読めます。訪問の記録は同意した場合だけで、後から変更できます。",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Signing out really ends the session",
        text: "Signing out, here or on your other devices, now closes the session everywhere it was used.",
      },
      fr: {
        title: "Se déconnecter ferme vraiment la session",
        text: "Se déconnecter, ici ou sur vos autres appareils, ferme maintenant la session partout où elle servait.",
      },
      ja: {
        title: "ログアウトでセッションを確実に終了",
        text: "この端末でもほかの端末でも、ログアウトすると、使われていたすべての場所でセッションが終了します。",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Google opens in the same page",
        text: "Signing in with Google no longer opens a second window, which could stay blank on a phone.",
      },
      fr: {
        title: "Google s'ouvre dans la même page",
        text: "Se connecter avec Google n'ouvre plus de deuxième fenêtre, qui pouvait rester vide sur téléphone.",
      },
      ja: {
        title: "Google ログインを同じページで",
        text: "スマートフォンで白いままになることがあった別ウィンドウを使わなくなりました。",
      },
    },
    picture: {
      src: signIn,
      alt: {
        en: "The page to sign in, with a button for Google",
        fr: "La page de connexion, avec un bouton pour Google",
        ja: "Google のボタンがあるログインページ",
      },
    },
  },
  ...everywhere,
];
