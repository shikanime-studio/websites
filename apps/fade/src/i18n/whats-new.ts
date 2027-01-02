import type { Change } from "@shikanime-studio/foundation/whats-new/change";
import { everywhere } from "@shikanime-studio/foundation/whats-new/everywhere";
import autocrop from "../../guide/images/autocrop.webp";
import cosplay from "../../guide/images/cosplay.webp";
import editing from "../../guide/images/editing.webp";
import exporting from "../../guide/images/export.webp";
import fill from "../../guide/images/fill.webp";
import gradient from "../../guide/images/gradient.webp";
import group from "../../guide/images/group.webp";
import headToHead from "../../guide/images/head-to-head.webp";
import libraryPanels from "../../guide/images/library-panels.webp";
import library from "../../guide/images/library.webp";
import matchBackdrop from "../../guide/images/match-backdrop.webp";
import modulePanel from "../../guide/images/module-question.webp";
import modules from "../../guide/images/modules.webp";
import newProject from "../../guide/images/new-project.webp";
import phone from "../../guide/images/phone.webp";
import pictureEffect from "../../guide/images/picture-effect.webp";
import presetSliders from "../../guide/images/preset-sliders.webp";
import removed from "../../guide/images/removed.webp";
import retouchPeople from "../../guide/images/retouch-people.webp";
import retouchPreset from "../../guide/images/retouch-preset.webp";
import scenes from "../../guide/images/scenes.webp";
import scopes from "../../guide/images/scopes.webp";
import search from "../../guide/images/search.webp";
import several from "../../guide/images/several.webp";
import share from "../../guide/images/share.webp";
import steps from "../../guide/images/steps.webp";
import watch from "../../guide/images/watch.webp";
import watermark from "../../guide/images/watermark.webp";
import askChat from "../../whats-new/images/ask-chat.webp";
import askMakes from "../../whats-new/images/ask-makes.webp";
import askSkills from "../../whats-new/images/ask-skills.webp";
import askTool from "../../whats-new/images/ask-tool.webp";
import boites from "../../whats-new/images/boites.webp";
import changedByAsking from "../../whats-new/images/changed-by-asking.webp";
import drawing from "../../whats-new/images/drawing.webp";
import fileWarnings from "../../whats-new/images/file-warnings.webp";
import gradeOnPhoto from "../../whats-new/images/grade-on-photo.webp";
import gradualEdits from "../../whats-new/images/gradual-edits.webp";
import graphs from "../../whats-new/images/graphs.webp";
import halation from "../../whats-new/images/halation.webp";
import hand from "../../whats-new/images/hand.webp";
import keptModules from "../../whats-new/images/kept-modules.webp";
import keymaps from "../../whats-new/images/keymaps.webp";
import layers from "../../whats-new/images/layers.webp";
import link from "../../whats-new/images/link.webp";
import moduleGuide from "../../whats-new/images/module-guide.webp";
import onePage from "../../whats-new/images/one-page.webp";
import overlays from "../../whats-new/images/overlays.webp";
import ownTones from "../../whats-new/images/own-tones.webp";
import panelWarning from "../../whats-new/images/panel-warning.webp";
import photoDetails from "../../whats-new/images/photo-details.webp";
import sameEverywhere from "../../whats-new/images/same-everywhere.webp";
import sharedByLink from "../../whats-new/images/shared-by-link.webp";
import size from "../../whats-new/images/size.webp";
import smallPictures from "../../whats-new/images/small-pictures.webp";
import sortie from "../../whats-new/images/sortie.webp";
import stepLayouts from "../../whats-new/images/step-layouts.webp";
import troubleshootingModule from "../../whats-new/images/troubleshooting-module.webp";
import troubleshooting from "../../whats-new/images/troubleshooting.webp";
import undo from "../../whats-new/images/undo.webp";
import versionChanges from "../../whats-new/images/version-changes.webp";

