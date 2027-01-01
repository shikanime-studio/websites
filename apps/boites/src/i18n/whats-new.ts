import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import files from "../../whats-new/images/files.webp";

/** What changed in Boites, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Large folders open quickly",
        text: "A folder with thousands of files scrolls as smoothly as a small one. A search shows everything that it finds, and no longer stops at 100.",
      },
      fr: {
        title: "Les grands dossiers s'ouvrent vite",
        text: "Un dossier de milliers de fichiers défile aussi bien qu'un petit. Une recherche montre tout ce qu'elle trouve, et ne s'arrête plus à 100.",
      },
      ja: {
        title: "大きなフォルダもすばやく開きます",
        text: "何千ものファイルがあるフォルダも、小さなフォルダと同じようになめらかにスクロールします。検索は 100 件で止まらず、見つかったものをすべて表示します。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Keep your files in your own Google Drive",
        text: "Connect it in the settings, and new files go to a folder named Boites. Boites reaches only the files that it made there.",
      },
      fr: {
        title: "Conservez vos fichiers dans votre propre Google Drive",
        text: "Connectez-le dans les réglages, et les nouveaux fichiers vont dans un dossier nommé Boites. Boites n'accède qu'aux fichiers qu'il y a créés.",
      },
      ja: {
        title: "ご自身の Google ドライブに保存できます",
        text: "設定で接続すると、新しいファイルは「Boites」フォルダに保存されます。Boites が扱えるのは、Boites が作成したファイルだけです。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Find a file by its name",
        text: "Search all your folders at once, also without a connection. Files can be shown as a list, and Apps says which apps keep files for you.",
      },
      fr: {
        title: "Retrouvez un fichier par son nom",
        text: "Cherchez dans tous vos dossiers à la fois, même sans connexion. Les fichiers peuvent s'afficher en liste, et Applis montre quelles applis gardent des fichiers pour vous.",
      },
      ja: {
        title: "名前でファイルを探せます",
        text: "すべてのフォルダを一度に検索できます。オフラインでも使えます。ファイルはリストでも表示でき、「アプリ」ではファイルを保存しているアプリがわかります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Your files have a home",
        text: "Boites has your folders and files. Add, open, rename and move them, and take back what you deleted for 30 days.",
      },
      fr: {
        title: "Vos fichiers ont leur place",
        text: "Boites contient vos dossiers et vos fichiers. Ajoutez-les, ouvrez-les, renommez-les, déplacez-les, et récupérez pendant 30 jours ce que vous avez supprimé.",
      },
      ja: {
        title: "ファイルの置き場所ができました",
        text: "Boites にはあなたのフォルダとファイルがあります。追加、表示、名前の変更、移動ができ、削除したものは 30 日間元に戻せます。",
      },
    },
    picture: {
      src: files,
      alt: {
        en: "Two folders and three photos in Boites",
        fr: "Deux dossiers et trois photos dans Boites",
        ja: "Boites にある 2 つのフォルダーと 3 枚の写真",
      },
    },
  },
  ...everywhere,
];
