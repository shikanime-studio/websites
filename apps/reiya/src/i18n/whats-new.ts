import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import addMerch from "../../whats-new/images/add-merch.webp";
import convention from "../../whats-new/images/convention.webp";
import merch from "../../whats-new/images/merch.webp";
import planSortie from "../../whats-new/images/plan-sortie.webp";
import yourSorties from "../../whats-new/images/your-sorties.webp";

/** What changed in Reiya, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Artists, add your own merch",
        text: "Press Add your merch on Explore. Show what you make, with pictures, a price, your conventions and a link to your shop. Everyone can report an item.",
      },
      fr: {
        title: "Artistes, ajoutez vos goodies",
        text: "Appuyez sur Ajouter vos goodies dans Explorer. Montrez ce que vous créez, avec des images, un prix, vos conventions et un lien vers votre boutique. Tout le monde peut signaler un article.",
      },
      ja: {
        title: "アーティストが自分のグッズを追加できます",
        text: "「探す」で「グッズを追加」を押すと、画像、価格、出展するイベント、ショップへのリンクを付けて紹介できます。アイテムはだれでも報告できます。",
      },
    },
    picture: {
      src: addMerch,
      alt: {
        en: "A window to add an item, with two pictures, its name and its kind",
        fr: "Une fenêtre pour ajouter un article, avec deux images, son nom et son type",
        ja: "2 枚の画像、名前、種類があるアイテム追加のウィンドウ",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Find merch by kind, convention and series",
        text: "On Explore, choose what you are looking for and leave out what is sold out. Each item and each artist now has a page that you can share.",
      },
      fr: {
        title: "Trouvez des goodies par type, convention et série",
        text: "Dans Explorer, choisissez ce que vous cherchez et masquez ce qui est épuisé. Chaque article et chaque artiste a maintenant une page à partager.",
      },
      ja: {
        title: "種類、イベント、作品からグッズを探せます",
        text: "「探す」で条件を選び、売り切れを除くことができます。グッズとアーティストには、共有できるページができました。",
      },
    },
    picture: {
      src: merch,
      alt: {
        en: "Explore, with kinds of merch and filters above the cards",
        fr: "La page Explorer, avec les types de goodies et les filtres au-dessus des cartes",
        ja: "グッズの種類と絞り込みがカードの上に並ぶ「探す」のページ",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Plan a sortie without leaving Reiya",
        text: "Press Plan a sortie on the page of a convention, and the link to send to your friends is ready there. The days and the place of the convention are filled in.",
      },
      fr: {
        title: "Organisez une sortie sans quitter Reiya",
        text: "Appuyez sur Planifier une sortie sur la page d'une convention : le lien à envoyer à vos amis est prêt sur place. Les jours et le lieu de la convention sont déjà remplis.",
      },
      ja: {
        title: "Reiya の中でお出かけを計画",
        text: "イベントのページで「お出かけを計画」を押すと、友だちに送るリンクがその場でできます。日程と場所は入力済みです。",
      },
    },
    picture: {
      src: planSortie,
      alt: {
        en: "A window over the page of a convention, with the title of a new sortie",
        fr: "Une fenêtre sur la page d'une convention, avec le titre d'une nouvelle sortie",
        ja: "イベントのページの上に開いた、新しい予定のタイトルを入れるウィンドウ",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "No more made-up ratings",
        text: "The stars, review counts, levels and verified marks on the cards were only placeholders. They are gone until there are real ones.",
      },
      fr: {
        title: "Plus de notes inventées",
        text: "Les étoiles, les nombres d'avis, les niveaux et les marques de vérification sur les cartes n'étaient que des exemples. Ils ont disparu, jusqu'à ce qu'il y en ait de vrais.",
      },
      ja: {
        title: "仮の評価をなくしました",
        text: "カードの星、レビュー件数、レベル、認証マークは仮の表示でした。本物の情報がそろうまで、表示しません。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See your sorties to a convention",
        text: "On the page of a convention, press Connect Sorties. You see the day, the place and how many are going, and a press opens the sortie.",
      },
      fr: {
        title: "Retrouvez vos sorties à une convention",
        text: "Sur la page d'une convention, appuyez sur Connecter Sorties. Vous voyez le jour, le lieu et le nombre de personnes, et un appui ouvre la sortie.",
      },
      ja: {
        title: "イベントに行く予定を確認できます",
        text: "イベントのページで「Sorties に接続」を押すと、日付、場所、参加人数が表示されます。予定を押すと Sorties で開きます。",
      },
    },
    picture: {
      src: yourSorties,
      alt: {
        en: "The page of a convention, with two sorties of the reader under it",
        fr: "La page d'une convention, avec deux sorties de la personne qui lit",
        ja: "自分の予定が 2 件表示されたイベントのページ",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "View all shows all",
        text: "On Explore, View all opens everything of that kind: merch, artists, characters or events. You can send the page to someone.",
      },
      fr: {
        title: "Tout voir montre tout",
        text: "Dans Explorer, le lien de chaque rubrique ouvre tout ce qu'elle contient : merch, artistes, personnages ou événements. Vous pouvez envoyer la page à quelqu'un.",
      },
      ja: {
        title: "すべて見られるようになりました",
        text: "「探す」の各項目のリンクから、グッズ、アーティスト、キャラクター、イベントをすべて表示できます。ページを共有することもできます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Many more characters",
        text: "Characters from anime, manga and games now arrive from Wikidata, more every hour. Find one by its name, its Japanese name or its series, and open it to see what it is from.",
      },
      fr: {
        title: "Beaucoup plus de personnages",
        text: "Des personnages d'anime, de manga et de jeux arrivent de Wikidata, chaque heure un peu plus. Trouvez-les par leur nom, leur nom japonais ou leur série, et ouvrez-les pour voir d'où ils viennent.",
      },
      ja: {
        title: "キャラクターが大幅に増えます",
        text: "アニメ、マンガ、ゲームのキャラクターが Wikidata から毎時間追加されます。名前、日本語名、作品名で検索でき、開くと登場作品がわかります。",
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
    doneOn: "2026-12-29",
    words: {
      en: {
        title: "The real price of each piece",
        text: "A piece shows its price in the currency it's sold in. Without a known price, it shows none.",
      },
      fr: {
        title: "Le vrai prix de chaque article",
        text: "Un article affiche son prix dans la monnaie où il est vendu. Sans prix connu, il n'en affiche pas.",
      },
      ja: {
        title: "グッズの実際の価格",
        text: "販売されている通貨で価格が表示されます。価格がわからないものには表示されません。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "A page for each convention",
        text: "See the days, the place, the booths and the merch sold there.",
      },
      fr: {
        title: "Une page pour chaque convention",
        text: "Voyez les jours, le lieu, les stands et les articles qui y sont vendus.",
      },
      ja: {
        title: "イベントごとのページ",
        text: "日程、場所、ブース、販売されるグッズを確認できます。",
      },
    },
    picture: {
      src: convention,
      alt: {
        en: "The page of a convention, with its days and its place",
        fr: "La page d'une convention, avec ses jours et son lieu",
        ja: "日程と場所がのったイベントのページ",
      },
    },
  },
  {
    doneOn: "2026-12-26",
    words: {
      en: {
        title: "A new look",
        text: "Reiya has the look of the studio's other apps. On a phone, its pages are tabs at the foot of the screen, and a piece fills the screen.",
      },
      fr: {
        title: "Un nouveau visage",
        text: "Reiya prend l'allure des autres apps du studio. Sur téléphone, ses pages sont des onglets en bas de l'écran, et un article occupe tout l'écran.",
      },
      ja: {
        title: "新しいデザイン",
        text: "スタジオのほかのアプリと同じデザインになりました。スマートフォンでは、ページが画面下のタブになり、グッズは全画面で表示されます。",
      },
    },
  },
  ...everywhere,
];
