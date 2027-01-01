import type { Catalogs } from "@shikanime-studio/design/i18n/catalogs";
import { useLocale } from "@astryxdesign/core/i18n";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";

const en = {
  title: "Hakurei, a tactical online RPG in Gensokyo",
  description:
    "The names of the spell cards are going missing. Walk one shared Gensokyo and duel with danmaku, turn by turn. An unofficial Touhou fan game in the making.",
  sections: "Sections",
  "nav.cards": "Cards",
  "nav.duel": "Duel",
  "nav.land": "Gensokyo",
  "nav.story": "Story",
  code: "See the code",

  "gate.lede":
    "An online tactical RPG in one shared Gensokyo, where danmaku is played turn by turn.",
  "gate.state": "In the making, and not out yet.",
  "gate.play": "Play a turn",
  "gate.places": "A place to look at",
  "gate.premise":
    "You keep the records of the Hakurei Shrine. This morning, the spell cards have no names.",

  "cards.title": "A duel begins when a card is called by its name",
  "cards.text":
    "Without the name, it’s just somebody getting hurt. But a name holds once you have written it down. Here is the brush.",
  "cards.write": "Write its name",
  "cards.call": "Call it again",
  "cards.blank": "A card without a name",
  "cards.left": "Four cards lie on the veranda, all of them blank.",
  "cards.some": "It holds. The others are still blank.",
  "cards.all": "All four hold. The rest of Gensokyo is waiting.",
  "card.reimu": "Dream Seal",
  "card.marisa": "Master Spark",
  "card.cirno": "Icicle Fall",
  "card.remilia": "Curse of Vlad Tepes",
  "who.reimu": "Reimu",
  "who.marisa": "Marisa",
  "who.cirno": "Cirno",
  "who.remilia": "Remilia",

  "duel.title": "Danmaku you can think about",
  "duel.text":
    "Remilia has declared a card. It goes off when her turn comes, on whoever stands in the marks. You are Reimu, and this is your turn.",
  "duel.board":
    "The board. The arrow keys move Reimu, and Enter ends the turn.",
  "duel.how": "Click a cell to walk there, or use the arrow keys.",
  "duel.ap": "action points",
  "duel.mp": "steps",
  "duel.cast": "Cast Dream Seal",
  "duel.cost": "3 points",
  "duel.end": "End turn",
  "duel.again": "Try another answer",
  "duel.cracked": "Her card is cracking. Once more and it breaks.",
  "duel.far": "Too far for Dream Seal. Come within four cells of her.",
  "duel.answers": "Four ways to answer",
  "answer.left": "Leave",
  "answer.left.rule": "Walk out of the marks before her turn.",
  "answer.left.said":
    "The card hits the bare floor. Remilia says she missed on purpose.",
  "answer.grazed": "Graze",
  "answer.grazed.rule":
    "Stop right beside the marks. The near miss is worth a point next turn.",
  "answer.grazed.said":
    "Close enough to feel the wind. You start the next turn with a point more.",
  "answer.broken": "Break",
  "answer.broken.rule": "Take a fifth of her health, and the card comes apart.",
  "answer.broken.said":
    "The card comes apart in her hand. Remilia says it was an old one.",
  "answer.hit": "Stay",
  "answer.hit.rule": "Take 17 damage, and keep your place.",
  "answer.hit.said":
    "That’s 17 damage. By the rules nobody is hurt, only annoyed.",
  "duel.note":
    "These are the rules of the game, on a smaller board. In a real duel you play two characters, with cards you chose.",

  "land.title": "One Gensokyo, with everybody in it",
  "land.text":
    "There are no servers to pick. Whoever you pass on the road to the lake is another player. Every picture here comes from the game.",
  "land.scroll": "The land, from the shrine to the river",
  "land.previous": "Back",
  "land.next": "Onward",
  "land.shrine": "Hakurei Shrine",
  "land.shrine.about": "Every journey starts here, and every defeat ends here.",
  "land.village": "Human Village",
  "land.village.about":
    "The only town of humans in Gensokyo. Nobody fights here.",
  "land.forest": "Forest of Magic",
  "land.forest.about":
    "Full of spores that make magicians stronger and everyone else dizzy.",
  "land.lake": "Misty Lake",
  "land.lake.about":
    "At midday the mist is so thick that the far shore is a rumour.",
  "land.mansion": "Scarlet Devil Mansion",
  "land.mansion.about": "Very few windows, and one very important resident.",
  "land.mountain": "Youkai Mountain",
  "land.mountain.about":
    "The tengu patrol it, the kappa tinker in its rivers, and two gods moved in at the top.",
  "land.bamboo": "Bamboo Forest of the Lost",
  "land.bamboo.about":
    "The bamboo grows so fast that yesterday’s path is already gone.",
  "land.netherworld": "Netherworld",
  "land.netherworld.about":
    "The garden of the dead is quiet, polite, and always a little too cold.",
  "land.hell": "Former Hell",
  "land.hell.about":
    "Hell moved out to save money. The oni moved in and opened bars.",
  "land.muenzuka": "Muenzuka",
  "land.muenzuka.about":
    "Red spider lilies grow over the graves of those whom nobody remembers.",

  "story.title": "The shrine’s ledger, so far",
  "story.text":
    "The incidents are new ones, some time after those you may know. Reimu and Marisa do the fighting. You write down what things are called.",
  "story.first": "The Nameless Cards",
  "story.first.about":
    "Names vanish from the cards, and somebody at the mansion is buying up the blank ones.",
  "story.second": "The Borrowed Names",
  "story.second.about":
    "Nobody stole the names. They were signed out, like books from a library.",
  "story.third": "The Night Without an End",
  "story.third.about":
    "The moon has stopped, the feast won’t finish, and Reimu has washed the same bowl nine times.",
  "story.fourth": "Not written yet",
  "story.fourth.about":
    "A newspaper has landed on the veranda. It’s dated tomorrow.",

  "terms.title": "Agreed before every duel",
  "terms.peace": "Nobody dies",
  "terms.peace.about":
    "The loser concedes, and then you talk. Defeat takes nothing you own, and a rematch is always open.",
  "terms.time": "Nobody is rushed",
  "terms.time.about":
    "It never tests your reflexes. Read the pattern, then answer it.",
  "terms.open": "Nothing is hidden",
  "terms.open.about":
    "Point at anybody in a duel to see their health and their cards.",
  "terms.pair": "Two can answer",
  "terms.pair.about": "Bring a friend, and each of you plays one of the pair.",
  "terms.price": "Nothing is for sale",
  "terms.price.about": "No random draws, and no way to pay for an advantage.",
  "terms.new": "Newcomers are welcome",
  "terms.new.about":
    "You don’t need to know Touhou. If you like who you meet here, the original games are waiting.",

  "closing.title": "The gate isn’t open yet",
  "closing.text":
    "There is nothing to download for now. Hakurei is made in the open, so you can read the code, follow it as it grows, or run it yourself.",
  "closing.follow": "Follow it on GitHub",
  "closing.touhou": "Official Touhou news",
  "closing.fan":
    "Hakurei is an unofficial fan work. Touhou Project, its world and its characters are by ZUN and Team Shanghai Alice.",
  "closing.studio": "Made by Shikanime Studio",

  "lost.title": "A page without a name",
  "lost.text": "Nothing answers to this address. Perhaps somebody borrowed it.",
  "lost.home": "Back to the shrine",
};