/** What changed in Fade, the newest first, in the words of who uses it. */
export const changes: readonly Change[] = [
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Upright walls",
        text: "Walls that lean in because you took the photo from below become upright with one press: Straighten walls, under Lens in Crop. Two sliders do it by hand, also for a wall that you took from the side.",
      },
      fr: {
        title: "Des murs droits",
        text: "Les murs qui penchent parce que la photo est prise d'en bas se redressent d'un geste : Redresser les murs, sous Objectif dans Recadrage. Deux curseurs le font à la main, aussi pour un mur pris de côté.",
      },
      ja: {
        title: "まっすぐな壁",
        text: "見上げて撮って傾いた壁が、ひと押しでまっすぐになります。「切り抜き」の「レンズ」にある「壁をまっすぐに」です。2 本のスライダーで手動でも直せ、横から撮った壁にも使えます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Hands and nails",
        text: "Press Add step, then Retouch people. Smooth hands evens out the skin of bare hands, and Brighten nails cleans up the nails. Fade finds them by itself, on your device.",
      },
      fr: {
        title: "Mains et ongles",
        text: "Appuyez sur Ajouter une étape, puis Retoucher les personnes. Lisser les mains unifie la peau des mains nues, et Éclaircir les ongles nettoie les ongles. Fade les trouve tout seul, sur votre appareil.",
      },
      ja: {
        title: "手と爪",
        text: "「ステップを追加」から「人物をレタッチ」を押します。「手をなめらかに」は素手の肌を整え、「爪を明るく」は爪をきれいにします。Fade がこの端末の中で自動で見つけます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Skin of the body like the face",
        text: "In People, open Skin and eyes and press Match body to face. Necks, arms and hands take the color of each person's own face, also in several chosen photos.",
      },
      fr: {
        title: "La peau du corps comme celle du visage",
        text: "Dans Personnes, ouvrez Peau et yeux et appuyez sur Accorder le corps au visage. Le cou, les bras et les mains prennent la couleur du visage de chaque personne, aussi sur plusieurs photos choisies.",
      },
      ja: {
        title: "体の肌色を顔に合わせる",
        text: "「人物」の「肌と目」で「体の肌色を顔に合わせる」を押します。首、腕、手の色が、それぞれの人の顔の色に近づきます。複数の写真を選んでいれば、まとめて合わせます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Creases, moiré, neck lines and red eyes",
        text: "Press Add step. Under Cosplay, soften creases in clothes and backdrops. It also takes out the false colors of fine fabric. Under Retouch people, soften lines on the neck, and take the red of a flash out of eyes.",
      },
      fr: {
        title: "Plis, moiré, cou et yeux rouges",
        text: "Appuyez sur Ajouter une étape. Dans Cosplay, adoucissez les plis des vêtements et des fonds, et enlevez les fausses couleurs des tissus fins. Dans Retoucher les personnes, adoucissez les plis du cou et corrigez les yeux rouges dus au flash.",
      },
      ja: {
        title: "しわ、モアレ、首のしわ、赤目",
        text: "「ステップを追加」を押します。「コスプレ」では、服や背景のしわをやわらげ、細かい布の偽の色も抑えます。「人物をレタッチ」では、首のしわをやわらげ、フラッシュによる赤目を補正します。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    picture: {
      src: ownTones,
      alt: {
        en: "Four color wheels, one of them called Dusk, over a strip from black to white with a dot for each.",
        fr: "Quatre roues de couleur, dont une nommée Dusk, au-dessus d'une bande du noir au blanc avec un point pour chacune.",
        ja: "4 つのカラーホイール。1 つは Dusk という名前で、下には黒から白への帯とそれぞれの点があります。",
      },
    },
    words: {
      en: {
        title: "Color points of your own",
        text: "Drag the points of any curve where you want them, and add or remove some. Double-click a name, such as Blacks saturation, to change it. In Color tone, press the strip under the wheels to add one for the tones you choose.",
      },
      fr: {
        title: "Vos propres points de couleur",
        text: "Glissez les points de chaque courbe où vous voulez, ajoutez-en ou supprimez-en. Double-cliquez sur un nom, comme celui d'un curseur, pour le changer. Dans Virage partiel, appuyez sur la bande sous les roues pour en ajouter une aux tons de votre choix.",
      },
      ja: {
        title: "自分だけのカラーポイント",
        text: "カーブのポイントを好きな位置に動かし、追加や削除ができます。名前をダブルクリックすると変更できます。カラートーンでは、ホイールの下の帯を押すと、選んだ明るさのホイールを追加できます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    picture: {
      src: gradeOnPhoto,
      alt: {
        en: "A photo whose color is being dragged, with the choice of what that changes over it.",
        fr: "Une photo dont on fait glisser une couleur, avec au-dessus le choix de ce que cela modifie.",
        ja: "写真の色をドラッグしているところ。上に、何を変えるかの選択肢があります。",
      },
    },
    words: {
      en: {
        title: "Drag a color on the photo to change it",
        text: "Press the target over the photo, then press a color and drag: up for more, down for less. Choose whether that changes the tone, the hue, the saturation, the brightness or the color wheels. The cursor shows the color before and now.",
      },
      fr: {
        title: "Faites glisser une couleur de la photo pour la modifier",
        text: "Appuyez sur la cible au-dessus de la photo, puis sur une couleur, et faites glisser : vers le haut pour plus, vers le bas pour moins. Choisissez si cela modifie les tons, la teinte, la saturation, la lumière ou les roues de couleur. Le pointeur montre la couleur avant et maintenant.",
      },
      ja: {
        title: "写真の色をドラッグして調整",
        text: "写真の上の的のアイコンを押し、変えたい色を押したままドラッグします。上で強く、下で弱くなります。トーン、色相、彩度、明るさ、カラーホイールのどれを変えるかを選べます。カーソルに変更前と現在の色が表示されます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    picture: {
      src: moduleGuide,
      alt: {
        en: "The guide open at the page of the curve, with the list of all tools beside it.",
        fr: "Le guide ouvert à la page de la courbe, avec la liste de tous les outils à côté.",
        ja: "ガイドのカーブのページ。横にすべてのツールの一覧があります。",
      },
    },
    words: {
      en: {
        title: "A guide for every tool and module",
        text: "Press the ? beside a tool, a panel or a module, and its page opens. It says what each setting does. Modules that other people made have one too, in the words of who made them.",
      },
      fr: {
        title: "Un guide pour chaque outil et chaque module",
        text: "Appuyez sur le ? à côté d'un outil, d'un panneau ou d'un module, et sa page s'ouvre. Elle dit ce que fait chaque réglage. Les modules faits par d'autres ont aussi la leur, avec les mots de leur auteur.",
      },
      ja: {
        title: "すべてのツールとモジュールにガイド",
        text: "ツール、パネル、モジュールの横の「？」を押すと、説明のページが開きます。設定ごとの働きが分かります。ほかの人が作ったモジュールにも、作者の説明が付いたページがあります。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    picture: {
      src: keptModules,
      alt: {
        en: "Modules that someone added, one synced and two on this device.",
        fr: "Des modules ajoutés, l'un synchronisé et deux sur cet appareil.",
        ja: "追加したモジュール。1 つは同期済みで、2 つはこの端末にあります。",
      },
    },
    words: {
      en: {
        title: "Try a module at once, and sync those you like",
        text: "Press the key beside the switch of a module to add it to your photo as a step. What you add stays on your device. To have an effect, preset, action or panel on your other devices too, turn on Sync with Boites on its page.",
      },
      fr: {
        title: "Essayez un module, et synchronisez ceux qui vous plaisent",
        text: "Appuyez sur la touche à côté de l'interrupteur d'un module pour l'ajouter à votre photo comme étape. Vos ajouts restent sur votre appareil. Pour avoir un effet, un préréglage, une action ou un panneau sur vos autres appareils, activez Synchroniser avec Boites sur sa page.",
      },
      ja: {
        title: "モジュールをすぐに試し、気に入ったものを同期",
        text: "モジュールのスイッチの横のボタンを押すと、写真にステップとして追加されます。追加したものはこの端末に保存されます。効果、プリセット、アクション、パネルをほかの端末でも使うには、そのページで「Boites と同期」をオンにします。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    picture: {
      src: editing,
      alt: {
        en: "A photo with its tools in five groups, and Color open.",
        fr: "Une photo avec ses outils en cinq groupes, Couleur étant ouvert.",
        ja: "5 つのグループに分かれたツールと写真。カラーが開いています。",
      },
    },
    words: {
      en: {
        title: "Fewer tools, in five groups",
        text: "Crop, Color, People, Repair and Effects: the tools are where you look for them, and those that change the same thing are one. A dot shows what you changed. Export has the watermark, Info all about a photo, and the filter the order and the check for blur.",
      },
      fr: {
        title: "Moins d'outils, en cinq groupes",
        text: "Cadrage, Couleur, Personnes, Réparer et Effets : les outils sont là où on les cherche, et ceux qui modifient la même chose n'en font qu'un. Un point montre ce que vous avez changé. Export contient le filigrane, Infos tout sur la photo, et le filtre l'ordre et la recherche du flou.",
      },
      ja: {
        title: "ツールを減らし、5 つのグループに",
        text: "構図、カラー、人物、修復、効果。ツールは探す場所にあり、同じものを変えるツールはひとつになりました。変更したツールには点が付きます。透かしは書き出しに、写真のことは「情報」に、並び順とぼけの確認はフィルターにあります。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Every module has the same switch",
        text: "In Modules, turn on what you want. One that you have not added yet is off, and comes along when you turn it on.",
      },
      fr: {
        title: "Le même interrupteur pour chaque module",
        text: "Dans Modules, activez ce que vous voulez. Un module pas encore ajouté est désactivé, et s'ajoute quand vous l'activez.",
      },
      ja: {
        title: "どのモジュールにも同じスイッチ",
        text: "「モジュール」で使いたいものをオンにするだけです。まだ追加していないモジュールはオフになっていて、オンにすると追加されます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "One way to crop",
        text: "Open Crop, and the frame is on the photo. Beside the shape is the framing: the whole person, to the waist, or the face. It always says how the photo is cropped now, and nothing needs to be started or confirmed.",
      },
      fr: {
        title: "Une seule façon de recadrer",
        text: "Ouvrez Cadrage, et le cadre est sur la photo. À côté du format se trouve le cadrage : la personne entière, jusqu'à la taille ou le visage. Il dit toujours comment la photo est recadrée, sans rien à lancer ni à confirmer.",
      },
      ja: {
        title: "切り抜きをひとつに",
        text: "「構図」を開くと、写真に枠が表示されます。縦横比の横で、全身、腰から上、顔のフレーミングを選べます。今の切り抜きがいつもそのまま表示され、開始や確定の操作はいりません。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Teach the assistant something new",
        text: "Ask it to make a tool that Fade doesn't have, such as one that makes every photo equally bright. Press Keep, and from then on it can use it. Fade asks you before the tool first sees or edits a photo.",
      },
      fr: {
        title: "Apprenez quelque chose à l'assistant",
        text: "Demandez-lui de créer un outil que Fade n'a pas, par exemple pour donner la même luminosité à chaque photo. Gardez-le, et il pourra s'en servir. Fade vous demande votre accord avant que l'outil ne voie ou ne modifie une photo pour la première fois.",
      },
      ja: {
        title: "アシスタントに新しいことを教える",
        text: "どの写真も同じ明るさにする道具など、Fade にないものを作るよう頼めます。「残す」を押すと、それからはアシスタントが使えます。初めて写真を見たり編集したりする前に、Fade が確認します。",
      },
    },
    picture: {
      src: askTool,
      alt: {
        en: "The chat beside a photo, where Fade asks whether the tool Even light may see the photos",
        fr: "La discussion à côté d'une photo, où Fade demande si l'outil Even light peut voir les photos",
        ja: "写真の横のチャットで、道具 Even light に写真を見せるかを Fade が確認している",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Troubleshooting is a module",
        text: "It is off until you need it, and then takes no place. Switch it on in Modules, or press Ctrl K and type its name. It already knows what just went wrong.",
      },
      fr: {
        title: "Dépannage est un module",
        text: "Il est désactivé tant que vous n'en avez pas besoin, et ne prend alors aucune place. Activez-le dans Modules, ou tapez son nom après Ctrl K. Il sait déjà ce qui vient d'échouer.",
      },
      ja: {
        title: "トラブルシューティングがモジュールに",
        text: "必要になるまではオフで、場所も取りません。「モジュール」でオンにするか、Ctrl K を押して名前を入力します。直前に起きた問題もわかります。",
      },
    },
    picture: {
      src: troubleshootingModule,
      alt: {
        en: "Troubleshooting in Modules, with its switch on",
        fr: "Dépannage dans Modules, avec son interrupteur activé",
        ja: "「モジュール」のトラブルシューティング。スイッチがオンになっている",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Undo and redo, and fewer versions",
        text: "Press Ctrl+Z, or Cmd+Z on a Mac, to take back your last move, and add Shift to do it again. The two arrows over the photo do the same on a phone. Versions now gather all you do with one tool, so the list is shorter.",
      },
      fr: {
        title: "Annuler, rétablir, et moins de versions",
        text: "Appuyez sur Ctrl+Z, ou Cmd+Z sur Mac, pour annuler votre dernier geste, et ajoutez Maj pour le rétablir. Sur un téléphone, les deux flèches au-dessus de la photo font de même. Une version réunit maintenant tout ce que vous faites avec un même outil : la liste est plus courte.",
      },
      ja: {
        title: "元に戻す・やり直す、そしてバージョンをすっきりと",
        text: "Ctrl+Z（Mac では Cmd+Z）で直前の操作を元に戻し、Shift を加えるとやり直せます。スマートフォンでは、写真の上にある 2 つの矢印を使います。1 つのツールでの操作は 1 つのバージョンにまとまるので、一覧が短くなりました。",
      },
    },
    picture: {
      src: undo,
      alt: {
        en: "Arrows to undo and redo over an open photo, and three versions on the left, one for each tool",
        fr: "Les flèches pour annuler et rétablir au-dessus d'une photo ouverte, et trois versions à gauche, une par outil",
        ja: "開いた写真の上に「元に戻す」と「やり直す」の矢印。左側にはツールごとのバージョンが 3 つ",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Begin a project with one choice",
        text: "Press New project, and choose a folder, photos or your camera. The project opens at once, called after the folder or the day.",
      },
      fr: {
        title: "Commencez un projet en un seul choix",
        text: "Appuyez sur Nouveau projet, puis choisissez un dossier, des photos ou votre appareil. Le projet s'ouvre aussitôt, avec le nom du dossier ou la date.",
      },
      ja: {
        title: "選ぶだけでプロジェクトを開始",
        text: "「新規プロジェクト」を押して、フォルダー、写真、カメラから選びます。フォルダー名か日付の名前で、すぐに開きます。",
      },
    },
    picture: {
      src: newProject,
      alt: {
        en: "The menu under New project, with the places that photos come from",
        fr: "Le menu sous Nouveau projet, avec les endroits d'où viennent les photos",
        ja: "「新規プロジェクト」の下のメニュー。写真の取り込み元が並んでいます",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Hide all that is drawn over your photo",
        text: "Press Show overlays in the bar over the photo, or Shift+O, and gradients, healed spots and masks are out of the way. Press again to have them back. Your edits stay.",
      },
      fr: {
        title: "Masquez tout ce qui est dessiné sur la photo",
        text: "Appuyez sur Afficher les repères dans la barre sur la photo, ou sur Maj+O, et les dégradés, les retouches et les masques ne gênent plus. Appuyez encore pour les retrouver. Vos modifications restent.",
      },
      ja: {
        title: "写真の上の線や印をまとめて隠す",
        text: "写真の上のバーで「オーバーレイを表示」を押すか、Shift+O を押すと、グラデーションや修復の印、マスクが隠れます。もう一度押すと戻ります。編集はそのままです。",
      },
    },
    picture: {
      src: overlays,
      alt: {
        en: "A photo with a radial gradient and nothing drawn over it, and the button that hides it",
        fr: "Une photo avec un dégradé radial sans rien de dessiné dessus, et le bouton qui le masque",
        ja: "円形グラデーションを使った写真。上には何も描かれておらず、隠すボタンが見える",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Names of buttons show right over them",
        text: "In some browsers, the name of a button in the bar over the photo showed beside the bar. It is where it belongs again.",
      },
      fr: {
        title: "Le nom d'un bouton s'affiche juste au-dessus",
        text: "Dans certains navigateurs, le nom d'un bouton de la barre sur la photo s'affichait à côté de la barre. Il est de nouveau à sa place.",
      },
      ja: {
        title: "ボタンの名前がボタンの真上に出ます",
        text: "一部のブラウザーで、写真の上のバーにあるボタンの名前がずれて表示されていました。正しい位置に戻りました。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "What you see is what you export",
        text: "Pixel sort, grain and sharpening looked stronger in a small window, and stronger still on the small pictures. Now a photo looks the same at any size as in the file you export. The small pictures are sharp too.",
      },
      fr: {
        title: "Ce que vous voyez est ce que vous exportez",
        text: "Le tri de pixels, le grain et la netteté semblaient plus forts dans une petite fenêtre, et plus encore sur les petites images. Une photo a maintenant le même aspect à toutes les tailles que dans le fichier exporté. Les petites images sont nettes, elles aussi.",
      },
      ja: {
        title: "見たままに書き出し",
        text: "ピクセルソート、粒子、シャープは、小さなウィンドウや小さな写真では強く見えていました。これからは、どの大きさでも書き出したファイルと同じ見た目になります。小さな写真もくっきり表示されます。",
      },
    },
    picture: {
      src: sameEverywhere,
      alt: {
        en: "A photo with sorted pixels, and its step with the same look",
        fr: "Une photo aux pixels triés, et son étape avec le même aspect",
        ja: "ピクセルソートをかけた写真と、同じ見た目のステップ",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Work on a photo in two windows",
        text: "Open Fade in two windows, one on each screen. What you change in one shows in the other, and the edits of both are kept.",
      },
      fr: {
        title: "Travailler sur une photo dans deux fenêtres",
        text: "Ouvrez Fade dans deux fenêtres, une par écran. Ce que vous changez dans l'une apparaît dans l'autre, et les modifications des deux sont gardées.",
      },
      ja: {
        title: "2 つのウィンドウで 1 枚の写真を編集",
        text: "Fade を 2 つのウィンドウで開き、画面ごとに並べられます。片方での変更はもう片方にも表示され、両方の編集が残ります。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Say on a map where a photo was taken",
        text: "Under Location in Info, Map opens Google's map. Press it where the photo was taken, or search the place by its name. It goes to all chosen photos at once. Google hears of you only once you open the map, and never gets the photo.",
      },
      fr: {
        title: "Indiquez sur une carte où une photo a été prise",
        text: "Sous Lieu, dans Infos, Carte ouvre la carte de Google. Appuyez là où la photo a été prise, ou cherchez le lieu par son nom. Toutes les photos choisies le reçoivent à la fois. Google n'apprend rien de vous avant que vous ouvriez la carte, et ne reçoit jamais la photo.",
      },
      ja: {
        title: "撮影場所を地図で指定する",
        text: "「情報」の「位置情報」にある「地図」を押すと、Google マップが開きます。撮影した場所を地図で押すか、名前で検索してください。選択中のすべての写真にまとめて書き込まれます。地図を開くまで Google には何も伝わらず、写真が送られることもありません。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Change what your photos say about themselves",
        text: "Info now has the title, description, keywords, author, copyright, date and location of a photo. Press one to change it, for all chosen photos at once. It goes into the photo itself, where other apps find it. For a RAW, it goes in the file beside it. Your exports say it too, but the location only if you choose so under More options.",
      },
      fr: {
        title: "Modifiez ce que vos photos disent d'elles-mêmes",
        text: "Infos contient maintenant le titre, la description, les mots-clés, l'auteur, le copyright, la date et le lieu d'une photo. Appuyez dessus pour les modifier, sur toutes les photos choisies à la fois. Tout est écrit dans la photo elle-même, où d'autres applis le trouvent. Pour un RAW, c'est dans le fichier à côté. Vos exports les reprennent aussi, mais le lieu seulement si vous le choisissez dans Plus d'options.",
      },
      ja: {
        title: "写真のメタデータを書き換える",
        text: "「情報」に、写真のタイトル、説明、キーワード、作成者、著作権、撮影日時、位置情報が表示されるようになりました。押すだけで、選択中のすべての写真をまとめて書き換えられます。写真のファイルの中に書き込まれるので、ほかのアプリでも使えます。RAW では、隣のファイルに保存されます。書き出したファイルにも入りますが、位置情報は「その他のオプション」で選んだときだけです。",
      },
    },
    picture: {
      src: photoDetails,
      alt: {
        en: "A photo with Info beside it: its title, keywords, date, location and author",
        fr: "Une photo avec Infos à côté : son titre, ses mots-clés, sa date, son lieu et son auteur",
        ja: "写真の横に「情報」。タイトル、キーワード、撮影日時、位置情報、作成者が並ぶ",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "New photos come in while you shoot",
        text: "Let the program of your camera save in the folder of a project, and switch on Watch for new photos in Info. Each photo comes in by itself, with the edits of the one before it. It needs Chrome or Edge on a computer.",
      },
      fr: {
        title: "Les nouvelles photos arrivent pendant la séance",
        text: "Laissez le logiciel de votre appareil enregistrer dans le dossier d'un projet, puis activez Guetter les nouvelles photos dans Infos. Chaque photo arrive toute seule, avec les retouches de la précédente. Il faut Chrome ou Edge sur un ordinateur.",
      },
      ja: {
        title: "撮影中に新しい写真が自動で追加",
        text: "カメラのソフトでプロジェクトのフォルダーに保存し、「情報」で「新しい写真を自動で取り込む」をオンにします。写真は、直前の写真と同じ編集で自動で追加されます。パソコンの Chrome か Edge が必要です。",
      },
    },
    picture: {
      src: watch,
      alt: {
        en: "Three photos, and the switch that takes in new ones",
        fr: "Trois photos, et l'interrupteur qui fait venir les nouvelles",
        ja: "3 枚の写真と、新しい写真を取り込むスイッチ",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "See what changed in each version, and name it",
        text: "Under Versions, each version now lists what you changed in it. Double-click its name, or tap it twice, to call it something else. Dots under a text mean that you can change it, everywhere in Fade.",
      },
      fr: {
        title: "Voyez ce qui a changé dans chaque version, et nommez-la",
        text: "Dans Versions, chaque version liste maintenant ce que vous y avez modifié. Double-cliquez sur son nom, ou touchez-le deux fois, pour lui en donner un autre. Partout dans Fade, des points sous un texte indiquent que vous pouvez le modifier.",
      },
      ja: {
        title: "バージョンごとの変更内容を見て、名前を付ける",
        text: "「バージョン」で、それぞれの変更内容が一覧で見られるようになりました。名前をダブルクリックするか 2 回タップすると、好きな名前に変えられます。Fade では、点線の付いた文字はどれも書き換えられます。",
      },
    },
    picture: {
      src: versionChanges,
      alt: {
        en: "Versions of a photo on the left, one of them named Warm evening, with the list of what changed in it",
        fr: "Les versions d'une photo à gauche, dont une nommée Warm evening, avec la liste de ce qui y a changé",
        ja: "左側に写真のバージョン。「Warm evening」と名付けたものの下に、変更内容の一覧",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "One backdrop color in all photos",
        text: "Choose the photo with the right backdrop, then the others. Behind the three dots, press Match backdrops. Only what is behind the people changes. Copy edits and Match colors are there too. While photos are grouped by scene, each scene is matched by itself.",
      },
      fr: {
        title: "Le même arrière-plan sur toutes les photos",
        text: "Choisissez la photo dont l'arrière-plan convient, puis les autres. Derrière les trois points, appuyez sur Harmoniser les arrière-plans. Seul ce qui est derrière les personnes change. La copie des retouches et l'harmonisation des couleurs s'y trouvent aussi. Quand les photos sont groupées par scène, chaque scène est harmonisée à part.",
      },
      ja: {
        title: "すべての写真の背景を同じ色に",
        text: "背景がよい写真を選び、ほかの写真も選びます。3 つの点のメニューから「背景を合わせる」を押すと、人物の後ろだけが変わります。編集のコピーと色合わせも同じメニューにあります。シーンごとにまとめているときは、シーンごとに合わせます。",
      },
    },
    picture: {
      src: matchBackdrop,
      alt: {
        en: "Three photos of the same people side by side, all before the same grey wall",
        fr: "Trois photos des mêmes personnes côte à côte, toutes devant le même mur gris",
        ja: "並んだ 3 枚の写真。同じ人物が同じ灰色の壁の前にいる",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Give stars and flags while you compare photos",
        text: "Each photo now has its stars, a flag to pick and a sign to reject under it, also head to head and several at once. Pick or reject one of two, and the next takes its place. The keys are the same as everywhere: 1 to 5, P and X.",
      },
      fr: {
        title: "Donnez étoiles et drapeaux en comparant vos photos",
        text: "Chaque photo a maintenant sous elle ses étoiles, un drapeau pour la retenir et un signe pour la rejeter, même face à face ou à plusieurs. Retenez ou rejetez l'une des deux, et la suivante prend sa place. Les touches sont les mêmes que partout : 1 à 5, P et X.",
      },
      ja: {
        title: "比べながら星とフラグを付ける",
        text: "対決や複数表示でも、それぞれの写真の下に星、採用のフラグ、不採用のマークが付きました。2 枚のどちらかを採用か不採用にすると、次の写真がその場所に入ります。キーはどこでも同じで、1〜5、P、X です。",
      },
    },
    picture: {
      src: headToHead,
      alt: {
        en: "Two photos side by side, each with stars, a flag and a sign to reject under it",
        fr: "Deux photos côte à côte, chacune avec des étoiles, un drapeau et un signe pour rejeter en dessous",
        ja: "2 枚の写真が並び、それぞれの下に星、フラグ、不採用のマークがある",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Let Codex on your computer edit photos",
        text: "Open Ask, run the command that it shows, and press Connect. You sign in once. The assistant can use nothing on your computer but Fade's tools.",
      },
      fr: {
        title: "Laissez Codex sur votre ordinateur retoucher vos photos",
        text: "Ouvrez Demander, lancez la commande affichée et appuyez sur Connecter. Vous vous connectez une seule fois. Sur votre ordinateur, l'assistant n'a accès qu'aux outils de Fade.",
      },
      ja: {
        title: "パソコンの Codex で写真を編集",
        text: "「頼む」を開き、表示されるコマンドを実行して「接続」を押します。ログインは一度だけです。アシスタントがパソコンの中で使えるのは Fade のツールだけです。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Photos arrive in Fade as your camera takes them",
        text: "In Photos, press Add photos and Connect a camera, and follow the steps. It works with Sony and Fujifilm cameras, several at once too, on a computer with macOS or Linux.",
      },
      fr: {
        title: "Vos photos arrivent dans Fade à la prise de vue",
        text: "Dans Photos, appuyez sur Ajouter des photos puis Connecter un appareil photo, et suivez les étapes. Cela marche avec les appareils Sony et Fujifilm, même plusieurs à la fois, sur un ordinateur avec macOS ou Linux.",
      },
      ja: {
        title: "撮影した写真がそのまま Fade に届きます",
        text: "「写真」ページで「写真を追加」、「カメラを接続」の順に押し、手順に従ってください。Sony と Fujifilm のカメラに対応し、複数台を同時につなげます。macOS か Linux のパソコンで使えます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Save how you retouch people",
        text: "A preset now keeps what you did to people too, such as skin, eyes or hair. Retouch one portrait, save it as a preset, and give it to your other photos. One slider makes all of it weaker.",
      },
      fr: {
        title: "Enregistrez votre façon de retoucher",
        text: "Un préréglage garde aussi ce que vous avez fait aux personnes, comme la peau, les yeux ou les cheveux. Retouchez un portrait, enregistrez-le comme préréglage et appliquez-le à vos autres photos. Un seul curseur atténue le tout.",
      },
      ja: {
        title: "人物のレタッチを保存する",
        text: "プリセットに、肌や目、髪など人物への編集も保存できるようになりました。一枚をレタッチしてプリセットにし、ほかの写真にも使えます。スライダー一つで全体を弱められます。",
      },
    },
    picture: {
      src: retouchPreset,
      alt: {
        en: "The window to save a preset, with the color of hair and clothes in its list",
        fr: "La fenêtre pour enregistrer un préréglage, avec la couleur des cheveux et des vêtements dans la liste",
        ja: "プリセットを保存する画面。髪と服の色が一覧にある",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "See which panel has a problem",
        text: "A panel with a problem has a yellow triangle beside its name, also while it is folded. In it, a short label says what is wrong. Press it for more, and for what helps. On a phone, the assistant now has its tab, Ask, beside Export.",
      },
      fr: {
        title: "Voyez quel panneau a un problème",
        text: "Un panneau qui a un problème porte un triangle jaune à côté de son nom, même replié. Dedans, une courte étiquette dit ce qui ne va pas. Touchez-la pour en savoir plus et voir ce qui aide. Sur téléphone, l'assistant a maintenant son onglet, Demander, à côté d'Exporter.",
      },
      ja: {
        title: "問題のあるパネルがひと目でわかります",
        text: "問題があるパネルは、たたんでいても名前の横に黄色い三角が出ます。パネルの中では短いラベルが内容を伝え、押すと詳しい説明と対処方法が読めます。スマートフォンでは、アシスタントのタブ「頼む」が「書き出し」の横にあります。",
      },
    },
    picture: {
      src: panelWarning,
      alt: {
        en: "Fade with a yellow triangle beside the name of the photo's panel, and a short label above the photo that says what is wrong",
        fr: "Fade avec un triangle jaune à côté du nom du panneau de la photo, et une courte étiquette au-dessus de la photo qui dit ce qui ne va pas",
        ja: "写真のパネル名の横に黄色い三角があり、写真の上のバーに問題を知らせる短いラベルが出ている Fade の画面",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Choose who may answer",
        text: "The model of your browser, OpenRouter, Hugging Face and the assistants on your computer are now modules. Turn one off in Modules, and it never answers what you ask.",
      },
      fr: {
        title: "Choisissez qui peut répondre",
        text: "Le modèle de votre navigateur, OpenRouter, Hugging Face et les assistants de votre ordinateur sont maintenant des modules. Désactivez-en un dans Modules, et il ne répondra jamais à vos demandes.",
      },
      ja: {
        title: "答えるものを選べます",
        text: "ブラウザーのモデル、OpenRouter、Hugging Face、パソコンのアシスタントがモジュールになりました。「モジュール」でオフにすると、頼みごとに答えることはありません。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Make a project in a private window of Firefox",
        text: "Firefox refused the photos you chose there, and Fade wrongly spoke of your connection. They are now kept until you close the private windows. Then the photos, the project and its edits are gone.",
      },
      fr: {
        title: "Créer un projet dans une fenêtre privée de Firefox",
        text: "Firefox y refusait les photos choisies, et Fade accusait à tort votre connexion. Elles sont maintenant gardées jusqu'à la fermeture des fenêtres privées. Les photos, le projet et ses retouches disparaissent alors.",
      },
      ja: {
        title: "Firefox のプライベートウィンドウでもプロジェクトを作成",
        text: "これまでは選んだ写真を Firefox が保存できず、Fade は誤って接続の問題だと伝えていました。今後はプライベートウィンドウを閉じるまで保存されます。閉じると、写真もプロジェクトも編集内容も消えます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Crop a whole shoot at once",
        text: "Choose photos, and look under Crop for Automatic crop. Fade straightens each one and crops it to the people in it: the whole person, down to the waist, or the face.",
      },
      fr: {
        title: "Recadrez toute une séance d'un coup",
        text: "Choisissez des photos, et cherchez Recadrage automatique sous Recadrer. Fade redresse chacune d'elles et la recadre sur les personnes : en entier, jusqu'à la taille ou le visage.",
      },
      ja: {
        title: "撮影した写真をまとめてトリミング",
        text: "写真を選び、切り抜きにある「自動トリミング」を使います。一枚ずつ傾きを直し、人物に合わせて切り抜きます。全身、腰から上、顔から選べます。",
      },
    },
    picture: {
      src: autocrop,
      alt: {
        en: "A leaning photo of someone at its side, and the same photo upright and cropped to them",
        fr: "Une photo penchée avec une personne sur le côté, et la même photo redressée et recadrée sur elle",
        ja: "端に人がいる傾いた写真と、傾きを直してその人に合わせて切り抜いた同じ写真",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Library, Edit and Export are one page",
        text: "It is called Photos. Press a photo and it opens in place, with the others in a row under it, and “All photos” leads back. Nothing around it moves. Export is a panel beside the tools, folded until you need it.",
      },
      fr: {
        title: "Galerie, retouche et export sur une seule page",
        text: "Elle s'appelle Photos. Touchez une photo : elle s'ouvre sur place, avec les autres en rangée dessous, et « Toutes les photos » ramène à l'ensemble. Rien ne bouge autour. L'export est un panneau à côté des outils, replié tant que vous n'en avez pas besoin.",
      },
      ja: {
        title: "ライブラリ、編集、書き出しが 1 ページに",
        text: "名前は「写真」です。写真を押すとその場で開き、ほかの写真はその下に並びます。「すべての写真」で一覧に戻り、まわりは何も動きません。書き出しはツールの横のパネルで、使うまでたたまれています。",
      },
    },
    picture: {
      src: onePage,
      alt: {
        en: "One photo open over the row of the others, beside the tools, with the export open under them",
        fr: "Une photo ouverte au-dessus de la rangée des autres, à côté des outils, avec l'export ouvert en dessous",
        ja: "ほかの写真の列の上に開いた 1 枚の写真と、その横のツール、その下に開いた書き出し",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Step through your layouts with Alt and L",
        text: "Hold Alt and press L to go from layout to layout, and let go to take one. One press goes back to the layout you used before. You can change the keys in the settings.",
      },
      fr: {
        title: "Passez d'une disposition à l'autre avec Alt et L",
        text: "Maintenez Alt et appuyez sur L pour parcourir les dispositions, puis relâchez pour en prendre une. Un seul appui ramène à la précédente. Les touches se changent dans les réglages.",
      },
      ja: {
        title: "Alt と L でレイアウトを切り替え",
        text: "Alt を押したまま L を押すとレイアウトが順に選ばれ、離すと決定します。1 回だけ押すと、直前のレイアウトに戻ります。キーは設定で変えられます。",
      },
    },
    picture: {
      src: stepLayouts,
      alt: {
        en: "The layouts as small drawings over the photo, with one of them marked",
        fr: "Les dispositions en petits dessins par-dessus la photo, dont une marquée",
        ja: "写真の上に並ぶレイアウトの小さな図。1 つに印が付いている",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Panels of your own",
        text: "Have the assistant make a panel with buttons and sliders for what you do often, or open the file of one in Modules. It runs sealed off. You decide whether it may see or change your photos, and can take that back on its page.",
      },
      fr: {
        title: "Vos propres panneaux",
        text: "Faites créer par l'assistant un panneau avec des boutons et des curseurs pour ce que vous faites souvent, ou ouvrez-en un depuis un fichier dans Modules. Il fonctionne isolé. Vous décidez s'il peut voir ou modifier vos photos, et pouvez revenir sur ce choix sur sa page.",
      },
      ja: {
        title: "自分だけのパネル",
        text: "よくする作業のボタンやスライダーがあるパネルをアシスタントに作ってもらうか、「モジュール」でファイルから開けます。ほかから切り離されて動きます。写真を見たり変えたりしてよいかは自分で決め、モジュールのページでいつでも取り消せます。",
      },
    },
    picture: {
      src: modulePanel,
      alt: {
        en: "A panel beside the photo that wants to change it, with the buttons Always, Only this time and No",
        fr: "Un panneau à côté de la photo qui veut la modifier, avec les boutons pour l'autoriser ou non",
        ja: "写真を変えようとするパネルと、常に許可、今回だけ、許可しないのボタン",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "The small pictures show your edits",
        text: "In the Library and in the row of photos, each photo now looks the way you edited it. So when you change several at once, you see it on all of them.",
      },
      fr: {
        title: "Les vignettes montrent vos retouches",
        text: "Dans la bibliothèque et dans la rangée de photos, chaque photo apparaît maintenant avec ses retouches. Quand vous en modifiez plusieurs à la fois, vous le voyez donc sur toutes.",
      },
      ja: {
        title: "小さな写真にも編集を表示",
        text: "ライブラリと写真の列で、どの写真も編集後の見た目で表示されます。何枚かをまとめて編集すると、すべての写真で変化がわかります。",
      },
    },
    picture: {
      src: smallPictures,
      alt: {
        en: "Three photos in the Library, two of them in black and white after an edit",
        fr: "Trois photos dans la bibliothèque, dont deux en noir et blanc après une retouche",
        ja: "ライブラリの 3 枚の写真。2 枚は編集で白黒になっている",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "The assistant makes what is missing",
        text: "When no tool of Fade does what you ask, the assistant writes an effect for it and shows it on your photo. It is only added once you press Keep. It can also write a skill, so that it knows next time. This needs an account at OpenRouter or Hugging Face.",
      },
      fr: {
        title: "L'assistant crée ce qui manque",
        text: "Quand aucun outil de Fade ne fait ce que vous demandez, l'assistant écrit un effet et le montre sur votre photo. Il n'est ajouté que si vous le gardez. L'assistant peut aussi écrire une compétence, pour la prochaine fois. Il faut un compte chez OpenRouter ou Hugging Face.",
      },
      ja: {
        title: "足りないものをアシスタントが作成",
        text: "頼んだことができるツールが Fade にないとき、アシスタントがエフェクトを書き、写真の上で見せます。「残す」を押すまで追加されません。次回のためにスキルを書くこともできます。OpenRouter または Hugging Face のアカウントが必要です。",
      },
    },
    picture: {
      src: askMakes,
      alt: {
        en: "An effect that the assistant made, shown on half of the photo in the chat, with the buttons Keep and Undo",
        fr: "Un effet créé par l'assistant, montré sur la moitié de la photo dans la discussion, avec les boutons pour le garder ou non",
        ja: "アシスタントが作ったエフェクトを写真の半分に表示したチャットと、残すか取り消すかのボタン",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "See a shoot scene by scene",
        text: "In the Library, press Order, then Group by scene. Photos of the same place or outfit stand together. One press on the box of a scene chooses all of them, so you can edit them at once.",
      },
      fr: {
        title: "Voyez une séance scène par scène",
        text: "Dans la bibliothèque, appuyez sur Ordre, puis sur Grouper par scène. Les photos d'un même lieu ou d'une même tenue sont réunies. Cochez la case d'une scène pour les choisir toutes et les modifier ensemble.",
      },
      ja: {
        title: "撮影をシーンごとに見る",
        text: "ライブラリで「並び順」を押し、「シーンごとにまとめる」を選びます。同じ場所や衣装の写真がまとまります。シーンのチェックボックスを押すと全部選べるので、まとめて編集できます。",
      },
    },
    picture: {
      src: scenes,
      alt: {
        en: "The Library with three scenes, each with a name, the number of photos and the time",
        fr: "La bibliothèque avec trois scènes, chacune avec son nom, son nombre de photos et son heure",
        ja: "三つのシーンに分かれたライブラリ。それぞれに名前、写真の枚数、時刻がある",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Use the keys you know from another app",
        text: "In Settings, under Keyboard shortcuts, choose Lightroom, Capture One, DaVinci Resolve or another app. Keys that you changed yourself stay.",
      },
      fr: {
        title: "Retrouvez les touches d'une autre application",
        text: "Dans Réglages, sous Raccourcis clavier, choisissez Lightroom, Capture One, DaVinci Resolve ou une autre application. Les touches que vous avez changées restent.",
      },
      ja: {
        title: "使い慣れたアプリと同じキーで操作",
        text: "設定の「キーボードショートカット」で、Lightroom、Capture One、DaVinci Resolve などを選べます。自分で変えたキーはそのままです。",
      },
    },
    picture: {
      src: keymaps,
      alt: {
        en: "The keyboard shortcuts in the settings, with the keys of Lightroom chosen.",
        fr: "Les raccourcis clavier dans les réglages, avec les touches de Lightroom.",
        ja: "設定のキーボードショートカット。Lightroom のキーが選ばれています。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Skills for the assistant",
        text: "With an account at OpenRouter or Hugging Face, the assistant now has skills, such as the look of film or retouching a portrait. It reads one when it fits what you ask. Write your own in the settings, under Assistant.",
      },
      fr: {
        title: "Des compétences pour l'assistant",
        text: "Avec un compte chez OpenRouter ou Hugging Face, l'assistant a maintenant des compétences, comme le rendu argentique ou la retouche d'un portrait. Il en lit une quand elle correspond à votre demande. Écrivez les vôtres dans les paramètres, sous Assistant.",
      },
      ja: {
        title: "アシスタントがスキルを使えるように",
        text: "OpenRouter または Hugging Face のアカウントがあれば、アシスタントがフィルム風やポートレートのレタッチなどのスキルを使えます。頼んだことに合うスキルを読みます。設定の「アシスタント」で自分のスキルも書けます。",
      },
    },
    picture: {
      src: askSkills,
      alt: {
        en: "The chat after “make it look like film”, with the skill and the sliders that it used",
        fr: "La discussion après une demande de rendu argentique, avec la compétence et les réglages utilisés",
        ja: "フィルム風にするよう頼んだチャットと、使われたスキルとスライダー",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Talk with the assistant about your photos",
        text: "Ask is a chat now. Add images to show what you mean, and go on from what was said, also with another photo. With an account at OpenRouter or Hugging Face, the assistant can edit a part of a photo or several photos, and look at them if you allow it. Undo takes back each answer. Beside the arrow is the model that answers: press it to take another.",
      },
      fr: {
        title: "Discutez de vos photos avec l'assistant",
        text: "Demander est maintenant une discussion. Ajoutez des images pour montrer ce que vous voulez, et continuez à partir de ce qui a été dit, même avec une autre photo. Avec un compte chez OpenRouter ou Hugging Face, l'assistant peut retoucher une partie d'une photo ou plusieurs photos, et les regarder si vous l'autorisez. Chaque réponse peut être annulée. Le modèle qui répond est à côté de la flèche : appuyez dessus pour en changer.",
      },
      ja: {
        title: "写真についてアシスタントと話す",
        text: "アシスタントへの依頼がチャットになりました。画像を追加してイメージを伝えたり、別の写真に移っても話の続きをしたりできます。OpenRouter または Hugging Face のアカウントがあれば、写真の一部や複数の写真を編集でき、許可すれば写真を見ることもできます。回答ごとに元に戻せます。矢印の横には使用中のモデルが表示され、押すと変更できます。",
      },
    },
    picture: {
      src: askChat,
      alt: {
        en: "The chat with an image, what the assistant did and said, and Undo",
        fr: "La discussion avec une image, ce que l'assistant a fait et dit, et Annuler",
        ja: "画像付きのチャットと、アシスタントが行った編集と返事、元に戻すボタン",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Plan a sortie while you export",
        text: "On no sortie yet? Press Export, then A sortie, and give one a title there. Your photos can go to it at once.",
      },
      fr: {
        title: "Organisez une sortie pendant l'export",
        text: "Pas encore de sortie ? Appuyez sur Exporter, puis sur Une sortie, et donnez-lui un titre sur place. Vos photos peuvent y partir aussitôt.",
      },
      ja: {
        title: "書き出しながら予定を立てる",
        text: "参加している予定がなくても、書き出しの画面で予定を選ぶときにタイトルを入れるだけで作れます。写真もすぐに送れます。",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Send photos with a link, without leaving Fade",
        text: "Choose photos and press Export, then A Transfert link. Write who gets it, or press Get a link and copy it. Your photos stay open. The first time, press Connect Transfert.",
      },
      fr: {
        title: "Envoyez des photos avec un lien, sans quitter Fade",
        text: "Choisissez des photos, puis appuyez sur Exporter et Un lien Transfert. Indiquez qui le reçoit, ou appuyez sur Obtenir un lien et copiez-le. Vos photos restent ouvertes. La première fois, appuyez sur Connecter Transfert.",
      },
      ja: {
        title: "Fade を離れずに、写真をリンクで送る",
        text: "写真を選び、書き出しから「Transfert のリンク」を押します。宛先を入力するか、「リンクを作る」を押してコピーしてください。写真は開いたままです。初回は「Transfert に接続」を押します。",
      },
    },
    picture: {
      src: link,
      alt: {
        en: "A window over a photo in Fade, with the address, the name and the message of a link",
        fr: "Une fenêtre sur une photo dans Fade, avec l'adresse, le nom et le message d'un lien",
        ja: "Fade の写真の上に開いた、リンクの宛先、名前、メッセージの入力画面",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Put paper, dust or a light leak over your photos",
        text: "In Effects, press Add effect, then From a picture, and choose the picture. Your photo has it at once. Choose how it goes over the photo, and how strong. You can share the effect, and its picture goes along.",
      },
      fr: {
        title: "Posez du papier, de la poussière ou une fuite de lumière",
        text: "Dans Effets, appuyez sur « Ajouter un effet », puis « À partir d'une image », et choisissez l'image. Elle est tout de suite sur votre photo. Choisissez comment elle s'y pose, et sa force. Vous pouvez partager l'effet, et son image part avec lui.",
      },
      ja: {
        title: "紙、ほこり、光漏れを写真に重ねる",
        text: "「エフェクト」で「エフェクトを追加」を押し、「画像から」で画像を選びます。すぐに写真に重なります。重ね方と強さは変えられます。エフェクトを共有すると、画像もいっしょに届きます。",
      },
    },
    picture: {
      src: pictureEffect,
      alt: {
        en: "A photo with an orange light leak at its top, and the effect with its picture and sliders",
        fr: "Une photo avec une fuite de lumière orange en haut, et l'effet avec son image et ses curseurs",
        ja: "上からオレンジ色の光が漏れている写真と、画像とスライダーのあるエフェクト",
      },
    },
  },
  {
    doneOn: "2027-01-01",
    words: {
      en: {
        title: "Look at each chosen photo, and keep them all chosen",
        text: "In Edit, press a chosen photo under Photos to see it large. The others stay chosen. To take one out, press its tick.",
      },
      fr: {
        title: "Regardez chaque photo choisie sans perdre votre choix",
        text: "Dans Retouche, appuyez sur une photo choisie sous Photos pour la voir en grand. Les autres restent choisies. Pour en retirer une, appuyez sur sa coche.",
      },
      ja: {
        title: "選択したまま、写真を 1 枚ずつ確認",
        text: "「編集」の「写真」で選択中の写真を押すと、大きく表示されます。ほかの写真の選択はそのままです。選択から外すには、チェックマークを押します。",
      },
    },
    picture: {
      src: several,
      alt: {
        en: "The Library with two of three photos chosen",
        fr: "La Galerie, avec deux photos choisies sur trois",
        ja: "3 枚のうち 2 枚を選んだライブラリ",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "See at once what needs attention",
        text: "A photo that is damaged, or that Fade or your browser can't open whole, now has a yellow triangle in the list. Open it and press the triangle at the top to read why. Tools that need a model are gray until you have one, and Set up in the settings leads to the one place for it.",
      },
      fr: {
        title: "Voyez tout de suite ce qui pose problème",
        text: "Une photo abîmée, ou que Fade ou votre navigateur ne sait pas ouvrir en entier, porte maintenant un triangle jaune dans la liste. Ouvrez-la et appuyez sur le triangle en haut pour savoir pourquoi. Les outils qui ont besoin d'un modèle restent gris tant que vous n'en avez pas, et Configurer dans les paramètres mène au seul endroit où le faire.",
      },
      ja: {
        title: "問題のある写真とツールがすぐ分かる",
        text: "壊れている写真や、Fade やブラウザーで完全には開けない写真に、一覧で黄色い三角が付きます。写真を開き、上の三角を押すと理由が読めます。モデルが必要なツールは、用意ができるまで灰色で表示され、「設定を開く」から一か所で設定できます。",
      },
    },
    picture: {
      src: fileWarnings,
      alt: {
        en: "Four photos in the Library, two of them with a yellow triangle in the corner",
        fr: "Quatre photos dans la bibliothèque, dont deux avec un triangle jaune dans le coin",
        ja: "ライブラリの 4 枚の写真。2 枚の隅に黄色い三角が付いている",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "See when your photo is still being drawn",
        text: "When an edit takes a moment, a small ring turns in the corner of the photo until it shows your last change.",
      },
      fr: {
        title: "Voyez quand votre photo se dessine encore",
        text: "Quand une retouche demande un moment, un petit cercle tourne dans le coin de la photo jusqu'à ce qu'elle montre votre dernier réglage.",
      },
      ja: {
        title: "写真の描画中がわかります",
        text: "編集の反映に時間がかかるとき、最後の変更が表示されるまで、写真の隅で小さな輪が回ります。",
      },
    },
    picture: {
      src: drawing,
      alt: {
        en: "A small ring in the corner of a photo that is being drawn",
        fr: "Un petit cercle dans le coin d'une photo qui se dessine",
        ja: "描画中の写真の隅で回る小さな輪",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Fill a part of a photo",
        text: "Press Add step, then Fill. Paint over a part, say what should be there or leave it empty to remove what you painted, and press the button Fill. The assistant uses a model at OpenRouter, and you pay there with your own account. Fade says who gets that part of the photo and what it costs.",
      },
      fr: {
        title: "Remplissez une partie d'une photo",
        text: "Appuyez sur Ajouter une étape, puis sur Remplir. Peignez une partie, dites ce qui doit s'y trouver, ou n'écrivez rien pour enlever ce que vous avez peint, puis appuyez sur le bouton Remplir. L'assistant utilise un modèle chez OpenRouter, et vous le payez là-bas avec votre propre compte. Fade dit qui reçoit cette partie de la photo et ce que cela coûte.",
      },
      ja: {
        title: "写真の一部を塗りつぶす",
        text: "「ステップを追加」から「塗りつぶす」を選びます。変えたい部分を塗り、そこに置くものを書いて「塗りつぶす」ボタンを押します。空欄のままなら、塗ったものを消します。アシスタントは OpenRouter のモデルを使い、料金はご自分のアカウントで支払います。写真のその部分を誰が受け取り、いくらかかるかは、押す前に表示されます。",
      },
    },
    picture: {
      src: fill,
      alt: {
        en: "A photo with a painted part beside the figure, and the tool with the words “a paper lantern” and the button Fill",
        fr: "Une photo avec une partie peinte à côté du personnage, et l'outil avec les mots « a paper lantern » et le bouton Remplir",
        ja: "人物の横を塗った写真と、「a paper lantern」と書いたツール、「塗りつぶす」ボタン",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Send an effect or a preset to a friend by link",
        text: "In Modules, press Share your own, choose Anyone with the link, and press Share. Your friend sees what it does to a photo of their own, and can add it. Its page says Not reviewed, as the studio hasn't looked at it.",
      },
      fr: {
        title: "Envoyez un effet ou un préréglage par lien",
        text: "Dans Modules, appuyez sur « Partager le vôtre », choisissez « Toute personne qui a le lien », puis « Partager ». On voit ce qu'il donne sur sa propre photo, et on peut l'ajouter. Sa page indique « Non relu », car le studio ne l'a pas regardé.",
      },
      ja: {
        title: "エフェクトやプリセットをリンクで送る",
        text: "「モジュール」で「自作のものを共有」を押し、「リンクを知っている人」を選んで「共有」を押します。受け取った人は自分の写真で効果を確かめて、追加できます。スタジオが確認していないため、ページには「未確認」と表示されます。",
      },
    },
    picture: {
      src: sharedByLink,
      alt: {
        en: "The page of the effect Soft ink, marked Not reviewed, with a photo before and after, and the button Add",
        fr: "La page de l'effet Soft ink, marquée Non relu, avec une photo avant et après, et le bouton Ajouter",
        ja: "「未確認」と表示されたエフェクト Soft ink のページ。使う前と後の写真と「追加」のボタン",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Go on working while Fade looks through your photos",
        text: "Fade no longer stands still while it checks a shoot, sorts it, or finds blemishes and lint. You can scroll, open other photos and move sliders meanwhile. The photo you edit no longer waits for thumbnails either, or for an AVIF or JPEG XL file that is being made.",
      },
      fr: {
        title: "Continuez à travailler pendant que Fade examine vos photos",
        text: "Fade ne se fige plus pendant qu'il vérifie et trie une séance, ou qu'il cherche les imperfections et les peluches. En attendant, vous pouvez faire défiler, ouvrir d'autres photos et bouger les curseurs. La photo que vous retouchez n'attend plus non plus les vignettes, ni un fichier AVIF ou JPEG XL en cours de création.",
      },
      ja: {
        title: "Fade が写真を調べている間も作業を続けられます",
        text: "撮影した写真の確認や並べ替え、肌の気になる点や服のほこりを探している間も、Fade は止まりません。その間にスクロールしたり、ほかの写真を開いたり、スライダーを動かしたりできます。サムネイルや、AVIF・JPEG XL ファイルの作成中でも、編集中の写真を待たせません。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Heal spots without a mouse",
        text: "Press Heal spots, then Tab until a circle shows on the photo. The arrow keys move it, and Enter heals what is under it.",
      },
      fr: {
        title: "Corriger les défauts sans souris",
        text: "Appuyez sur « Corriger des défauts », puis sur Tab jusqu'à voir un cercle sur la photo. Les flèches le déplacent, et Entrée corrige ce qui est dessous.",
      },
      ja: {
        title: "マウスなしでスポットを修正",
        text: "「スポットを修正」を押し、写真に円が出るまで Tab を押します。矢印キーで動かし、Enter でその下を修正します。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Change an effect by saying what it should do",
        text: "Open an effect in Modules and type what you want under Change it by asking, such as “keep the colors of the light parts”. You see the new version on your photo, and keep it or undo it. The assistant does this, with the model of your browser or one where you sign in.",
      },
      fr: {
        title: "Changez un effet en disant ce qu'il doit faire",
        text: "Ouvrez un effet dans Modules et écrivez ce que vous voulez sous Le changer en demandant, par exemple « garde les couleurs des parties claires ». Vous voyez la nouvelle version sur votre photo, et vous la gardez ou l'annulez. L'assistant s'en charge, avec le modèle de votre navigateur ou un autre où vous vous connectez.",
      },
      ja: {
        title: "言葉でエフェクトを変える",
        text: "「モジュール」でエフェクトを開き、「言葉で変える」に「明るい部分の色は残して」のように入力します。新しいバージョンを自分の写真で確かめて、残すか元に戻すかを選べます。変更するのはアシスタントで、ブラウザのモデル、またはログインして使うモデルで動きます。",
      },
    },
    picture: {
      src: changedByAsking,
      alt: {
        en: "The effect Duotone on a photo, with a new version that only colors the shadows, and the buttons Keep and Undo",
        fr: "L'effet Duotone sur une photo, avec une nouvelle version qui ne colore que les ombres, et les boutons Garder et Annuler",
        ja: "写真にかけた Duotone。影だけに色を付ける新しいバージョンと、「残す」「元に戻す」のボタン",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Go from one look to another over a row of photos",
        text: "Edit the first and the last photo of a sunset or a time-lapse, and Gradual edits sets those between them. You see the whole row before anything changes. Add it in Modules, then choose the photos in the Library and open the menu with the three dots.",
      },
      fr: {
        title: "Passez d'un rendu à l'autre sur une suite de photos",
        text: "Retouchez la première et la dernière photo d'un coucher de soleil ou d'un time-lapse, et Gradual edits règle celles du milieu. Vous voyez toute la suite avant que rien ne change. Ajoutez-le dans Modules, puis choisissez les photos dans la Galerie et ouvrez le menu aux trois points.",
      },
      ja: {
        title: "連続した写真の仕上がりを少しずつ変える",
        text: "夕焼けやタイムラプスの最初と最後の写真を編集すると、Gradual edits がその間の写真を設定します。変更する前に、すべての写真を見て確かめられます。「モジュール」で追加し、ライブラリで写真を選んで、3 つの点のメニューから実行します。",
      },
    },
    picture: {
      src: gradualEdits,
      alt: {
        en: "The window of Gradual edits: the first and the last photo stay, and the one between gets its own exposure",
        fr: "La fenêtre de Gradual edits : la première et la dernière photo ne changent pas, et celle du milieu reçoit sa propre exposition",
        ja: "Gradual edits の画面。最初と最後の写真はそのままで、間の写真に露出が設定されます",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Everything has one place",
        text: "Library, Edit and Export now have the same plan: photos and versions on the left, the photo in the middle over its steps, and the tools on the right. The four scopes share one panel. Layouts has fewer to choose from, and none of them moves a panel to another side. Your panels start from this plan once. Layouts that you saved are still there.",
      },
      fr: {
        title: "Chaque chose à sa place",
        text: "La Galerie, Retouche et Export suivent maintenant le même plan : photos et versions à gauche, la photo au milieu au-dessus de ses étapes, et les outils à droite. Les quatre scopes partagent un panneau. Il y a moins de dispositions à choisir, et aucune ne change un panneau de côté. Vos panneaux repartent une fois de ce plan. Les dispositions que vous avez enregistrées sont toujours là.",
      },
      ja: {
        title: "すべてが決まった場所に",
        text: "ライブラリ、編集、書き出しが同じ配置になりました。左に写真とバージョン、中央に写真とその下のステップ、右にツールです。4 つのスコープは 1 つのパネルにまとまりました。用意されたレイアウトは数を絞り、パネルの左右が入れ替わることはありません。パネルは一度だけこの配置に戻ります。保存したレイアウトはそのまま残っています。",
      },
    },
    picture: {
      src: editing,
      alt: {
        en: "Edit, with photos and versions on the left, the photo over its steps, and the tools on the right",
        fr: "Retouche, avec les photos et les versions à gauche, la photo au-dessus de ses étapes et les outils à droite",
        ja: "編集画面。左に写真とバージョン、中央に写真とステップ、右にツール",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Put your name or logo on every export",
        text: "In Export, open Watermark and choose Text or Logo. Drag it on the photo to where you want it, and set its size and opacity. Every photo you export gets it, until you choose None.",
      },
      fr: {
        title: "Mettez votre nom ou votre logo sur chaque export",
        text: "Dans Exporter, ouvrez Filigrane et choisissez Texte ou Logo. Faites-le glisser sur la photo à l'endroit voulu, puis réglez sa taille et son opacité. Chaque photo exportée le porte, jusqu'à ce que vous choisissiez Aucun.",
      },
      ja: {
        title: "書き出す写真に名前やロゴを",
        text: "「書き出し」で「透かし」を開き、「文字」か「ロゴ」を選びます。写真の上で好きな場所へドラッグし、大きさと不透明度を決めてください。「なし」を選ぶまで、書き出すすべての写真に入ります。",
      },
    },
    picture: {
      src: watermark,
      alt: {
        en: "A photo with a name in its corner, and the panel Watermark beside it",
        fr: "Une photo avec un nom dans le coin, et le panneau Filigrane à côté",
        ja: "隅に名前が入った写真と、その横の「透かし」パネル",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Edits for cosplay photos",
        text: "Press Add step, then Cosplay, to fix a wig or relight the scene. Heal spots has a button that removes people in the background. In Modules, press Cosplay for a glow on props, light rays, embers, mist and anime shading.",
      },
      fr: {
        title: "Des retouches pour les photos de cosplay",
        text: "Ajouter une étape, puis Cosplay, permet maintenant de corriger une perruque ou de rééclairer la scène. Un bouton de Corriger des défauts efface les personnes à l'arrière-plan. Dans Modules, Cosplay réunit une lueur pour les accessoires, des rayons de lumière, des braises, de la brume et un rendu d'anime.",
      },
      ja: {
        title: "コスプレ写真のための補正",
        text: "「ステップを追加」の「コスプレ」で、ウィッグを整えたり、シーンの光を作り直したりできます。「スポットを修正」には、背景の人物を消すボタンがあります。「モジュール」で「コスプレ」を押すと、小道具の光、光線、火の粉、霧、アニメ調の効果が見つかります。",
      },
    },
    picture: {
      src: cosplay,
      alt: {
        en: "The modules for cosplay, each shown on a photo of a figurine before and after",
        fr: "Les modules pour le cosplay, chacun montré avant et après sur la photo d'une figurine",
        ja: "コスプレ向けのモジュール。フィギュアの写真で、それぞれの前後を比べられる",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Put your photos against each other",
        text: "The Library has three new views to choose photos. See them large, one at a time. Put two head to head, and the better one meets the next. Or see several at once and drop the weak ones. Press the icon beside the filter to change the view.",
      },
      fr: {
        title: "Mettez vos photos face à face",
        text: "La Galerie a trois nouvelles vues pour choisir vos photos. Regardez-les en grand, une par une. Mettez-en deux face à face, et la meilleure rencontre la suivante. Ou voyez-en plusieurs à la fois et écartez les moins bonnes. Appuyez sur l'icône à côté du filtre pour changer de vue.",
      },
      ja: {
        title: "写真どうしを比べて選ぶ",
        text: "ライブラリに、写真を選ぶための表示が 3 つ加わりました。1 枚ずつ大きく見る、2 枚を対決させて良いほうを次の写真と比べる、何枚かをまとめて見て弱い写真を外す、の 3 つです。フィルターの横のアイコンで切り替えます。",
      },
    },
    picture: {
      src: headToHead,
      alt: {
        en: "Two photos side by side in the Library",
        fr: "Deux photos côte à côte dans la Galerie",
        ja: "ライブラリで 2 枚の写真が並んでいる",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Share any project, and edit it together",
        text: "Open a project, press Share in the Library, and invite someone by their email address. You both see the same photos, stars and edits. Sync is in the same window, for your own other devices. All your projects are on one page, which says where their photos are and who is in them. Folders of projects in Transfert no longer open in Fade.",
      },
      fr: {
        title: "Partagez tous vos projets, et retouchez à plusieurs",
        text: "Ouvrez un projet, appuyez sur Partager dans la Bibliothèque, et invitez quelqu'un avec son adresse e-mail. Vous voyez les mêmes photos, étoiles et retouches. La synchronisation est dans la même fenêtre, pour vos autres appareils. Tous vos projets sont sur une seule page, qui dit où sont leurs photos et qui y participe. Les dossiers de projets dans Transfert ne s'ouvrent plus dans Fade.",
      },
      ja: {
        title: "どのプロジェクトも共有して一緒に編集",
        text: "プロジェクトを開き、ライブラリの「共有」を押して、メールアドレスで招待します。写真、星、編集内容を全員で共有できます。自分のほかの端末との同期も同じ画面にあります。プロジェクトは一つのページにまとまり、写真の場所と参加している人がわかります。Transfert のプロジェクトフォルダーは Fade で開けなくなりました。",
      },
    },
    picture: {
      src: share,
      alt: {
        en: "The window Share, with an address to invite and three people in the project",
        fr: "La fenêtre Partager, avec une adresse à inviter et trois personnes dans le projet",
        ja: "招待するアドレスと、プロジェクトの参加者 3 人を表示した共有の画面",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Choose the size of an export with one press",
        text: "In Export, press Full, 2048 or 1080, or type how many pixels the longest side should have. More options are back under it, in the same panel.",
      },
      fr: {
        title: "Choisissez la taille d'un export d'une pression",
        text: "Dans Export, appuyez sur Max, 2048 ou 1080, ou écrivez combien de pixels doit avoir le grand côté. Plus d'options est de retour juste en dessous, dans le même panneau.",
      },
      ja: {
        title: "書き出しのサイズをワンタップで",
        text: "「書き出し」で「原寸」「2048」「1080」のどれかを押すか、長辺のピクセル数を入力します。「その他のオプション」は、すぐ下の同じパネルに戻りました。",
      },
    },
    picture: {
      src: size,
      alt: {
        en: "Export, with 2048 chosen as the size, and More options under it",
        fr: "L'export, avec 2048 choisi comme taille, et Plus d'options en dessous",
        ja: "書き出し。サイズに 2048 が選ばれ、その下に「その他のオプション」",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Your edits save themselves beside your photos",
        text: "When you edit a photo from a folder on your computer, Fade saves the finished photo as a TIFF beside it. Other apps can open that file. Copy the folder to another computer, make a project of it in Fade, and all your edits are there too.",
      },
      fr: {
        title: "Vos retouches s'enregistrent à côté de vos photos",
        text: "Quand vous retouchez une photo d'un dossier de votre ordinateur, Fade enregistre la photo finie en TIFF juste à côté. D'autres applications peuvent ouvrir ce fichier. Copiez le dossier sur un autre ordinateur, faites-en un projet dans Fade, et toutes vos retouches y sont aussi.",
      },
      ja: {
        title: "編集が写真の横に自動で保存",
        text: "パソコンのフォルダーにある写真を編集すると、Fade は仕上がった写真を TIFF として元の写真の横に保存します。このファイルはほかのアプリでも開けます。フォルダーを別のパソコンにコピーして Fade でプロジェクトにすると、編集内容もすべて引き継がれます。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Send photos to everyone on a sortie",
        text: "Press Export, then A sortie, and choose which one. Everyone on it finds the photos on its page. This device, Boites and a Transfert link are beside it: all the places that your photos can go to are now together, at the end of Export.",
      },
      fr: {
        title: "Envoyez vos photos à toute une sortie",
        text: "Appuyez sur Exporter, puis sur Une sortie, et choisissez laquelle. Tous les participants trouvent les photos sur sa page. Cet appareil, Boites et un lien Transfert sont à côté : tous les endroits où vos photos peuvent aller sont maintenant réunis, à la fin d'Exporter.",
      },
      ja: {
        title: "予定の参加者全員に写真を送る",
        text: "書き出し画面で「Sorties の予定」を押し、送りたい予定を選びます。参加者全員が、その予定のページで写真を受け取れます。この端末、Boites、Transfert のリンクも並び、写真の書き出し先が画面の最後にまとまりました。",
      },
    },
    picture: {
      src: sortie,
      alt: {
        en: "The window that sends 2 photos to a sortie, with three to choose from",
        fr: "La fenêtre qui envoie 2 photos à une sortie, avec trois au choix",
        ja: "2 枚の写真を送る予定を 3 件から選ぶ画面",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "What you exported is under Versions",
        text: "There are no releases to look after any more. The releases of a project become pinned versions of its photos when you open it. Choose one under Versions to see the photo as you exported it.",
      },
      fr: {
        title: "Vos exports sont dans Versions",
        text: "Il n'y a plus de livraisons à gérer. Celles d'un projet deviennent des versions épinglées de ses photos quand vous l'ouvrez. Choisissez-en une dans Versions pour voir la photo telle que vous l'aviez exportée.",
      },
      ja: {
        title: "書き出した状態は「バージョン」に",
        text: "リリースはなくなりました。プロジェクトを開くと、これまでのリリースは各写真の固定されたバージョンになります。「バージョン」で選ぶと、書き出したときの見た目に戻ります。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "A red glow around lights",
        text: "Halation adds the glow that cinema film has around lamps, windows and bright edges. Open Modules, choose Halation and press Add. You then find it among the effects.",
      },
      fr: {
        title: "Une lueur rouge autour des lumières",
        text: "Halation ajoute la lueur que la pellicule de cinéma laisse autour des lampes, des fenêtres et des bords clairs. Ouvrez Modules, choisissez Halation et appuyez sur Ajouter. Vous la retrouvez ensuite parmi les effets.",
      },
      ja: {
        title: "光のまわりに赤いにじみ",
        text: "Halation は、映画用フィルムのように、ランプや窓、明るい輪郭のまわりを赤くにじませます。「モジュール」で Halation を選び、「追加」を押すと、エフェクトの中に表示されます。",
      },
    },
    picture: {
      src: halation,
      alt: {
        en: "The page of Halation: a sunset before and after, with a red glow around the sun and the sails",
        fr: "La page de Halation : un coucher de soleil avant et après, avec une lueur rouge autour du soleil et des voiles",
        ja: "Halation のページ。夕焼けの前後の比較で、太陽と帆のまわりが赤くにじんでいる",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Everything around the photo is a panel",
        text: "The assistant has a tab, Ask, beside Versions, so the photo keeps its size when you open it. In the Library, the photos have a tab too. Export has two panels: the kind of file, and Export to. Drag any of them where you like it.",
      },
      fr: {
        title: "Tout autour de la photo est un panneau",
        text: "L'assistant a son onglet, Demander, à côté des versions : la photo garde sa taille quand vous l'ouvrez. Dans la Galerie, les photos ont aussi leur onglet. L'export a deux panneaux : le type de fichier, et Exporter vers. Faites glisser chacun où vous voulez.",
      },
      ja: {
        title: "写真のまわりはすべてパネルに",
        text: "アシスタントのタブ「頼む」が「バージョン」の横にでき、開いても写真の大きさは変わりません。ライブラリの写真にもタブがつきました。書き出しは、ファイルの種類と「書き出し先」の 2 つのパネルです。どれも好きな場所へドラッグできます。",
      },
    },
    picture: {
      src: exporting,
      alt: {
        en: "Export, with the kind of file on the right and Export to under it",
        fr: "L'export, avec le type de fichier à droite et Exporter vers en dessous",
        ja: "書き出し。右にファイルの種類、その下に「書き出し先」",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Arrange your edits in steps, like layers",
        text: "A step now works like a layer: all that you change goes into the step you chose, and no new step appears by itself. You decide how to arrange them. Press the plus between two steps to add another there, or change Applies to, and a radial gradient becomes the whole photo or one person, with its edits kept. Dragging moves the graph; to move a step, hold it for a moment first. The steps always stay in sight. The bin on a step removes it, and the mask in the bar over the photo keeps in sight what it covers.",
      },
      fr: {
        title: "Organisez vos retouches en étapes, comme des calques",
        text: "Une étape fonctionne maintenant comme un calque : tout ce que vous changez va dans l'étape choisie, et aucune étape n'apparaît d'elle-même. C'est vous qui les organisez. Appuyez sur le plus entre deux étapes pour en ajouter une à cet endroit, ou changez S'applique à : un dégradé radial devient toute la photo ou une seule personne, et garde ses retouches. Faire glisser déplace le graphe ; pour déplacer une étape, maintenez-la d'abord un instant. Les étapes restent toujours visibles. La corbeille d'une étape la supprime, et le masque dans la barre sur la photo garde visible ce qu'elle couvre.",
      },
      ja: {
        title: "編集をレイヤーのようにステップで整理",
        text: "ステップがレイヤーのように使えるようになりました。変更はすべて選んだステップに入り、ステップが勝手に増えることはありません。並べ方は自由です。ステップの間の「＋」でその場所に追加でき、「適用範囲」を変えれば、円形グラデーションを編集はそのままで写真全体や 1 人だけに切り替えられます。ドラッグするとグラフが動き、ステップは少し押したままにすると動かせます。ステップが画面の外に消えることはありません。ステップのごみ箱で削除し、写真の上のバーのマスクで適用範囲を表示したままにできます。",
      },
    },
    picture: {
      src: steps,
      alt: {
        en: "The steps of a photo as a graph, with a split and a plus on each wire",
        fr: "Les étapes d'une photo en graphe, avec une division et un plus sur chaque lien",
        ja: "写真のステップのグラフ。分岐があり、線の上に「＋」が並ぶ",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Sliders follow faster on photos with many steps",
        text: "Fade remembers how your photo looks after each step. When you move a slider, only that edit and what comes after it are worked out again.",
      },
      fr: {
        title: "Des curseurs plus rapides quand il y a beaucoup d'étapes",
        text: "Fade se souvient de votre photo après chaque étape. Quand vous bougez un curseur, seules cette retouche et la suite sont recalculées.",
      },
      ja: {
        title: "ステップが多い写真でもスライダーが速く反応",
        text: "Fade は各ステップのあとの写真を覚えています。スライダーを動かすと、その編集と、それより後だけを計算し直します。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Your devices find each other by themselves",
        text: "Sign in to Fade on your computer and your phone, and the folders of your projects on one can be opened on the other. There is nothing to turn on any more. If your computer can't be found, the warning sign says so.",
      },
      fr: {
        title: "Vos appareils se trouvent tout seuls",
        text: "Connectez-vous à Fade sur votre ordinateur et votre téléphone, et les dossiers de vos projets sur l'un s'ouvrent sur l'autre. Il n'y a plus rien à activer. Si votre ordinateur est introuvable, le signe d'avertissement vous le dit.",
      },
      ja: {
        title: "端末どうしが自動で見つかります",
        text: "パソコンとスマートフォンで Fade にログインすると、一方のプロジェクトのフォルダーをもう一方で開けます。設定をオンにする必要はなくなりました。パソコンが見つからないときは、警告マークでお知らせします。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Arrange the Library like Edit",
        text: "The Library still starts as photos only. The icons at its right open what is known of a photo, its project, sorting and more, each as a panel that you can move, group and resize. The filter can stay open as a panel too. Layouts has two arrangements ready.",
      },
      fr: {
        title: "Organisez la Galerie comme la Retouche",
        text: "La Galerie s'ouvre toujours sur vos photos seules. Les icônes à droite ouvrent les infos d'une photo, son projet, le tri et le reste, chacun dans un panneau à déplacer, grouper et redimensionner. Le filtre peut aussi rester ouvert en panneau. Deux dispositions sont prêtes.",
      },
      ja: {
        title: "ライブラリも「編集」のように配置",
        text: "ライブラリは、これまでどおり写真だけで始まります。右のアイコンから、写真の情報、プロジェクト、選別などをパネルとして開き、移動、グループ化、サイズ変更ができます。絞り込みもパネルとして開いたままにできます。用意されたレイアウトは 2 つです。",
      },
    },
    picture: {
      src: libraryPanels,
      alt: {
        en: "The Library, with the filter on the left, and Sort and Info on the right",
        fr: "La Galerie, avec le filtre à gauche, et le tri et les infos à droite",
        ja: "ライブラリ。左に絞り込み、右に選別と情報",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "See where a tool is when you search for it",
        text: "Press Ctrl K, or ⌘ K on a Mac, and type a name. The page dims, and an orange line shows where that tool, slider or panel is. Press Enter to go there.",
      },
      fr: {
        title: "Voir où se trouve un outil en le cherchant",
        text: "Appuyez sur Ctrl K, ou ⌘ K sur un Mac, et tapez un nom. La page s'assombrit et une ligne orange montre où se trouve l'outil, le curseur ou le panneau. Appuyez sur Entrée pour y aller.",
      },
      ja: {
        title: "検索したツールの場所がわかる",
        text: "Ctrl K（Mac では⌘ K）を押して名前を入力すると、画面が暗くなり、ツールやスライダー、パネルの場所がオレンジ色の線で示されます。Enter でそこへ移動します。",
      },
    },
    picture: {
      src: search,
      alt: {
        en: "The search for exposure, with an orange line around the Exposure slider at the side.",
        fr: "La recherche d'exposition, avec une ligne orange autour du curseur Exposition sur le côté.",
        ja: "露出を検索した画面。横の露出スライダーがオレンジ色の線で囲まれている。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "See how Fade is doing",
        text: "Troubleshooting now has graphs: what Fade was busy with in the last minute, how smooth your last drag was, and how much storage is used. Orange is what was slow or failed. Open Settings, then Troubleshooting, or have it beside your photo with Show in the editor.",
      },
      fr: {
        title: "Voyez comment va Fade",
        text: "Dépannage a maintenant des graphiques : ce que Fade a fait dans la dernière minute, la fluidité de votre dernier glissement et le stockage utilisé. L'orange montre ce qui était lent ou a échoué. Ouvrez les réglages, puis Dépannage, ou gardez-le à côté de votre photo avec Afficher dans l'éditeur.",
      },
      ja: {
        title: "Fade の状態をグラフで確認",
        text: "「トラブルシューティング」にグラフが加わりました。直近の 1 分に Fade がしていたこと、ドラッグの滑らかさ、ストレージの使用量がわかります。オレンジは遅かったものや失敗したものです。設定の「トラブルシューティング」から開けます。「エディターに表示」をオンにすると写真の横に置けます。",
      },
    },
    picture: {
      src: graphs,
      alt: {
        en: "Bars for what Fade did in the last minute, and for each frame of a drag",
        fr: "Des barres pour ce que Fade a fait dans la dernière minute, et pour chaque image d'un glissement",
        ja: "直近の 1 分の処理と、ドラッグ中の各フレームを示す棒グラフ",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "Share your presets and effects",
        text: "In Modules, press Share your own. Fade checks at once that it works for everyone. The studio looks at it, and then anyone can add it. Your photos are never sent.",
      },
      fr: {
        title: "Partagez vos préréglages et vos effets",
        text: "Dans Modules, appuyez sur Partager le vôtre. Fade vérifie tout de suite qu'il marche pour tout le monde. Le studio le regarde, puis chacun peut l'ajouter. Vos photos ne sont jamais envoyées.",
      },
      ja: {
        title: "プリセットとエフェクトを共有",
        text: "「モジュール」で「自作のものを共有」を押すと、だれでも使えるかを Fade がその場で確認します。スタジオの確認後、だれでも追加できるようになります。写真が送られることはありません。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "An arrow to select, a hand to move",
        text: "Both are in the bar over the photo. The arrow (V) selects steps and pulls at their shapes. The hand (H) only moves the photo, whatever lies on it. Hold Space to have the hand for a moment. Rest on a button of the bar to read its key.",
      },
      fr: {
        title: "Une flèche pour sélectionner, une main pour déplacer",
        text: "Les deux sont dans la barre sur la photo. La flèche (V) sélectionne les étapes et ajuste leurs formes. La main (H) ne fait que déplacer la photo, quoi qu’il y ait dessus. Maintenez Espace pour prendre la main un instant. Survolez un bouton de la barre pour lire sa touche.",
      },
      ja: {
        title: "矢印で選択、手のひらで移動",
        text: "どちらも写真の上のバーにあります。矢印（V）はステップを選び、その形を調整します。手のひら（H）は、上に何があっても写真だけを動かします。スペースキーを押している間だけ手のひらにすることもできます。バーのボタンにマウスを重ねると、キーがわかります。",
      },
    },
    picture: {
      src: hand,
      alt: {
        en: "The bar over a photo, with the hand in use beside the arrow.",
        fr: "La barre sur une photo, avec la main active à côté de la flèche.",
        ja: "写真の上のバー。矢印の隣で手のひらが使われています。",
      },
    },
  },
  {
    doneOn: "2026-12-31",
    words: {
      en: {
        title: "One name for the assistant",
        text: "What answers when you ask for an edit is the assistant, everywhere in Fade. Its settings are under Assistant, and Claude or another app is connected there too.",
      },
      fr: {
        title: "Un seul nom pour l'assistant",
        text: "Ce qui répond quand vous demandez une retouche s'appelle l'assistant, partout dans Fade. Ses réglages sont sous Assistant, et c'est aussi là que se connecte Claude ou une autre app.",
      },
      ja: {
        title: "アシスタントの呼び名を一つに",
        text: "言葉で編集するときに答えるのは、Fade のどこでも「アシスタント」です。設定も「アシスタント」にあり、Claude などのアプリもそこから接続します。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "One page for all modules",
        text: "Modules, at the top of the window, shows everything Fade is made of and everything you can add, each on your photo before and after. Drag the line to compare, press a module to try it, and turn any of it off right there. On a phone, press Fade at the top, then Modules.",
      },
      fr: {
        title: "Tous les modules sur une page",
        text: "Modules, en haut de la fenêtre, montre tout ce dont Fade est fait et tout ce que vous pouvez ajouter, chacun sur votre photo, avant et après. Faites glisser la ligne pour comparer, appuyez sur un module pour l'essayer, et désactivez ce que vous voulez sur place. Sur téléphone, appuyez sur Fade en haut, puis sur Modules.",
      },
      ja: {
        title: "すべてのモジュールを 1 ページに",
        text: "ウィンドウ上部の「モジュール」に、Fade を作るすべての部品と追加できるものが、あなたの写真での適用前と適用後と一緒に並びます。線を動かすと比べられ、モジュールを押すと試せます。その場でオフにもできます。スマートフォンでは、上部の「Fade」を押してから「モジュール」を押します。",
      },
    },
    picture: {
      src: modules,
      alt: {
        en: "The modules, each on the open photo, without it on the left of a line and with it on the right",
        fr: "Les modules, chacun sur la photo ouverte, sans lui à gauche d'une ligne et avec lui à droite",
        ja: "開いている写真で各モジュールを見せる一覧。線の左が適用前、右が適用後",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Keep your photos and edits in Boites",
        text: "Boites is the studio's new place for files, with folders, a search and a bin. In Settings, under Drive, connect it once: allow it in the window that opens, and your photos stay open. Folders that you have in Transfert still open.",
      },
      fr: {
        title: "Gardez vos photos et retouches dans Boites",
        text: "Boites est le nouvel endroit du studio pour vos fichiers, avec des dossiers, une recherche et une corbeille. Dans les paramètres, sous Drive, connectez-le une fois : autorisez-le dans la fenêtre qui s'ouvre, et vos photos restent ouvertes. Les dossiers que vous avez dans Transfert s'ouvrent toujours.",
      },
      ja: {
        title: "写真と編集を Boites に保存",
        text: "Boites は、フォルダー、検索、ごみ箱を備えた、スタジオの新しいファイル置き場です。設定の「ドライブ」で一度接続してください。許可を求めるウィンドウが開き、写真は開いたままです。Transfert にあるフォルダーも、これまでどおり開けます。",
      },
    },
    picture: {
      src: boites,
      alt: {
        en: "The settings of Fade, with Boites connected as the drive",
        fr: "Les paramètres de Fade, avec Boites connecté comme drive",
        ja: "Fade の設定。ドライブとして Boites に接続済み",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See nothing but your photos in the Library",
        text: "Press a photo to edit it, or tick the circle in its corner to choose it: stars, marks and the rest come up in one bar. All, Picked, Rejected and Edited show just those. Press Details for the rest.",
      },
      fr: {
        title: "Rien que vos photos dans la Galerie",
        text: "Appuyez sur une photo pour la retoucher, ou cochez le rond dans son coin pour la choisir : étoiles, marques et le reste apparaissent dans une seule barre. Toutes, Retenues, Rejetées et Retouchées n'affichent que celles-là. Le reste est dans Détails.",
      },
      ja: {
        title: "ライブラリに写真だけを表示",
        text: "写真を押すと編集、角の丸にチェックを付けると選択です。選ぶと、星や採用などの操作が 1 つのバーに出ます。「すべて」「採用」「不採用」「編集済み」で表示を切り替え、そのほかは「詳細」から開けます。",
      },
    },
    picture: {
      src: library,
      alt: {
        en: "The Library, filled with photos, and over them the tabs and Add photos",
        fr: "La Galerie remplie de photos, avec au-dessus les onglets et Ajouter des photos",
        ja: "写真が並ぶライブラリ。上にタブと「写真を追加」",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Fade starts with your projects",
        text: "Fade's first page is always your projects, and each one has an address of its own. A refresh keeps the same project, photo and filter, and two tabs can each have another project.",
      },
      fr: {
        title: "Fade commence par vos projets",
        text: "La première page de Fade est toujours celle de vos projets, et chacun a sa propre adresse. Après une actualisation, vous retrouvez le même projet, la même photo et le même filtre, et deux onglets peuvent avoir chacun un autre projet.",
      },
      ja: {
        title: "Fade はプロジェクトから始まります",
        text: "Fade の最初のページは、いつもプロジェクトの一覧です。プロジェクトごとにアドレスがあるので、再読み込みしても同じプロジェクト、写真、絞り込みのままです。タブごとに別のプロジェクトを開くこともできます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Versions beside the photo, in Export too",
        text: "Versions has its place on the left of the photo in Edit and now in Export, where the one you choose is the one that is exported. Versions you pinned stand in a box of their own on top. Tabs that don't fit scroll with the wheel or a finger.",
      },
      fr: {
        title: "Les versions à côté de la photo, aussi à l'export",
        text: "Les versions ont leur place à gauche de la photo dans Retouche, et maintenant dans Export : celle que vous choisissez est celle qui est exportée. Celles que vous épinglez ont leur propre cadre en haut. Les onglets qui n'ont pas la place défilent avec la molette ou le doigt.",
      },
      ja: {
        title: "バージョンを写真の横に、書き出しでも",
        text: "バージョンは編集画面で写真の左にあり、書き出し画面にも加わりました。選んだバージョンがそのまま書き出されます。ピン留めしたバージョンは、上の枠にまとまります。入りきらないタブは、ホイールや指でスクロールできます。",
      },
    },
    picture: {
      src: exporting,
      alt: {
        en: "Export, with the versions on the left of the photo and the file on the right",
        fr: "L'export, avec les versions à gauche de la photo et le fichier à droite",
        ja: "書き出し画面。写真の左にバージョン、右にファイルの設定",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Your ratings are in your photos",
        text: "Stars and flags you give in Fade now go into the photo itself, or into a TIFF beside a RAW, so other apps can show them too. Your browser needs your permission first. Fade writes only the rating, checks the whole photo after it, and never changes a RAW.",
      },
      fr: {
        title: "Vos notes sont dans vos photos",
        text: "Les étoiles et les marques que vous donnez dans Fade vont maintenant dans la photo, ou dans un TIFF à côté d'un RAW : d'autres applications peuvent les montrer aussi. Votre navigateur a d'abord besoin de votre accord. Fade n'écrit que la note, vérifie ensuite toute la photo et ne modifie jamais un RAW.",
      },
      ja: {
        title: "評価が写真の中に入ります",
        text: "Fade で付けた星と印が、写真そのもの、または RAW の横の TIFF に書き込まれ、ほかのアプリでも表示できます。最初にブラウザーが確認します。Fade は評価だけを書き込み、その後写真全体を確かめます。RAW は変更しません。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See the stars from your camera",
        text: "The library now shows the stars that your photos already have, from your camera or from another app that writes them into the photo.",
      },
      fr: {
        title: "Retrouvez les étoiles de votre appareil",
        text: "La bibliothèque montre maintenant les étoiles que vos photos ont déjà, données par votre appareil ou par une autre application qui les écrit dans la photo.",
      },
      ja: {
        title: "カメラで付けた星をそのまま表示",
        text: "カメラやほかのアプリが写真に書き込んだ星が、ライブラリに表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Take your steps to another editor, and back",
        text: "A TIFF can now have each of your steps as a layer, with its name and mask, for editors that read Photoshop's layers. Choose TIFF in Export and turn on Layers. The file gets much larger, and whoever opens it can also see the photo without your edits.",
      },
      fr: {
        title: "Emportez vos étapes dans un autre éditeur, et reprenez-les",
        text: "Un TIFF peut maintenant contenir chacune de vos étapes comme calque, avec son nom et son masque, pour les éditeurs qui lisent les calques de Photoshop. Dans Exporter, choisissez TIFF et activez Calques. Le fichier devient bien plus gros, et la personne qui l'ouvre peut aussi voir la photo sans vos retouches.",
      },
      ja: {
        title: "ステップをほかの編集ソフトへ、そしてまた Fade へ",
        text: "TIFF に各ステップを名前とマスク付きのレイヤーとして保存できるようになりました。Photoshop のレイヤーを読めるソフトで開けます。書き出しで TIFF を選び、「レイヤー」をオンにしてください。ファイルはかなり大きくなり、受け取った人は編集前の写真も見られます。",
      },
    },
    picture: {
      src: layers,
      alt: {
        en: "A photo in Export, with the format TIFF and Layers turned on",
        fr: "Une photo dans Exporter, avec le format TIFF et les calques activés",
        ja: "書き出し画面の写真。形式は TIFF で、レイヤーがオン",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See what a preset does to your sliders",
        text: "Rest the mouse on a preset under the photo. The sliders, wheels and curves move to what it does, together with the photo, and go back when you leave. Nothing changes until you press it.",
      },
      fr: {
        title: "Voyez ce qu'un préréglage fait à vos curseurs",
        text: "Laissez la souris sur un préréglage sous la photo. Les curseurs, les roues et les courbes bougent en même temps que la photo, puis reviennent quand vous le quittez. Rien ne change tant que vous n'appuyez pas.",
      },
      ja: {
        title: "プリセットでスライダーがどう動くかを見る",
        text: "写真の下のプリセットにマウスを重ねると、写真と一緒にスライダー、ホイール、カーブも動きます。離すと元に戻り、押すまでは何も変わりません。",
      },
    },
    picture: {
      src: presetSliders,
      alt: {
        en: "The mouse rests on a preset. The photo and the sliders beside it show what it does.",
        fr: "La souris est sur un préréglage. La photo et les curseurs à côté montrent ce qu'il fait.",
        ja: "プリセットにマウスを重ねたところ。写真と横のスライダーに効果が表れている。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Group the tools your way",
        text: "Frame, Color and Effects are now tabs on top of the tools, so the effects are always in sight. Drag any tool of Color or Effects by its name to have it on its own or in another group. The plus beside the tabs makes a group with a name of yours.",
      },
      fr: {
        title: "Groupez les outils à votre façon",
        text: "Cadrage, Couleur et Effets sont maintenant des onglets au-dessus des outils : les effets restent toujours visibles. Faites glisser un outil de Couleur ou d'Effets par son nom pour l'isoler ou le mettre dans un autre groupe. Le plus à côté des onglets crée un groupe qui porte le nom de votre choix.",
      },
      ja: {
        title: "ツールを好きなグループに",
        text: "構図、カラー、効果がツールの上のタブになり、効果がいつも見えるようになりました。カラーと効果のツールは、名前をドラッグして単独のパネルにしたり、別のグループに移したりできます。タブの横の「＋」で、好きな名前のグループを作れます。",
      },
    },
    picture: {
      src: group,
      alt: {
        en: "A new group: its name, and the tools of Color and Effects to tick",
        fr: "Un nouveau groupe : son nom, et les outils de Couleur et d'Effets à cocher",
        ja: "新しいグループの画面。名前と、カラーや効果のツールを選ぶ欄",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "RAW photos of Sony cameras, and more of Fujifilm",
        text: "Fade now develops Sony RAW files (.ARW), and the compressed ones of Fujifilm. Each camera gets its own colors, and the lens correction in the file straightens lines, brightens corners and takes off color fringes. If a file is damaged, Fade tells you.",
      },
      fr: {
        title: "Les RAW de Sony, et plus de ceux de Fujifilm",
        text: "Fade développe maintenant les fichiers RAW de Sony (.ARW), et ceux de Fujifilm qui sont compressés. Chaque appareil a ses propres couleurs, et la correction d'objectif du fichier redresse les lignes, éclaircit les coins et enlève les franges de couleur. Si un fichier est abîmé, Fade vous le dit.",
      },
      ja: {
        title: "ソニーの RAW と、富士フイルムの圧縮 RAW に対応",
        text: "ソニーの RAW ファイル（.ARW）と、富士フイルムの圧縮 RAW を現像できるようになりました。カメラごとの色を使い、ファイル内のレンズ補正で歪み、周辺の暗さ、色のにじみを直します。ファイルが壊れているときはお知らせします。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Choose the assistant's model from one list",
        text: "Settings has one place for it now, called Assistant. The model of your browser and those of your accounts are in the same list, and the one you choose answers. You can sign in with Hugging Face too, right below the photo, and the window closes by itself. Pasted keys for Claude and Gemini are gone: Fade erased them from this browser, and you can delete them at the provider. What a sign-in gives is now encrypted on your device, so please sign in once more.",
      },
      fr: {
        title: "Choisissez le modèle de l'assistant dans une seule liste",
        text: "Tout est maintenant au même endroit dans les paramètres, sous Assistant. Le modèle de votre navigateur et ceux de vos comptes sont dans la même liste, et c'est celui que vous choisissez qui répond. Vous pouvez aussi vous connecter avec Hugging Face, juste sous la photo, et la fenêtre se ferme toute seule. Les clés collées pour Claude et Gemini disparaissent : Fade les a effacées de ce navigateur, et vous pouvez les supprimer chez le fournisseur. Ce que donne une connexion est maintenant chiffré sur votre appareil : reconnectez-vous une fois.",
      },
      ja: {
        title: "アシスタントのモデルを一つの一覧から選ぶ",
        text: "設定の「アシスタント」にまとまりました。ブラウザーのモデルもアカウントのモデルも同じ一覧にあり、選んだモデルが答えます。写真のすぐ下から Hugging Face でもログインでき、ウィンドウは自動で閉じます。貼り付けた Claude と Gemini のキーは使えなくなり、このブラウザーから消去しました。不要なキーは提供元で削除してください。ログイン情報は端末内で暗号化されるようになったため、もう一度ログインしてください。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See at once whether something is wrong",
        text: "Settings, then Troubleshooting, now starts with the answer: all is well, or what needs attention and what helps. The numbers and errors behind it are under Technical details.",
      },
      fr: {
        title: "Voyez tout de suite si quelque chose ne va pas",
        text: "Dans les réglages, Dépannage commence maintenant par la réponse : tout va bien, ou bien ce qui est à vérifier et ce qui aide. Les chiffres et les erreurs sont sous Détails techniques.",
      },
      ja: {
        title: "問題があるか、ひと目でわかる",
        text: "設定の「トラブルシューティング」で、最初に答えが見えます。問題がないか、あれば何を確認し、どうすればよいかを表示します。数値やエラーは「技術的な詳細」にあります。",
      },
    },
    picture: {
      src: troubleshooting,
      alt: {
        en: "Troubleshooting, with one thing that needs attention and a button that helps",
        fr: "Dépannage, avec un point à vérifier et un bouton qui aide",
        ja: "確認が必要な項目と、対処するボタンが表示された「トラブルシューティング」",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Fade starts with your projects",
        text: "Fade's first page is always your projects, and each one has an address of its own. A refresh keeps the same project, photo and filter, and two tabs can each have another project.",
      },
      fr: {
        title: "Fade commence par vos projets",
        text: "La première page de Fade est toujours celle de vos projets, et chacun a sa propre adresse. Après une actualisation, vous retrouvez le même projet, la même photo et le même filtre, et deux onglets peuvent avoir chacun un autre projet.",
      },
      ja: {
        title: "Fade はプロジェクトから始まります",
        text: "Fade の最初のページは、いつもプロジェクトの一覧です。プロジェクトごとにアドレスがあるので、再読み込みしても同じプロジェクト、写真、絞り込みのままです。タブごとに別のプロジェクトを開くこともできます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Tick the photos you want",
        text: "Every photo in the library has a circle in its corner. Press it to choose the photo, on a computer and on a phone. The cross beside the count unselects all. The button Choose several is gone.",
      },
      fr: {
        title: "Cochez les photos que vous voulez",
        text: "Dans la bibliothèque, chaque photo a un rond dans son coin. Appuyez dessus pour choisir la photo, sur un ordinateur comme sur un téléphone. La croix à côté du nombre désélectionne tout. Le bouton En choisir plusieurs a disparu.",
      },
      ja: {
        title: "写真にチェックを付けて選択",
        text: "ライブラリの写真の角に丸が付きました。押すと写真を選べます。パソコンでもスマートフォンでも同じです。枚数の横の×で、選択をすべて解除できます。「複数選択」ボタンはなくなりました。",
      },
    },
    picture: {
      src: several,
      alt: {
        en: "The Library with two of three photos chosen",
        fr: "La Galerie, avec deux photos choisies sur trois",
        ja: "3 枚のうち 2 枚を選んだライブラリ",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Bring in photos from a Transfert link",
        text: "Another app can now lead you here with the photos of a link. Fade copies them into a project on this device, so they are still there when the link has ended.",
      },
      fr: {
        title: "Importez les photos d'un lien Transfert",
        text: "Une autre app peut maintenant vous amener ici avec les photos d'un lien. Fade les copie dans un projet sur cet appareil : elles y restent après la fin du lien.",
      },
      ja: {
        title: "Transfert のリンクから写真を取り込む",
        text: "ほかのアプリから、リンクの写真を持って Fade に来られるようになりました。写真はこの端末のプロジェクトにコピーされるので、リンクの期限が過ぎても残ります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Open the photos of your computer on your phone",
        text: "While Fade is open on both, a new project can use a folder of another device of yours. They go straight from one to the other.",
      },
      fr: {
        title: "Ouvrez les photos de votre ordinateur sur votre téléphone",
        text: "Tant que Fade est ouvert sur les deux, un nouveau projet peut utiliser un dossier d'un autre de vos appareils. Elles vont directement de l'un à l'autre.",
      },
      ja: {
        title: "パソコンの写真をスマートフォンで開く",
        text: "両方の端末で Fade を開いている間、新しいプロジェクトで別の端末のフォルダーを使えます。写真は端末から端末へ直接送られます。",
      },
    },
    picture: {
      src: newProject,
      alt: {
        en: "A new project, with a button to choose photos from another device",
        fr: "Un nouveau projet, avec un bouton pour choisir les photos d'un autre appareil",
        ja: "別の端末から写真を選ぶボタンがある、新しいプロジェクトの画面",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Edits reach every chosen photo",
        text: "With several photos chosen, each edit goes to all of them. There is no switch to look for any more. Press the cross to edit one photo again.",
      },
      fr: {
        title: "Vos retouches touchent toutes les photos choisies",
        text: "Quand vous choisissez plusieurs photos, chaque retouche s'applique à toutes. Il n'y a plus d'interrupteur à chercher. Appuyez sur la croix pour revenir à une seule photo.",
      },
      ja: {
        title: "選んだすべての写真に編集が反映",
        text: "複数の写真を選ぶと、編集は常にすべてに反映されます。切り替えスイッチはなくなりました。1 枚だけの編集に戻るには×を押します。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Buttons in a clearer order",
        text: "With several photos chosen, what is chosen comes first, and then what you do with it. On a phone that leaves more room for the photo. The buttons for zoom and crop stand in groups.",
      },
      fr: {
        title: "Des boutons mieux rangés",
        text: "Quand vous choisissez plusieurs photos, le choix vient d'abord, puis ce que vous en faites. Sur un téléphone, la photo y gagne de la place. Les boutons du zoom et du recadrage sont groupés.",
      },
      ja: {
        title: "ボタンの並びを整理",
        text: "複数の写真を選ぶと、まず選択のボタン、次に編集のボタンが並びます。スマートフォンでは写真がより大きく表示されます。ズームと切り抜きのボタンもまとめました。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Simpler steps",
        text: "The next step is added where it goes, at the end of the graph: press Add step there. What can be done with a step is behind the three dots on it. A crop needs no Done any more, and a mouse that rests on a small picture shows that step or version on the photo.",
      },
      fr: {
        title: "Des étapes plus simples",
        text: "L'étape suivante s'ajoute là où elle va, au bout du graphe : appuyez-y sur Ajouter une étape. Ce qu'on peut faire d'une étape est derrière ses trois points. Un recadrage n'a plus besoin de Terminé, et la souris posée sur une petite image montre cette étape ou cette version sur la photo.",
      },
      ja: {
        title: "ステップがもっと簡単に",
        text: "次のステップは、グラフの最後にある「ステップを追加」からその場所に追加できます。ステップの操作は、ステップの「…」から行えます。切り抜きに「完了」は要らなくなり、小さな写真にマウスを置くと、そのステップやバージョンが写真に表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Double-click to rename, right-click for more",
        text: "Double-click the name of a project, a step, a preset or a layout of yours to change it, or the number of a slider to type a value. A right click on a project, a step, a photo, a version, a preset or a layout shows what you can do.",
      },
      fr: {
        title: "Double-cliquez pour renommer, clic droit pour le reste",
        text: "Double-cliquez sur le nom d'un projet, d'une étape, d'un de vos préréglages ou d'une de vos dispositions pour le changer, ou sur le nombre d'un curseur pour saisir une valeur. Un clic droit sur un projet, une étape, une photo, une version, un préréglage ou une disposition montre ce que vous pouvez faire.",
      },
      ja: {
        title: "ダブルクリックで名前を変更、右クリックでメニュー",
        text: "プロジェクト、ステップ、自分のプリセットやレイアウトの名前をダブルクリックすると変更できます。スライダーの数値をダブルクリックすると、値を入力できます。写真やバージョンなどを右クリックすると、できることが表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See which version you exported",
        text: "Under Versions, the version you exported now says when, and whether the photo has changed since.",
      },
      fr: {
        title: "Voyez quelle version vous avez exportée",
        text: "Dans Versions, la version exportée indique maintenant quand elle l'a été, et si la photo a changé depuis.",
      },
      ja: {
        title: "書き出したバージョンがわかる",
        text: "「バージョン」で、書き出したバージョンにその日時と、その後に写真が変わったかどうかが表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Projects open in the Library",
        text: "A project opens with all its photos, with the last one you worked on in view. Press a photo to edit it.",
      },
      fr: {
        title: "Les projets s'ouvrent dans la Galerie",
        text: "Un projet s'ouvre avec toutes ses photos, à l'endroit de la dernière sur laquelle vous avez travaillé. Appuyez sur une photo pour la retoucher.",
      },
      ja: {
        title: "プロジェクトはライブラリで開きます",
        text: "プロジェクトを開くとすべての写真が並び、最後に作業した写真の位置が表示されます。写真を押すと編集できます。",
      },
    },
    picture: {
      src: library,
      alt: {
        en: "The Library, with all photos of a project",
        fr: "La Galerie, avec toutes les photos d'un projet",
        ja: "プロジェクトのすべての写真が並ぶライブラリ",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Drag the photo wherever you like",
        text: "Drag the photo with the mouse to move it, past its edges too. On a phone, zoom in first. While you paint or heal, hold Space and drag, or use two fingers. Fit puts the photo back.",
      },
      fr: {
        title: "Déplacez la photo où vous voulez",
        text: "Faites glisser la photo avec la souris, même au-delà de ses bords. Sur un téléphone, zoomez d'abord. Pendant que vous peignez ou corrigez, maintenez la barre d'espace, ou utilisez deux doigts. Ajuster remet la photo en place.",
      },
      ja: {
        title: "写真を好きな位置へドラッグ",
        text: "写真をマウスでドラッグすると、端の外まで動かせます。スマートフォンでは先に拡大してください。ブラシや修正の途中では、スペースキーを押しながらドラッグするか、2 本の指で動かします。「全体を表示」で元の位置に戻ります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "A picture on every version",
        text: "Each version now shows a small picture of the photo as it was, so you can find the one you want by eye.",
      },
      fr: {
        title: "Une image pour chaque version",
        text: "Chaque version montre maintenant une petite image de la photo telle qu'elle était, pour retrouver d'un coup d'œil celle que vous cherchez.",
      },
      ja: {
        title: "バージョンごとの小さな写真",
        text: "各バージョンに、そのときの写真が小さく表示されるようになりました。探しているバージョンが見てすぐわかります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See the photo without edits",
        text: "Press Photo, the first step in the graph, to see the photo as it was taken. Press it again, or choose a step, and your edits are back.",
      },
      fr: {
        title: "Voyez la photo sans retouches",
        text: "Appuyez sur Photo, au début du graphe, pour voir la photo telle qu'elle a été prise. Appuyez encore, ou choisissez une étape, et vos retouches reviennent.",
      },
      ja: {
        title: "編集前の写真を見る",
        text: "グラフの最初にある「写真」を押すと、撮影したままの写真が見られます。もう一度押すか、ステップを選ぶと、編集が戻ります。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Export and Guide are tabs",
        text: "They are at the top of the window, beside Library and Edit, and no longer among the panels. On a phone, Export is at the foot of every page, and the guide is behind the name Fade at the top.",
      },
      fr: {
        title: "Export et Guide sont des onglets",
        text: "Ils sont en haut de la fenêtre, à côté de Galerie et Retouche, et non plus parmi les panneaux. Sur téléphone, Export est en bas de chaque page, et le guide derrière le nom Fade, en haut.",
      },
      ja: {
        title: "書き出しとガイドがタブに",
        text: "パネルの中ではなく、ウィンドウの上のライブラリと編集の横にあります。スマートフォンでは、書き出しはどのページでも下に、ガイドは上の「Fade」の名前を押すと出ます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Find lint on clothes",
        text: "Fade looks for small spots on what people wear and covers them. In Retouch, press Heal spots, then Find lint. Check the result, as it can take a button for lint.",
      },
      fr: {
        title: "Trouvez les peluches sur les vêtements",
        text: "Fade cherche les petites taches sur les vêtements et les couvre. Dans Retouche, commencez à corriger, puis appuyez sur Chercher les peluches. Vérifiez le résultat, car un bouton peut passer pour une peluche.",
      },
      ja: {
        title: "服のほこりを探す",
        text: "服の上の小さな点を探して、周りの布で覆います。レタッチで修正を始めてから「服のほこりを探す」を押してください。ボタンをほこりと間違えることもあるので、結果を確かめてください。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Share a project from Fade",
        text: "Make a project under Shared projects, invite people by their address, and say who can add photos and who can only look.",
      },
      fr: {
        title: "Partagez un projet depuis Fade",
        text: "Créez un projet dans Projets partagés, invitez des personnes par leur adresse, et dites qui peut ajouter des photos et qui peut seulement regarder.",
      },
      ja: {
        title: "Fade からプロジェクトを共有",
        text: "「共有プロジェクト」でプロジェクトを作り、メールアドレスで招待して、写真を追加できる人と見るだけの人を選べます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "The same bar at the foot of every page",
        text: "On a phone, Projects, Library and Edit are always there. Frame, Color, Effects and Export are in a row above them while you edit. The guide is in the settings.",
      },
      fr: {
        title: "La même barre en bas de chaque page",
        text: "Sur téléphone, Projets, Galerie et Retouche sont toujours là. Cadrage, Couleur, Effets et Export sont sur une ligne au-dessus pendant la retouche. Le guide est dans les réglages.",
      },
      ja: {
        title: "どのページでも同じ下のバー",
        text: "スマートフォンでは、プロジェクト、ライブラリ、編集がいつも下に並びます。構図、カラー、効果、書き出しは、編集中にその上の列に出ます。ガイドは設定にあります。",
      },
    },
    picture: {
      src: phone,
      alt: {
        en: "Three pages of Fade on a phone, with the same bar at the foot",
        fr: "Trois pages de Fade sur téléphone, avec la même barre en bas",
        ja: "下に同じバーがある、スマートフォンの Fade の 3 つのページ",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Sign in to ask for an edit",
        text: "No key to copy any more: press Sign in with OpenRouter in the settings, and choose a model for the assistant. Some are free, up to a daily limit. Your photos are not sent.",
      },
      fr: {
        title: "Connectez-vous pour demander une retouche",
        text: "Plus de clé à copier : appuyez sur Se connecter avec OpenRouter dans les paramètres, et choisissez un modèle pour l'assistant. Certains sont gratuits, jusqu'à une limite par jour. Vos photos ne sont pas envoyées.",
      },
      ja: {
        title: "ログインして言葉で編集",
        text: "キーをコピーする必要はもうありません。設定で「OpenRouter でログイン」を押して、アシスタントのモデルを選ぶだけです。1 日の上限まで無料のモデルもあります。写真は送信されません。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See your colors larger on a phone",
        text: "The four charts that show the light and colors of a photo are now tools of their own in Color, each with all the room under the photo.",
      },
      fr: {
        title: "Voyez mieux vos couleurs sur téléphone",
        text: "Les quatre graphiques qui montrent la lumière et les couleurs d'une photo sont maintenant des outils à part dans Couleur, chacun avec toute la place sous la photo.",
      },
      ja: {
        title: "スマートフォンで色のグラフを大きく",
        text: "写真の明るさと色を表す 4 つのグラフが、それぞれ「カラー」のツールになりました。写真の下を広く使って表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Fade says why something failed",
        text: "When a photo can't be opened, saved or exported, Fade tells you the reason and what you can do about it.",
      },
      fr: {
        title: "Fade dit pourquoi ça n'a pas marché",
        text: "Quand une photo ne peut pas être ouverte, enregistrée ou exportée, Fade vous en donne la raison et ce que vous pouvez faire.",
      },
      ja: {
        title: "うまくいかない理由を表示",
        text: "写真を開く、保存する、書き出すことができないとき、その理由とできることを Fade がお知らせします。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Choose a layout by its picture",
        text: "The Layouts button shows a drawing of each arrangement of panels: a simple one, and one for color. Save your own beside them.",
      },
      fr: {
        title: "Choisissez une disposition sur son dessin",
        text: "Le bouton des dispositions montre un dessin de chaque arrangement de panneaux : un simple, et un pour la couleur. Enregistrez les vôtres à côté.",
      },
      ja: {
        title: "図を見てレイアウトを選ぶ",
        text: "「レイアウト」ボタンで、パネルの並べ方が図で表示されます。シンプルなものと、カラー用があります。自分の並べ方も保存できます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Change brightness, keep the colors",
        text: "The tone curve has a new choice, Brightness. It makes a photo lighter or darker and leaves how colorful it is.",
      },
      fr: {
        title: "Changez la luminosité, gardez les couleurs",
        text: "La courbe de tons a un nouveau choix, Lumière. Il éclaircit ou assombrit la photo sans changer l'intensité de ses couleurs.",
      },
      ja: {
        title: "色はそのままで明るさを変える",
        text: "トーンカーブに「明るさ」が加わりました。色の鮮やかさはそのままで、写真を明るく、または暗くできます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Pick a color for a curve",
        text: "Press Pick from the photo beside a curve, then a color in your photo. The curve gets a point for just that color.",
      },
      fr: {
        title: "Prélevez une couleur pour une courbe",
        text: "Appuyez sur Prélever sur la photo près d'une courbe, puis sur une couleur de la photo. La courbe reçoit un point pour cette couleur.",
      },
      ja: {
        title: "写真の色をカーブに拾う",
        text: "カーブの横の「写真から選ぶ」を押してから、写真の色を押すと、その色のポイントがカーブに付きます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Bend a color curve anywhere",
        text: "Press a hue or saturation curve where you like to put a point there, and drag it. Each point can also be removed.",
      },
      fr: {
        title: "Courbez une couleur où vous voulez",
        text: "Appuyez où vous voulez sur une courbe de teinte ou de saturation pour y mettre un point, puis faites-le glisser. Chaque point peut aussi être supprimé.",
      },
      ja: {
        title: "色のカーブを好きな場所で曲げる",
        text: "色相や彩度のカーブの好きな場所を押すとポイントが付き、ドラッグして動かせます。ポイントは削除もできます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Color hair, clothes and eyes",
        text: "Give hair, clothes or eyes another color, and bleach dark hair first if you need to. You can also fill in eyebrows, and add eyeliner and contour. Press Retouch people.",
      },
      fr: {
        title: "Colorez cheveux, vêtements et yeux",
        text: "Donnez une autre couleur aux cheveux, aux vêtements ou aux yeux, et décolorez d'abord les cheveux foncés s'il le faut. Vous pouvez aussi remplir les sourcils, et ajouter un trait d'eye-liner ou un contouring. Appuyez sur Retoucher les personnes.",
      },
      ja: {
        title: "髪、服、目の色を変える",
        text: "髪、服、目を別の色にできます。暗い髪は先に脱色することもできます。眉を描き足したり、アイラインやシェーディングを加えることもできます。「人物をレタッチ」を押してください。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Presets under the photo",
        text: "Press Presets next to Photos to see each one on your own photo, and choose how strong it is. Save this keeps your edits as a preset for other photos.",
      },
      fr: {
        title: "Les préréglages sous la photo",
        text: "Appuyez sur Préréglages à côté de Photos pour voir chacun sur votre photo, et choisissez son intensité. Vos retouches s'enregistrent aussi comme préréglage pour d'autres photos.",
      },
      ja: {
        title: "写真の下にプリセット",
        text: "「写真」の隣の「プリセット」を押すと、それぞれの効果を自分の写真で見比べ、強さを選べます。自分の編集をプリセットとして保存し、ほかの写真にも使えます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Ask for an edit without Chrome's model",
        text: "Add a key of your own for Claude or Gemini in the settings, and ask the assistant for an edit on a phone too, wherever Fade can edit photos. The key stays in that browser, and your photos are not sent.",
      },
      fr: {
        title: "Demandez une retouche sans le modèle de Chrome",
        text: "Ajoutez votre propre clé pour Claude ou Gemini dans les paramètres, et demandez une retouche à l'assistant sur téléphone aussi, partout où Fade peut retoucher les photos. La clé reste dans ce navigateur, et vos photos ne sont pas envoyées.",
      },
      ja: {
        title: "Chrome のモデルがなくても言葉で編集",
        text: "設定で Claude か Gemini の自分のキーを追加すると、スマートフォンでも、Fade で写真を編集できるブラウザーなら言葉で編集できます。キーはそのブラウザーにだけ保存され、写真は送信されません。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Say how a photo should change",
        text: "Press Ask for an edit and write what you want, such as warmer, with softer shadows. The assistant on your own device moves the sliders. For now it needs Chrome on a computer.",
      },
      fr: {
        title: "Dites comment la photo doit changer",
        text: "Appuyez sur Demander une retouche et écrivez ce que vous voulez, par exemple plus chaud, avec des ombres plus douces. L'assistant sur votre appareil déplace les curseurs. Pour l'instant, il faut Chrome sur un ordinateur.",
      },
      ja: {
        title: "言葉で写真を編集",
        text: "「言葉で編集」を押して、「もっと暖かく、影は柔らかく」のように書くと、お使いの端末のモデルがスライダーを動かします。今はパソコンの Chrome が必要です。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Matched colors are a step too",
        text: "When a photo takes the colors of another, the change is in a step that you can hide or remove. On a phone, Frame shows the steps too.",
      },
      fr: {
        title: "Les couleurs harmonisées sont aussi une étape",
        text: "Quand une photo prend les couleurs d'une autre, le changement est dans une étape que vous pouvez masquer ou retirer. Sur téléphone, Cadrage montre aussi les étapes.",
      },
      ja: {
        title: "色合わせもステップに",
        text: "ほかの写真に色を合わせると、その変更は隠したり消したりできるステップになります。スマートフォンでは「構図」にもステップが表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Try a plugin on your own photo",
        text: "The marketplace shows each plugin on your open photo, before and after. It now has presets too, which join your own under the photo.",
      },
      fr: {
        title: "Essayez un plugin sur votre photo",
        text: "Le catalogue montre chaque plugin sur votre photo ouverte, avant et après. Il propose aussi des préréglages, qui rejoignent les vôtres sous la photo.",
      },
      ja: {
        title: "プラグインを自分の写真で試す",
        text: "マーケットプレイスでは、開いている写真で各プラグインの効果を前後で比べられます。追加すると写真の下に並ぶプリセットも加わりました。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Change the shape of bodies",
        text: "Sliders for the shoulders, waist, hips, arms and legs, for everyone in the photo or for one person.",
      },
      fr: {
        title: "Modifiez la forme du corps",
        text: "Des curseurs pour les épaules, la taille, les hanches, les bras et les jambes, pour tout le monde ou pour une seule personne.",
      },
      ja: {
        title: "体の形を調整",
        text: "肩、ウエスト、腰、腕、脚をスライダーで調整できます。写真の全員にも、一人だけにも使えます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "See where a curve leads",
        text: "The colors behind a curve show what a point does. You can also weaken a tone curve, or hold its white and black.",
      },
      fr: {
        title: "Voyez où mène une courbe",
        text: "Les couleurs derrière une courbe montrent l'effet d'un point. Vous pouvez aussi atténuer une courbe de tons, ou limiter son blanc et son noir.",
      },
      ja: {
        title: "カーブの効果が見える",
        text: "カーブの背景の色で、点を動かした結果がわかります。トーンカーブを弱めたり、白と黒の範囲を抑えたりもできます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Projects come first",
        text: "Projects is now the first tab, on a phone too. A new project waits at the top of the page, marked as new, until you open it.",
      },
      fr: {
        title: "Les projets d'abord",
        text: "Projets est maintenant le premier onglet, sur téléphone aussi. Un nouveau projet vous attend en haut de la page, marqué comme nouveau, jusqu'à ce que vous l'ouvriez.",
      },
      ja: {
        title: "プロジェクトが最初のタブに",
        text: "スマートフォンでも「プロジェクト」が最初のタブになりました。新しいプロジェクトは、開くまで「新規」の印付きでページの一番上に表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Give photos stars and marks",
        text: "Rate a photo with a key or a tap, then show, order or choose photos by their stars. Sorting a shoot suggests stars, and which photos to edit first.",
      },
      fr: {
        title: "Donnez des étoiles et des marques à vos photos",
        text: "Notez une photo d'une touche ou d'un geste, puis affichez, classez ou choisissez les photos selon leurs étoiles. Le tri d'une séance propose des étoiles, et les photos à retoucher d'abord.",
      },
      ja: {
        title: "写真に星とマークをつける",
        text: "キーやタップで写真を評価し、星の数で絞り込み、並べ替え、選択ができます。撮影の仕分けでは、星の数と、先に編集するとよい写真も提案されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Arrange panels as tabs",
        text: "Drag the tab of a panel onto another to join them, or out of it to stand alone. Each scope, Export and the photo itself are panels too.",
      },
      fr: {
        title: "Rangez les panneaux en onglets",
        text: "Glissez l'onglet d'un panneau sur un autre pour les réunir, ou dehors pour le séparer. Chaque scope, l'export et la photo elle-même sont aussi des panneaux.",
      },
      ja: {
        title: "パネルをタブで整理",
        text: "パネルのタブを別のパネルにドラッグするとまとめられ、外に出すと独立します。各スコープ、書き出し、写真もパネルになりました。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Pin a version and write a note",
        text: "Pinned versions of a photo come first in the list, whichever fork you're in. Any version can have a note.",
      },
      fr: {
        title: "Épinglez une version et ajoutez une note",
        text: "Les versions épinglées d'une photo passent en tête de la liste, quelle que soit la variante ouverte. Chaque version peut avoir une note.",
      },
      ja: {
        title: "バージョンの固定とメモ",
        text: "固定したバージョンは、どのバリエーションを開いていてもリストの先頭に表示されます。どのバージョンにもメモを書けます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Export for print, web and HDR screens",
        text: "JPEG XL, AVIF and TIFF join the formats, with wider colors and HDR. You can also choose the size, the file names and which camera data to keep.",
      },
      fr: {
        title: "Exportez pour l'impression, le web et les écrans HDR",
        text: "JPEG XL, AVIF et TIFF rejoignent les formats, avec des couleurs plus étendues et le HDR. Vous choisissez aussi la taille, le nom des fichiers et les données de l'appareil à garder.",
      },
      ja: {
        title: "印刷、ウェブ、HDR 画面向けの書き出し",
        text: "JPEG XL、AVIF、TIFF に対応し、より広い色域と HDR で書き出せます。サイズ、ファイル名、残すカメラ情報も選べます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Change just one part of a photo",
        text: "Put a circle or a soft edge on the photo, then drag it where you want, larger or turned. The photo shows which part will change.",
      },
      fr: {
        title: "Changez une seule partie de la photo",
        text: "Posez un cercle ou un bord doux sur la photo, puis déplacez-le, agrandissez-le ou tournez-le. La photo montre la partie qui va changer.",
      },
      ja: {
        title: "写真の一部だけを変える",
        text: "写真の上に円ややわらかい境目を置いて、好きな場所や大きさ、向きに動かせます。変わる部分は写真に表示されます。",
      },
    },
    picture: {
      src: gradient,
      alt: {
        en: "A photo with a circle on it, and the part that changes in red",
        fr: "Une photo avec un cercle dessus, et en rouge la partie qui change",
        ja: "円が置かれ、変わる部分が赤く表示された写真",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Bend the tone curve freely",
        text: "Put points anywhere on the curve, for light or for each color. Sliders for a color now show where they lead.",
      },
      fr: {
        title: "Courbez librement les tons",
        text: "Posez des points où vous voulez sur la courbe, pour la lumière ou pour chaque couleur. Les curseurs de couleur montrent maintenant où ils mènent.",
      },
      ja: {
        title: "トーンカーブを自由に",
        text: "明るさや各色のカーブの好きな位置に点を置けます。色のスライダーには、動かす先の色が表示されます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Change the shape of faces",
        text: "Sliders for the face, jaw, chin, eyes, nose and mouth, for everyone in the photo or for one person.",
      },
      fr: {
        title: "Modifiez la forme des visages",
        text: "Des curseurs pour le visage, la mâchoire, le menton, les yeux, le nez et la bouche, pour tout le monde ou pour une seule personne.",
      },
      ja: {
        title: "顔の形を調整",
        text: "顔、あご、目、鼻、口をスライダーで調整できます。写真の全員にも、一人だけにも使えます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "An explanation beside each tool",
        text: "Press the question mark beside a tool or a panel to read what it does and how to use it.",
      },
      fr: {
        title: "Une explication à côté de chaque outil",
        text: "Appuyez sur le point d'interrogation d'un outil ou d'un panneau pour lire à quoi il sert et comment l'utiliser.",
      },
      ja: {
        title: "ツールごとの説明",
        text: "ツールやパネルの横にある「？」を押すと、できることと使い方を読めます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Your own keyboard shortcuts",
        text: "Change any shortcut in the settings. Fade tells you when the keys are already taken.",
      },
      fr: {
        title: "Vos propres raccourcis clavier",
        text: "Changez n'importe quel raccourci dans les réglages. Fade vous prévient quand les touches sont déjà prises.",
      },
      ja: {
        title: "キーボードショートカットを変更",
        text: "設定でどのショートカットも変更できます。すでに使われているキーは、Fade が知らせます。",
      },
    },
  },
  {
    doneOn: "2026-12-30",
    words: {
      en: {
        title: "Smoother sliders, and help when Fade is slow",
        text: "Sliders stay quick on photos with many edits. Troubleshooting, in the settings, shows what is slow or went wrong.",
      },
      fr: {
        title: "Des curseurs plus fluides, et de l'aide quand Fade ralentit",
        text: "Les curseurs restent rapides sur les photos très retouchées. Le dépannage, dans les réglages, montre ce qui est lent ou n'a pas marché.",
      },
      ja: {
        title: "なめらかなスライダーと、遅いときの手がかり",
        text: "編集の多い写真でも、スライダーがすばやく動きます。設定のトラブルシューティングで、遅い処理や起きた問題を確認できます。",
      },
    },
  },
  {
    doneOn: "2026-12-29",
    words: {
      en: {
        title: "Remove an object",
        text: "Paint over a stand, a cable or a passer-by, and Fade fills the place with what is around it.",
      },
      fr: {
        title: "Effacez un objet",
        text: "Peignez sur un pied, un câble ou un passant, et Fade remplit l'endroit avec ce qui l'entoure.",
      },
      ja: {
        title: "不要なものを消す",
        text: "スタンドやケーブル、通行人を塗ると、まわりに合わせて埋められます。",
      },
    },
    picture: {
      src: removed,
      alt: {
        en: "The same photo twice: with a cable in it, and without",
        fr: "La même photo deux fois : avec un câble, et sans",
        ja: "同じ写真の比較：ケーブルがあるものと、消したもの",
      },
    },
  },
  {
    doneOn: "2026-12-29",
    words: {
      en: {
        title: "Change a shape by hand",
        text: "Push, enlarge or shrink a sleeve, a wig or a prop, with the mouse or a finger.",
      },
      fr: {
        title: "Modifiez une forme à la main",
        text: "Poussez, agrandissez ou réduisez une manche, une perruque ou un accessoire, à la souris ou au doigt.",
      },
      ja: {
        title: "形を手で直す",
        text: "袖、ウィッグ、小道具などを、マウスや指で押したり、大きくしたり、小さくしたりできます。",
      },
    },
  },
  {
    doneOn: "2026-12-29",
    words: {
      en: {
        title: "Drag the steps of an edit",
        text: "In the graph, drag a step to another place, into a branch or out of it. Drag the background to look around.",
      },
      fr: {
        title: "Déplacez les étapes d'une retouche",
        text: "Dans le graphe, glissez une étape ailleurs, dans une branche ou hors d'elle. Glissez le fond pour vous déplacer.",
      },
      ja: {
        title: "編集のステップをドラッグ",
        text: "グラフでステップをドラッグして、別の場所や分岐の中、外へ動かせます。背景をドラッグすると表示位置が動きます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Retouch people in a few taps",
        text: "Fade finds the people in a photo by itself. Choose skin, eyes, teeth, makeup, hair or clothes, and change just that.",
      },
      fr: {
        title: "Retouchez les personnes en quelques gestes",
        text: "Fade trouve seul les personnes d'une photo. Choisissez la peau, les yeux, les dents, le maquillage, les cheveux ou les vêtements, et ne changez que cela.",
      },
      ja: {
        title: "人物を数タップでレタッチ",
        text: "写真の人物を Fade が自動で見つけます。肌、目、歯、メイク、髪、服から選んで、そこだけを変えられます。",
      },
    },
    picture: {
      src: retouchPeople,
      alt: {
        en: "A photo, and the list of what can be retouched",
        fr: "Une photo, et la liste de ce qu'on peut retoucher",
        ja: "写真と、レタッチできるものの一覧",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Change the backdrop",
        text: "Blur what is behind people, or replace it with a color or a photo of your own.",
      },
      fr: {
        title: "Changez l'arrière-plan",
        text: "Floutez ce qui est derrière les personnes, ou remplacez-le par une couleur ou une photo à vous.",
      },
      ja: {
        title: "背景を変える",
        text: "人物の後ろをぼかしたり、好きな色や自分の写真に置き換えたりできます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Sort a shoot",
        text: "Fade points out photos with closed eyes or little sharpness, and gives the others the colors of one photo you like.",
      },
      fr: {
        title: "Triez une séance",
        text: "Fade signale les photos aux yeux fermés ou peu nettes, et donne aux autres les couleurs d'une photo qui vous plaît.",
      },
      ja: {
        title: "撮影した写真の仕分け",
        text: "目を閉じている写真やピントの甘い写真を知らせます。気に入った一枚の色に、ほかの写真を合わせることもできます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Open the photos of a sortie",
        text: "Open the shared folder of a sortie in Fade, and send the finished photos back to it.",
      },
      fr: {
        title: "Ouvrez les photos d'une sortie",
        text: "Ouvrez dans Fade le dossier partagé d'une sortie, et renvoyez-y les photos terminées.",
      },
      ja: {
        title: "おでかけの写真を開く",
        text: "Sorties の共有フォルダーを Fade で開き、仕上げた写真を戻せます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Add effects, or write your own",
        text: "Find new effects in the marketplace. If you write code, make one yourself and see it on your photo as you type.",
      },
      fr: {
        title: "Ajoutez des effets, ou écrivez les vôtres",
        text: "Trouvez de nouveaux effets dans le catalogue. Si vous écrivez du code, créez le vôtre et voyez-le sur votre photo pendant que vous tapez.",
      },
      ja: {
        title: "エフェクトを追加、または自作",
        text: "マーケットプレイスで新しいエフェクトを見つけられます。コードを書く方は、写真で確かめながら自分で作れます。",
      },
    },
  },
  {
    doneOn: "2026-12-28",
    words: {
      en: {
        title: "Export many photos at once",
        text: "Export the photo on screen, the ones you chose, or all of them, in one go.",
      },
      fr: {
        title: "Exportez plusieurs photos à la fois",
        text: "Exportez la photo affichée, celles que vous avez choisies, ou toutes, en une seule fois.",
      },
      ja: {
        title: "まとめて書き出し",
        text: "表示中の写真、選んだ写真、またはすべての写真を一度に書き出せます。",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Edit several photos together",
        text: "Choose photos in the library. What you change on the one on screen goes to all of them.",
      },
      fr: {
        title: "Retouchez plusieurs photos ensemble",
        text: "Choisissez des photos dans la bibliothèque. Ce que vous changez sur celle affichée s'applique à toutes.",
      },
      ja: {
        title: "複数の写真をまとめて編集",
        text: "ライブラリで写真を選ぶと、表示中の写真への変更がすべてに反映されます。",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Keep a shoot together in a project",
        text: "A project gathers the photos of a shoot, and opens where you left it.",
      },
      fr: {
        title: "Rassemblez une séance dans un projet",
        text: "Un projet réunit les photos d'une séance, et se rouvre là où vous l'avez laissé.",
      },
      ja: {
        title: "プロジェクトで撮影をまとめる",
        text: "撮影の写真をプロジェクトにまとめ、前回の続きから開けます。",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Give your photos the colors of a film",
        text: "Turn a wheel to color the dark, middle and bright parts of a photo, each by itself. Charts show what you did, and you can change just one color, such as a red dress.",
      },
      fr: {
        title: "Donnez à vos photos les couleurs d'un film",
        text: "Tournez une roue pour colorer séparément les parties sombres, moyennes et claires d'une photo. Des graphiques montrent le résultat, et vous pouvez ne changer qu'une couleur, comme une robe rouge.",
      },
      ja: {
        title: "写真を映画のような色に",
        text: "暗い部分、中間、明るい部分の色を、ホイールで別々に変えられます。結果はグラフで確認でき、赤いドレスなど、ひとつの色だけを変えることもできます。",
      },
    },
    picture: {
      src: scopes,
      alt: {
        en: "A photo with two charts of its colors, beside the tools",
        fr: "Une photo avec deux graphiques de ses couleurs, à côté des outils",
        ja: "写真と、その色を表す 2 つのグラフ、横にはツール",
      },
    },
  },
  {
    doneOn: "2026-12-27",
    words: {
      en: {
        title: "Find anything by its name",
        text: "Open the search and type the name of a tool, a panel or an action.",
      },
      fr: {
        title: "Trouvez tout par son nom",
        text: "Ouvrez la recherche et tapez le nom d'un outil, d'un panneau ou d'une action.",
      },
      ja: {
        title: "名前で何でも検索",
        text: "検索を開き、ツール、パネル、操作の名前を入力してください。",
      },
    },
    picture: {
      src: search,
      alt: {
        en: "The search, with a slider found by its name",
        fr: "La recherche, avec un curseur trouvé par son nom",
        ja: "名前でスライダーを見つけた検索画面",
      },
    },
  },
  {
    doneOn: "2026-12-26",
    words: {
      en: {
        title: "Let an assistant edit with you",
        text: "Connect an assistant that you use, and it can look at the open photos and edit them. You see and undo each change.",
      },
      fr: {
        title: "Laissez un assistant retoucher avec vous",
        text: "Connectez un assistant que vous utilisez : il peut regarder les photos ouvertes et les retoucher. Vous voyez chaque changement et pouvez l'annuler.",
      },
      ja: {
        title: "アシスタントと一緒に編集",
        text: "お使いのアシスタントをつなぐと、開いている写真を見て編集できます。変更はすべて確認でき、取り消せます。",
      },
    },
  },
  {
    doneOn: "2026-12-24",
    words: {
      en: {
        title: "Edit photos right in your browser",
        text: "Crop, light, colors, small repairs and ready-made looks. Your original photo is never changed, and you can always go back to how it was.",
      },
      fr: {
        title: "Retouchez vos photos dans le navigateur",
        text: "Recadrage, lumière, couleurs, petites corrections et styles tout prêts. Votre photo d'origine ne change jamais, et vous pouvez toujours revenir en arrière.",
      },
      ja: {
        title: "ブラウザーでそのまま写真を編集",
        text: "切り抜き、明るさ、色、小さな修正、すぐに使えるスタイルがそろっています。元の写真は変わらず、いつでも前の状態に戻せます。",
      },
    },
    picture: {
      src: editing,
      alt: {
        en: "Fade with a photo of a figure, and the tools around it",
        fr: "Fade avec la photo d'une figurine, et les outils autour",
        ja: "フィギュアの写真と、そのまわりにツールがある Fade",
      },
    },
  },
  ...everywhere,
];
