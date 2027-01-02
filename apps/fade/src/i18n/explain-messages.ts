/**
 * What each module that Fade comes with is for, by its id, for its page in
 * Modules. Its guide, below on the same page, tells how to go about it.
 */
export const explainMessages = {
  en: {
    explain: "About {name}",
    "explain.crop": "Keeps a part of the photo, and turns or straightens it.",
    "explain.light":
      "How bright the photo is, and its dark and bright parts apart.",
    "explain.color":
      "Makes the photo warmer or cooler, and its colors stronger or paler.",
    "explain.colorTone":
      "Tints the dark, middle and bright parts each with a color, and leaves the brightness as it is.",
    "explain.mixer":
      "Changes one color and leaves the others: a deeper blue sky, or greener leaves.",
    "explain.curve":
      "Says how bright each level becomes. Dark is on the left, bright on the right.",
    "explain.wheels":
      "Four wheels that tint and brighten the photo by how bright it is. Colorists use them for films.",
    "explain.channels":
      "A photo is made of a red, a green and a blue picture. Here you mix them anew.",
    "explain.saturation":
      "Makes colors stronger or paler, by how bright or how strong they already are.",
    "explain.presence":
      "Clarity brings out shapes and textures, and Dehaze clears fog and flat light.",
    "explain.sharpen": "Makes fine edges crisper.",
    "explain.noise":
      "Takes out the grain and the colored specks of photos that were taken in the dark.",
    "explain.vignette":
      "Darkens or brightens the corners, which leads the eye to the middle.",
    "explain.grain": "Adds the fine texture of film.",
    "explain.pixelSort":
      "A glitch effect: it lines up neighboring pixels by brightness, so that parts of the photo seem to melt.",
    "explain.lens":
      "Undoes what the lens did: bent lines, dark corners, and red or blue fringes along edges.",
    "explain.skin": "Evens out skin and keeps its pores.",
    "explain.whiten": "Takes the yellow out of teeth and the red out of eyes.",
    "explain.makeup":
      "Lays a color over lips, cheeks, eyelids or eyebrows, and keeps their light and shade.",
    "explain.fabric":
      "Softens creases in clothes and backdrops, and keeps the weave. It also takes out moiré, the false colors that fine fabric gets in a photo.",
    "explain.wig":
      "Makes a wig look like hair: it takes off the plastic shine, and loose strands against a calm backdrop.",
    "explain.aifill":
      "Puts something else where you paint, or takes away what is there.",
    "explain.relight":
      "Puts another lamp in the scene. People are lit as round, and what is behind them as a wall.",
    "explain.recolor":
      "Gives hair, clothes or eyes another color, and keeps their light and shade.",
    "explain.backdrop":
      "Puts a color or a photo behind people, or blurs what is there.",
    "explain.face":
      "Changes the shape of a face: its width, jaw, chin, eyes, nose and mouth.",
    "explain.body":
      "Changes how wide shoulders, waist, hips, arms and legs are, on both sides alike.",
  },
  fr: {
    explain: "À propos : {name}",
    "explain.crop": "Garde une partie de la photo, la tourne ou la redresse.",
    "explain.light":
      "La luminosité de la photo, avec ses parties sombres et claires à part.",
    "explain.color":
      "Rend la photo plus chaude ou plus froide, et ses couleurs plus vives ou plus pâles.",
    "explain.colorTone":
      "Teinte séparément les parties sombres, moyennes et claires, sans changer la luminosité.",
    "explain.mixer":
      "Change une couleur et laisse les autres : un ciel plus bleu, des feuilles plus vertes.",
    "explain.curve":
      "Dit quelle luminosité prend chaque niveau. Le sombre est à gauche, le clair à droite.",
    "explain.wheels":
      "Quatre roues qui teintent et éclaircissent la photo selon sa luminosité. Les étalonneurs s'en servent au cinéma.",
    "explain.channels":
      "Une photo se compose d'une image rouge, d'une verte et d'une bleue. Ici, vous les mélangez autrement.",
    "explain.saturation":
      "Rend les couleurs plus vives ou plus pâles, selon leur luminosité ou leur force de départ.",
    "explain.presence":
      "La clarté fait ressortir les formes et les textures. La correction du voile efface la brume et la lumière plate.",
    "explain.sharpen": "Rend les contours fins plus nets.",
    "explain.noise":
      "Enlève le grain et les points colorés des photos prises dans le noir.",
    "explain.vignette":
      "Assombrit ou éclaircit les coins, ce qui mène le regard vers le milieu.",
    "explain.grain": "Ajoute la fine texture de la pellicule.",
    "explain.pixelSort":
      "Un effet de glitch : il range des pixels voisins par luminosité, et des parties de la photo semblent fondre.",
    "explain.lens":
      "Annule ce que l'objectif a fait : lignes courbées, coins sombres, franges rouges ou bleues le long des contours.",
    "explain.skin": "Unifie la peau et garde ses pores.",
    "explain.whiten": "Enlève le jaune des dents et le rouge des yeux.",
    "explain.makeup":
      "Pose une couleur sur les lèvres, les joues, les paupières ou les sourcils, en gardant leurs ombres et leurs lumières.",
    "explain.fabric":
      "Adoucit les plis des vêtements et des fonds, et garde la trame. Enlève aussi le moiré, ces fausses couleurs que prend un tissu fin en photo.",
    "explain.wig":
      "Rend une perruque plus naturelle : enlève le brillant plastique, et les mèches folles devant un fond calme.",
    "explain.aifill":
      "Met autre chose là où vous peignez, ou enlève ce qui s'y trouve.",
    "explain.relight":
      "Ajoute une lampe à la scène. Les personnes sont éclairées en relief, et ce qui est derrière comme un mur.",
    "explain.recolor":
      "Donne une autre couleur aux cheveux, aux vêtements ou aux yeux, en gardant leurs ombres et leurs lumières.",
    "explain.backdrop":
      "Met une couleur ou une photo derrière les personnes, ou rend flou ce qui s'y trouve.",
    "explain.face":
      "Change la forme d'un visage : sa largeur, la mâchoire, le menton, les yeux, le nez et la bouche.",
    "explain.body":
      "Change la largeur des épaules, de la taille, des hanches, des bras et des jambes, des deux côtés à la fois.",
  },
  ja: {
    explain: "{name}について",
    "explain.crop": "写真の一部を残し、回転や傾きの補正もできます。",
    "explain.light":
      "写真全体の明るさと、暗い部分や明るい部分を別々に調整します。",
    "explain.color":
      "写真を暖かくしたり冷たくしたり、色を鮮やかにしたり淡くしたりします。",
    "explain.colorTone":
      "暗い部分、中間、明るい部分に、それぞれ色を加えます。明るさは変わりません。",
    "explain.mixer":
      "ほかの色はそのままに、1 つの色だけを変えます。空をもっと青く、葉をもっと緑にできます。",
    "explain.curve":
      "それぞれの明るさをどう変えるかを決めます。左が暗く、右が明るい部分です。",
    "explain.wheels":
      "明るさごとに色と明るさを変える 4 つのホイールです。映画の色づくりで使われます。",
    "explain.channels":
      "写真は赤、緑、青の 3 枚の画像でできています。ここではその混ぜ方を変えます。",
    "explain.saturation":
      "色の明るさや鮮やかさに応じて、色を強めたり弱めたりします。",
    "explain.presence":
      "明瞭度は形や質感を際立たせ、かすみの除去は霧や平坦な光を取り除きます。",
    "explain.sharpen": "細かい輪郭をくっきりさせます。",
    "explain.noise": "暗い場所で撮った写真のざらつきや色の点を取り除きます。",
    "explain.vignette":
      "四隅を暗く、または明るくします。視線が中央に集まります。",
    "explain.grain": "フィルムのような細かい質感を加えます。",
    "explain.pixelSort":
      "グリッチ効果です。隣り合うピクセルを明るさの順に並べ、写真の一部が溶けたように見せます。",
    "explain.lens":
      "曲がった線、暗い四隅、輪郭の赤や青のにじみなど、レンズの影響を取り除きます。",
    "explain.skin": "毛穴を残したまま、肌を整えます。",
    "explain.whiten": "歯の黄ばみや目の赤みを取ります。",
    "explain.makeup": "光と影を残したまま、唇、頬、まぶた、眉に色をのせます。",
    "explain.fabric":
      "織り目を残したまま、服や背景のしわをやわらげます。細かい布に写り込む偽の色、モアレも抑えます。",
    "explain.wig":
      "ウィッグを自然な髪に近づけます。人工的なテカリと、落ち着いた背景にはみ出た毛を抑えます。",
    "explain.aifill":
      "塗った部分を別のものに置き換えるか、そこにあるものを消します。",
    "explain.relight":
      "シーンにライトを足します。人物は立体として、後ろは壁として照らされます。",
    "explain.recolor": "光と影を残したまま、髪、服、目の色を変えます。",
    "explain.backdrop":
      "人物の後ろに色や写真を置いたり、背景をぼかしたりします。",
    "explain.face": "顔の幅、あご、目、鼻、口など、顔の形を変えます。",
    "explain.body": "肩、ウエスト、腰、腕、脚の幅を、左右同じように変えます。",
  },
} as const;
