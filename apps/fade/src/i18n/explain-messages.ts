/**
 * What each module that Fade comes with is for, by its id, for its page in
 * Modules. The first line says what it does, and the next one how to go about
 * it. Its page in the guide tells more.
 */
export const explainMessages = {
  en: {
    explain: "About {name}",
    "explain.crop":
      "Keeps a part of the photo, and turns or straightens it.\nWhat you cut off is only hidden. Crop again to bring it back.\nFraming crops to the people in the photo, or in all that are chosen.",
    "explain.light":
      "How bright the photo is, and its dark and bright parts apart.\nSet Exposure first. Then bring back a pale sky with Highlights, and dark corners with Shadows.",
    "explain.color":
      "Makes the photo warmer or cooler, and its colors stronger or paler.\nVibrance is gentler than Saturation: it leaves alone what is strong already.",
    "explain.colorTone":
      "Tints the dark, middle and bright parts each with a color, and leaves the brightness as it is.\nBlue shadows with orange highlights are a look known from films.",
    "explain.mixer":
      "Changes one color and leaves the others: a deeper blue sky, or greener leaves.\nChoose Hue, Saturation or Brightness, then drag the point of the color.",
    "explain.curve":
      "Says how bright each level becomes. Dark is on the left, bright on the right.\nPress the curve to add a point. Lift it to brighten those tones, and lower it to darken them. A soft S adds contrast. Red, green and blue have curves of their own.",
    "explain.wheels":
      "Four wheels that tint and brighten the photo by how bright it is. Colorists use them for films.\nLift is for the darkest parts, Gamma for the middle, Gain for the brightest, and Offset for all of it. Drag a dot only a little.",
    "explain.channels":
      "A photo is made of a red, a green and a blue picture. Here you mix them anew.\nIt is good for swapping colors, such as blue leaves. To keep grays gray, let the three shares of each color add up to 1.",
    "explain.saturation":
      "Makes colors stronger or paler, by how bright or how strong they already are.\nLower the left of Lum vs Sat to take color out of dark parts, or raise the left of Sat vs Sat for pale colors only.",
    "explain.presence":
      "Clarity brings out shapes and textures, and Dehaze clears fog and flat light.\nTo the left, both make the photo softer.",
    "explain.sharpen":
      "Makes fine edges crisper.\nLook at the photo at 100%. Raise Edges only to leave skin and sky smooth.",
    "explain.noise":
      "Takes out the grain and the colored specks of photos that were taken in the dark.\nLook at the photo at 100%, and stop before hair and fabric get blurry.",
    "explain.vignette":
      "Darkens or brightens the corners, which leads the eye to the middle.",
    "explain.grain": "Adds the fine texture of film.",
    "explain.pixelSort":
      "A glitch effect: it lines up neighboring pixels by brightness, so that parts of the photo seem to melt.\nRaise Length to see it. From and To brightness say which parts it takes.",
    "explain.lens":
      "Undoes what the lens did: bent lines, dark corners, and red or blue fringes along edges.\nThe camera's correction does most of it for RAW photos. The rest is by eye.\nStraighten walls makes walls upright that lean in, as they do from below.",
    "explain.skin":
      "Evens out skin and keeps its pores.\nPress Add step, Retouch people, then Add skin retouch, so that it changes only skin.",
    "explain.whiten":
      "Takes the yellow out of teeth and the red out of eyes.\nAdd it with Add step, Retouch people, so that it changes nothing else.",
    "explain.makeup":
      "Lays a color over lips, cheeks, eyelids or eyebrows, and keeps their light and shade.\nAdd it with Add step, Retouch people, then choose the color on the wheel.",
    "explain.fabric":
      "Softens creases in clothes and backdrops, and keeps the weave. It also takes out moiré, the false colors that fine fabric gets in a photo.\nAdd it with Add step, Retouch people, so that it changes nothing else.",
    "explain.wig":
      "Makes a wig look like hair: it takes off the plastic shine, and loose strands against a calm backdrop.\nAdd it with Retouch people. Paint a mask where hair isn't found.",
    "explain.aifill":
      "Puts something else where you paint, or takes away what is there. The assistant does it with a model at OpenRouter, on an account of yours.\nPaint a little over the edge, say what should be there, and press Fill. Your edits stay on top of it.",
    "explain.relight":
      "Puts another lamp in the scene. People are lit as round, and what is behind them as a wall.\nMove the lamp behind them for a bright rim, and darken the scene to see it better.",
    "explain.recolor":
      "Gives hair, clothes or eyes another color, and keeps their light and shade.\nAdd it with Add step, Retouch people. A light color shows on dark hair only once you bleach it, as in real life.",
    "explain.backdrop":
      "Puts a color or a photo behind people, or blurs what is there.\nAdd it with Add step, Retouch people, and look at the hair up close.",
    "explain.face":
      "Changes the shape of a face: its width, jaw, chin, eyes, nose and mouth.\nSmall changes look natural. What is right beside the face bends a little too.",
    "explain.body":
      "Changes how wide shoulders, waist, hips, arms and legs are, on both sides alike.\nSmall changes look natural. Straight lines right beside the person, such as a door, bend a little too.",
  },
  fr: {
    explain: "À propos : {name}",
    "explain.crop":
      "Garde une partie de la photo, la tourne ou la redresse.\nCe que vous coupez est seulement caché. Recadrez à nouveau pour le retrouver.\nLe cadrage suit les personnes de la photo, ou de toutes celles choisies.",
    "explain.light":
      "La luminosité de la photo, avec ses parties sombres et claires à part.\nCommencez par l'exposition. Rattrapez ensuite un ciel pâle avec les hautes lumières, et des coins sombres avec les ombres.",
    "explain.color":
      "Rend la photo plus chaude ou plus froide, et ses couleurs plus vives ou plus pâles.\nLa vibrance est plus douce que la saturation : elle épargne ce qui est déjà vif.",
    "explain.colorTone":
      "Teinte séparément les parties sombres, moyennes et claires, sans changer la luminosité.\nDes ombres bleues avec des lumières orange donnent un style connu au cinéma.",
    "explain.mixer":
      "Change une couleur et laisse les autres : un ciel plus bleu, des feuilles plus vertes.\nChoisissez la teinte, la saturation ou la luminosité, puis déplacez le point de la couleur.",
    "explain.curve":
      "Dit quelle luminosité prend chaque niveau. Le sombre est à gauche, le clair à droite.\nAppuyez sur la courbe pour ajouter un point. Montez-le pour éclaircir ces tons, descendez-le pour les assombrir. Un léger S ajoute du contraste. Le rouge, le vert et le bleu ont leurs propres courbes.",
    "explain.wheels":
      "Quatre roues qui teintent et éclaircissent la photo selon sa luminosité. Les étalonneurs s'en servent au cinéma.\nLift agit sur les parties les plus sombres, Gamma sur le milieu, Gain sur les plus claires, et Offset sur tout. Ne déplacez un point que de très peu.",
    "explain.channels":
      "Une photo se compose d'une image rouge, d'une verte et d'une bleue. Ici, vous les mélangez autrement.\nC'est utile pour échanger des couleurs, comme des feuilles bleues. Pour que les gris restent gris, la somme des trois parts de chaque couleur doit faire 1.",
    "explain.saturation":
      "Rend les couleurs plus vives ou plus pâles, selon leur luminosité ou leur force de départ.\nBaissez la gauche de Lum/Sat pour ôter la couleur des parties sombres. Montez la gauche de Sat/Sat pour raviver seulement les couleurs pâles.",
    "explain.presence":
      "La clarté fait ressortir les formes et les textures. La correction du voile efface la brume et la lumière plate.\nVers la gauche, les deux adoucissent la photo.",
    "explain.sharpen":
      "Rend les contours fins plus nets.\nRegardez la photo à 100 %. Montez Contours seulement pour laisser la peau et le ciel lisses.",
    "explain.noise":
      "Enlève le grain et les points colorés des photos prises dans le noir.\nRegardez la photo à 100 %, et arrêtez-vous avant que les cheveux et les tissus ne deviennent flous.",
    "explain.vignette":
      "Assombrit ou éclaircit les coins, ce qui mène le regard vers le milieu.",
    "explain.grain": "Ajoute la fine texture de la pellicule.",
    "explain.pixelSort":
      "Un effet de glitch : il range des pixels voisins par luminosité, et des parties de la photo semblent fondre.\nMontez la longueur pour le voir. Les deux réglages de luminosité disent quelles parties il prend.",
    "explain.lens":
      "Annule ce que l'objectif a fait : lignes courbées, coins sombres, franges rouges ou bleues le long des contours.\nLa correction de l'appareil fait l'essentiel pour les photos RAW. Le reste se règle à l'œil.\nRedresser les murs rend verticaux les murs qui penchent, comme vus d'en bas.",
    "explain.skin":
      "Unifie la peau et garde ses pores.\nAppuyez sur Ajouter une étape, Retoucher les personnes, puis sur Ajouter une retouche de la peau, pour ne changer que la peau.",
    "explain.whiten":
      "Enlève le jaune des dents et le rouge des yeux.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes, pour ne rien changer d'autre.",
    "explain.makeup":
      "Pose une couleur sur les lèvres, les joues, les paupières ou les sourcils, en gardant leurs ombres et leurs lumières.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes, puis choisissez la couleur sur la roue.",
    "explain.fabric":
      "Adoucit les plis des vêtements et des fonds, et garde la trame. Enlève aussi le moiré, ces fausses couleurs que prend un tissu fin en photo.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes, pour ne rien changer d'autre.",
    "explain.wig":
      "Rend une perruque plus naturelle : enlève le brillant plastique, et les mèches folles devant un fond calme.\nAjoutez-le avec Retoucher les personnes. Peignez un masque là où les cheveux ne sont pas trouvés.",
    "explain.aifill":
      "Met autre chose là où vous peignez, ou enlève ce qui s'y trouve. L'assistant s'en charge avec un modèle chez OpenRouter, sur votre propre compte.\nPeignez un peu au-delà du bord, dites ce qui doit s'y trouver, puis appuyez sur Remplir. Vos retouches restent par-dessus.",
    "explain.relight":
      "Ajoute une lampe à la scène. Les personnes sont éclairées en relief, et ce qui est derrière comme un mur.\nPlacez la lampe derrière elles pour un contour lumineux, et assombrissez la scène pour mieux la voir.",
    "explain.recolor":
      "Donne une autre couleur aux cheveux, aux vêtements ou aux yeux, en gardant leurs ombres et leurs lumières.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes. Sur des cheveux foncés, une couleur claire ne se voit qu'après les avoir décolorés, comme en vrai.",
    "explain.backdrop":
      "Met une couleur ou une photo derrière les personnes, ou rend flou ce qui s'y trouve.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes, et regardez les cheveux de près.",
    "explain.face":
      "Change la forme d'un visage : sa largeur, la mâchoire, le menton, les yeux, le nez et la bouche.\nDe petits changements restent naturels. Ce qui touche le visage se courbe un peu aussi.",
    "explain.body":
      "Change la largeur des épaules, de la taille, des hanches, des bras et des jambes, des deux côtés à la fois.\nDe petits changements restent naturels. Les lignes droites juste à côté de la personne, comme une porte, se courbent un peu aussi.",
  },
  ja: {
    explain: "{name}について",
    "explain.crop":
      "写真の一部を残し、回転や傾きの補正もできます。\n切り取った部分は隠れているだけです。もう一度切り抜けば元に戻せます。\nフレーミングを選ぶと、写真や選んだ写真全部を人物に合わせて切り抜きます。",
    "explain.light":
      "写真全体の明るさと、暗い部分や明るい部分を別々に調整します。\nまず露出を決めます。白くなった空はハイライトで、暗い隅はシャドウで戻せます。",
    "explain.color":
      "写真を暖かくしたり冷たくしたり、色を鮮やかにしたり淡くしたりします。\n自然な彩度は彩度より控えめで、すでに鮮やかな色はあまり変えません。",
    "explain.colorTone":
      "暗い部分、中間、明るい部分に、それぞれ色を加えます。明るさは変わりません。\n青い影とオレンジの光の組み合わせは、映画でよく見る仕上がりです。",
    "explain.mixer":
      "ほかの色はそのままに、1 つの色だけを変えます。空をもっと青く、葉をもっと緑にできます。\n色相、彩度、明るさのどれかを選び、その色の点を動かしてください。",
    "explain.curve":
      "それぞれの明るさをどう変えるかを決めます。左が暗く、右が明るい部分です。\nカーブを押すと点が増えます。点を上げるとその部分が明るくなり、下げると暗くなります。ゆるい S 字にするとコントラストが上がります。赤、緑、青にもそれぞれのカーブがあります。",
    "explain.wheels":
      "明るさごとに色と明るさを変える 4 つのホイールです。映画の色づくりで使われます。\nリフトは最も暗い部分、ガンマは中間、ゲインは最も明るい部分、オフセットは全体に効きます。点は少しだけ動かしてください。",
    "explain.channels":
      "写真は赤、緑、青の 3 枚の画像でできています。ここではその混ぜ方を変えます。\n葉を青くするなど、色の入れ替えに向いています。グレーを保つには、各色の 3 つの割合の合計を 1 にしてください。",
    "explain.saturation":
      "色の明るさや鮮やかさに応じて、色を強めたり弱めたりします。\n「輝度/彩度」の左を下げると、暗い部分の色が抜けます。「彩度/彩度」の左を上げると、淡い色だけが強くなります。",
    "explain.presence":
      "明瞭度は形や質感を際立たせ、かすみの除去は霧や平坦な光を取り除きます。\n左に動かすと、どちらも写真が柔らかくなります。",
    "explain.sharpen":
      "細かい輪郭をくっきりさせます。\n写真を 100% で確認してください。「輪郭のみ」を上げると、肌や空はなめらかなままです。",
    "explain.noise":
      "暗い場所で撮った写真のざらつきや色の点を取り除きます。\n写真を 100% で確認し、髪や布がぼける前に止めてください。",
    "explain.vignette":
      "四隅を暗く、または明るくします。視線が中央に集まります。",
    "explain.grain": "フィルムのような細かい質感を加えます。",
    "explain.pixelSort":
      "グリッチ効果です。隣り合うピクセルを明るさの順に並べ、写真の一部が溶けたように見せます。\n長さを上げると現れます。2 つの明るさの設定で、どの部分に効くかを決めます。",
    "explain.lens":
      "曲がった線、暗い四隅、輪郭の赤や青のにじみなど、レンズの影響を取り除きます。\nRAW 写真では、カメラの補正でほとんど直ります。残りは目で見て調整してください。\n「壁をまっすぐに」は、見上げて撮ったときなどに傾いた壁をまっすぐにします。",
    "explain.skin":
      "毛穴を残したまま、肌を整えます。\n「ステップを追加」の「人物をレタッチ」から「肌補正を追加」を選ぶと、肌だけが変わります。",
    "explain.whiten":
      "歯の黄ばみや目の赤みを取ります。\n「ステップを追加」の「人物をレタッチ」から追加すると、ほかの部分は変わりません。",
    "explain.makeup":
      "光と影を残したまま、唇、頬、まぶた、眉に色をのせます。\n「ステップを追加」の「人物をレタッチ」から追加し、ホイールで色を選んでください。",
    "explain.fabric":
      "織り目を残したまま、服や背景のしわをやわらげます。細かい布に写り込む偽の色、モアレも抑えます。\n「ステップを追加」の「人物をレタッチ」から追加すると、ほかの部分は変わりません。",
    "explain.wig":
      "ウィッグを自然な髪に近づけます。人工的なテカリと、落ち着いた背景にはみ出た毛を抑えます。\n「人物をレタッチ」から追加できます。髪が見つからない所はマスクを塗ってください。",
    "explain.aifill":
      "塗った部分を別のものに置き換えるか、そこにあるものを消します。アシスタントが OpenRouter のモデルを使い、あなたのアカウントで作ります。\n縁を少し越えて塗り、何を置くかを書いて「塗りつぶす」を押してください。編集はその上に残ります。",
    "explain.relight":
      "シーンにライトを足します。人物は立体として、後ろは壁として照らされます。\nライトを後ろに置くと輪郭が光ります。全体を暗くすると効果がよく見えます。",
    "explain.recolor":
      "光と影を残したまま、髪、服、目の色を変えます。\n「ステップを追加」の「人物をレタッチ」から追加してください。暗い髪に明るい色をのせるには、本物の髪と同じように、先に脱色が必要です。",
    "explain.backdrop":
      "人物の後ろに色や写真を置いたり、背景をぼかしたりします。\n「ステップを追加」の「人物をレタッチ」から追加し、髪の周りを近くで確認してください。",
    "explain.face":
      "顔の幅、あご、目、鼻、口など、顔の形を変えます。\n少しだけ変えると自然です。顔のすぐ隣にあるものも少し曲がります。",
    "explain.body":
      "肩、ウエスト、腰、腕、脚の幅を、左右同じように変えます。\n少しだけ変えると自然です。ドアなど、人物のすぐ隣にあるまっすぐな線も少し曲がります。",
  },
} as const;