export type Word = keyof typeof en;

/** The words of the site, in every language. */
export const messages: Catalogs<Word> = {
  en,
  fr: {
    title: "Hakurei, un RPG tactique en ligne à Gensokyo",
    description:
      "Les noms des cartes de sort disparaissent. Parcourez un Gensokyo partagé par tous et livrez des duels de danmaku au tour par tour. Un jeu de fans de Touhou, non officiel, en cours de création.",
    sections: "Sections",
    "nav.cards": "Cartes",
    "nav.duel": "Duel",
    "nav.land": "Gensokyo",
    "nav.story": "Histoire",
    code: "Voir le code",

    "gate.lede":
      "Un RPG tactique en ligne dans un seul Gensokyo partagé, où le danmaku se joue au tour par tour.",
    "gate.state": "En cours de création, pas encore sorti.",
    "gate.play": "Jouer un tour",
    "gate.places": "Un lieu à regarder",
    "gate.premise":
      "Vous tenez les registres du sanctuaire Hakurei. Ce matin, les cartes de sort n’ont plus de nom.",

    "cards.title": "Un duel commence quand on appelle une carte par son nom",
    "cards.text":
      "Sans le nom, il n’y a que quelqu’un qui se fait mal. Mais un nom tient dès que vous l’avez écrit. Voici le pinceau.",
    "cards.write": "Écrire son nom",
    "cards.call": "L’appeler encore",
    "cards.blank": "Une carte sans nom",
    "cards.left": "Quatre cartes sont posées sur la véranda, toutes blanches.",
    "cards.some": "Il tient. Les autres sont encore blanches.",
    "cards.all": "Les quatre tiennent. Le reste de Gensokyo attend.",
    "card.reimu": "Dream Seal",
    "card.marisa": "Master Spark",
    "card.cirno": "Icicle Fall",
    "card.remilia": "Curse of Vlad Tepes",
    "who.reimu": "Reimu",
    "who.marisa": "Marisa",
    "who.cirno": "Cirno",
    "who.remilia": "Remilia",

    "duel.title": "Un danmaku qui laisse le temps de réfléchir",
    "duel.text":
      "Remilia a déclaré une carte. Elle partira à son tour, sur quiconque se tient dans les cases marquées. Vous êtes Reimu, et c’est à vous de jouer.",
    "duel.board":
      "Le plateau. Les flèches déplacent Reimu, et Entrée finit le tour.",
    "duel.how": "Cliquez sur une case pour y aller, ou utilisez les flèches.",
    "duel.ap": "points d’action",
    "duel.mp": "pas",
    "duel.cast": "Lancer Dream Seal",
    "duel.cost": "3 points",
    "duel.end": "Finir le tour",
    "duel.again": "Essayer une autre réponse",
    "duel.cracked": "Sa carte se fissure. Encore une fois et elle se brise.",
    "duel.far":
      "Trop loin pour Dream Seal. Approchez-vous à quatre cases d’elle.",
    "duel.answers": "Quatre façons de répondre",
    "answer.left": "Partir",
    "answer.left.rule": "Sortez des cases marquées avant son tour.",
    "answer.left.said":
      "La carte frappe le plancher vide. Remilia dit qu’elle a raté exprès.",
    "answer.grazed": "Frôler",
    "answer.grazed.rule":
      "Arrêtez-vous juste à côté des marques. Le frôlement vaut un point au tour suivant.",
    "answer.grazed.said":
      "Assez près pour sentir le souffle. Vous commencez le tour suivant avec un point de plus.",
    "answer.broken": "Briser",
    "answer.broken.rule":
      "Retirez-lui un cinquième de sa santé, et la carte se défait.",
    "answer.broken.said":
      "La carte se défait dans sa main. Remilia dit qu’elle était vieille.",
    "answer.hit": "Rester",
    "answer.hit.rule": "Prenez 17 dégâts, et gardez votre place.",
    "answer.hit.said":
      "Cela fait 17 dégâts. Selon les règles, personne n’est blessé, seulement vexé.",
    "duel.note":
      "Ce sont les règles du jeu, sur un plateau réduit. Dans un vrai duel, vous jouez deux personnages, avec les cartes que vous avez choisies.",

    "land.title": "Un seul Gensokyo, et tout le monde dedans",
    "land.text":
      "Il n’y a pas de serveur à choisir. La personne que vous croisez sur la route du lac joue aussi. Toutes les images viennent du jeu.",
    "land.scroll": "Le pays, du sanctuaire à la rivière",
    "land.previous": "Revenir",
    "land.next": "Avancer",
    "land.shrine": "Sanctuaire Hakurei",
    "land.shrine.about":
      "Chaque voyage commence ici, et chaque défaite s’y termine.",
    "land.village": "Village des humains",
    "land.village.about":
      "La seule ville humaine de Gensokyo. Personne ne s’y bat.",
    "land.forest": "Forêt de la Magie",
    "land.forest.about":
      "Pleine de spores qui renforcent les magiciens et étourdissent tous les autres.",
    "land.lake": "Lac brumeux",
    "land.lake.about":
      "À midi, la brume est si épaisse que l’autre rive est une rumeur.",
    "land.mansion": "Manoir du Démon écarlate",
    "land.mansion.about":
      "Très peu de fenêtres, et une résidente très importante.",
    "land.mountain": "Montagne des Youkai",
    "land.mountain.about":
      "Les tengu y patrouillent, les kappa bricolent dans ses rivières, et deux déesses ont emménagé au sommet.",
    "land.bamboo": "Forêt de bambous des égarés",
    "land.bamboo.about":
      "Le bambou pousse si vite que le chemin d’hier a déjà disparu.",
    "land.netherworld": "Monde des morts",
    "land.netherworld.about":
      "Le jardin des morts est calme, poli, et toujours un peu trop froid.",
    "land.hell": "Ancien Enfer",
    "land.hell.about":
      "L’enfer a déménagé par économie. Les oni ont pris la place et ouvert des bars.",
    "land.muenzuka": "Muenzuka",
    "land.muenzuka.about":
      "Des lycoris rouges poussent sur les tombes de ceux dont personne ne se souvient.",

    "story.title": "Le registre du sanctuaire, jusqu’ici",
    "story.text":
      "Ces incidents sont inédits, et se passent après ceux que vous connaissez peut-être. Reimu et Marisa se battent. Vous, vous écrivez comment les choses s’appellent.",
    "story.first": "Les cartes sans nom",
    "story.first.about":
      "Les noms s’effacent des cartes, et quelqu’un au manoir rachète toutes celles qui sont blanches.",
    "story.second": "Les noms empruntés",
    "story.second.about":
      "Personne n’a volé les noms. On les a empruntés, comme des livres à la bibliothèque.",
    "story.third": "La nuit sans fin",
    "story.third.about":
      "La lune s’est arrêtée, le festin ne finit pas, et Reimu a lavé neuf fois le même bol.",
    "story.fourth": "Pas encore écrit",
    "story.fourth.about":
      "Un journal est tombé sur la véranda. Il est daté de demain.",

    "terms.title": "Convenu avant chaque duel",
    "terms.peace": "Personne ne meurt",
    "terms.peace.about":
      "Qui perd l’admet, puis on discute. La défaite ne vous prend rien, et la revanche est toujours possible.",
    "terms.time": "Personne ne vous presse",
    "terms.time.about":
      "Vos réflexes ne sont jamais mis à l’épreuve. Lisez le motif, puis répondez.",
    "terms.open": "Rien n’est caché",
    "terms.open.about":
      "Pointez n’importe qui dans un duel pour voir sa santé et ses cartes.",
    "terms.pair": "On peut répondre à deux",
    "terms.pair.about":
      "Invitez quelqu’un, et chacun joue un des deux personnages.",
    "terms.price": "Rien n’est à vendre",
    "terms.price.about":
      "Aucun tirage au sort, et aucun moyen de payer pour un avantage.",
    "terms.new": "On peut arriver sans rien savoir",
    "terms.new.about":
      "Inutile de connaître Touhou. Si les gens d’ici vous plaisent, les jeux d’origine vous attendent.",

    "closing.title": "La porte n’est pas encore ouverte",
    "closing.text":
      "Il n’y a rien à télécharger pour l’instant. Hakurei se fait au grand jour : vous pouvez lire le code, le suivre, ou le lancer vous-même.",
    "closing.follow": "Le suivre sur GitHub",
    "closing.touhou": "Actualités officielles de Touhou",
    "closing.fan":
      "Hakurei est une œuvre de fans non officielle. Touhou Project, son univers et ses personnages sont de ZUN et Team Shanghai Alice.",
    "closing.studio": "Fait par Shikanime Studio",

    "lost.title": "Une page sans nom",
    "lost.text":
      "Rien ne répond à cette adresse. Quelqu’un l’a peut-être empruntée.",
    "lost.home": "Retour au sanctuaire",
  },
  ja: {
    title: "Hakurei | 幻想郷のオンラインタクティクス RPG",
    description:
      "スペルカードの名前が消えていく。みんなで一つの幻想郷を歩き、ターン制の弾幕で決闘する、制作中の東方 Project 二次創作ゲームです。",
    sections: "セクション",
    "nav.cards": "カード",
    "nav.duel": "決闘",
    "nav.land": "幻想郷",
    "nav.story": "物語",
    code: "コードを見る",

    "gate.lede":
      "みんなで一つの幻想郷を歩く、オンラインタクティクス RPG。弾幕はターン制で。",
    "gate.state": "制作中です。まだ公開していません。",
    "gate.play": "1 ターン遊ぶ",
    "gate.places": "ながめる場所",
    "gate.premise":
      "あなたは博麗神社の記録係。今朝、スペルカードから名前が消えていた。",

    "cards.title": "名前を呼べば、決闘が始まる",
    "cards.text":
      "名前がなければ、ただ誰かが痛い思いをするだけ。けれど、書き留めた名前は消えません。筆をどうぞ。",
    "cards.write": "名前を書く",
    "cards.call": "もう一度呼ぶ",
    "cards.blank": "名前のないカード",
    "cards.left": "縁側にカードが四枚。どれも白紙です。",
    "cards.some": "名前が戻りました。残りはまだ白紙です。",
    "cards.all": "四枚とも戻りました。幻想郷の残りも待っています。",
    "card.reimu": "夢想封印",
    // A name may only break where its second word starts.
    "card.marisa": "マスター\u{200B}スパーク",
    "card.cirno": "アイシクル\u{200B}フォール",
    "card.remilia": "ブラド・ツェペシュの呪い",
    "who.reimu": "霊夢",
    "who.marisa": "魔理沙",
    "who.cirno": "チルノ",
    "who.remilia": "レミリア",

    "duel.title": "じっくり考える弾幕",
    "duel.text":
      "レミリアがカードを宣言しました。彼女の番が来ると、印のついたマスにいる者に当たります。あなたは霊夢。いまはあなたの番です。",
    "duel.board": "盤面。矢印キーで霊夢が動き、Enter でターンを終えます。",
    "duel.how": "マスをクリックするか、矢印キーで動きます。",
    "duel.ap": "行動力",
    "duel.mp": "歩",
    "duel.cast": "夢想封印を使う",
    "duel.cost": "行動力 3",
    "duel.end": "ターンを終える",
    "duel.again": "別の答えを試す",
    "duel.cracked": "カードにひびが入りました。もう一度で壊れます。",
    "duel.far": "夢想封印が届きません。4 マス以内に近づいてください。",
    "duel.answers": "答え方は四つ",
    "answer.left": "離れる",
    "answer.left.rule": "彼女の番が来る前に、印の外へ出る。",
    "answer.left.said":
      "カードは誰もいない床に当たりました。レミリアいわく、わざと外したそうです。",
    "answer.grazed": "かすめる",
    "answer.grazed.rule":
      "印のすぐ隣で止まる。グレイズすると、次のターンの行動力が 1 増えます。",
    "answer.grazed.said":
      "風を感じるほどの近さ。次のターンは行動力が 1 多く始まります。",
    "answer.broken": "壊す",
    "answer.broken.rule": "体力の五分の一を削ると、カードは崩れます。",
    "answer.broken.said":
      "カードは彼女の手の中で崩れました。古いカードだったそうです。",
    "answer.hit": "動かない",
    "answer.hit.rule": "17 ダメージを受けて、その場に残る。",
    "answer.hit.said":
      "17 ダメージ。決まりにより、誰も怪我はしません。腹が立つだけです。",
    "duel.note":
      "ルールはゲームのまま、盤面だけ小さくしました。本当の決闘では、自分で選んだカードで二人を動かします。",

    "land.title": "幻想郷は一つ。みんなそこにいる",
    "land.text":
      "サーバーを選ぶ必要はありません。湖への道ですれ違うのは、ほかのプレイヤーです。画像はすべてゲームのものです。",
    "land.scroll": "神社から川までの絵巻",
    "land.previous": "戻る",
    "land.next": "進む",
    "land.shrine": "博麗神社",
    "land.shrine.about": "旅はここから始まり、負けるとここに戻ります。",
    "land.village": "人間の里",
    "land.village.about":
      "幻想郷でただ一つの人間の町。ここでは誰も戦いません。",
    "land.forest": "魔法の森",
    "land.forest.about":
      "胞子が漂い、魔法使いは強くなり、ほかの人は目を回します。",
    "land.lake": "霧の湖",
    "land.lake.about": "昼は霧が深く、向こう岸はうわさでしかありません。",
    "land.mansion": "紅魔館",
    "land.mansion.about": "窓はとても少なく、住人はとても偉い。",
    "land.mountain": "妖怪の山",
    "land.mountain.about":
      "天狗が見回り、河童が川で機械をいじり、頂上には神様が二柱越してきました。",
    "land.bamboo": "迷いの竹林",
    "land.bamboo.about": "竹の伸びが早く、昨日の道はもうありません。",
    "land.netherworld": "冥界",
    "land.netherworld.about": "死者の庭は静かで礼儀正しく、いつも少し寒い。",
    "land.hell": "旧地獄",
    "land.hell.about": "地獄は経費削減で引っ越し、鬼が入って酒場を開きました。",
    "land.muenzuka": "無縁塚",
    "land.muenzuka.about": "誰にも覚えられていない人の墓に、彼岸花が咲きます。",

    "story.title": "神社の記録、これまで",
    "story.text":
      "おなじみの異変より少しあとの、新しい異変です。戦うのは霊夢と魔理沙。あなたは、ものの名前を書き留めます。",
    "story.first": "名無しのカード",
    "story.first.about":
      "カードから名前が消え、館の誰かが白紙のカードを買い集めています。",
    "story.second": "借りられた名前",
    "story.second.about":
      "名前は盗まれたのではありません。図書館の本のように、貸し出されていました。",
    "story.third": "終わらない夜",
    "story.third.about":
      "月は止まり、宴会は終わらず、霊夢は同じ茶碗を九回洗いました。",
    "story.fourth": "まだ書かれていない",
    "story.fourth.about": "縁側に新聞が落ちています。日付は明日です。",

    "terms.title": "決闘の前の約束",
    "terms.peace": "誰も死なない",
    "terms.peace.about":
      "負けたほうが認めて、あとは話すだけ。負けても何も失わず、いつでも再戦できます。",
    "terms.time": "誰も急かさない",
    "terms.time.about": "反射神経は試しません。弾幕を読んでから答えます。",
    "terms.open": "何も隠さない",
    "terms.open.about": "決闘では、誰の体力もカードも見られます。",
    "terms.pair": "二人で答えてもいい",
    "terms.pair.about": "友だちを誘えば、二人の片方ずつを動かせます。",
    "terms.price": "何も売っていない",
    "terms.price.about": "ガチャはなく、お金で有利になることもありません。",
    "terms.new": "初めてでも歓迎",
    "terms.new.about":
      "東方を知らなくても大丈夫。ここで会った誰かが気に入ったら、原作が待っています。",

    "closing.title": "門はまだ開いていません",
    "closing.text":
      "いまはダウンロードできるものはありません。Hakurei は公開の場で作っています。コードを読むことも、成長を追うことも、自分で動かすこともできます。",
    "closing.follow": "GitHub で追いかける",
    "closing.touhou": "東方 Project 公式ニュース",
    "closing.fan":
      "Hakurei は非公式の二次創作です。東方 Project の世界と登場人物は、ZUN 氏と上海アリス幻樂団によるものです。",
    "closing.studio": "制作 Shikanime Studio",

    "lost.title": "名前のないページ",
    "lost.text":
      "この場所に答えるものはありません。誰かが借りていったのかもしれません。",
    "lost.home": "神社に戻る",
  },
};

/** The words in the language of the page. */
export const useWords = () =>
  messages[languageOf(useLocale()) ?? defaultLanguage];
