/**
 * What each tool is for, by its id, for who doesn't know it from elsewhere. The
 * first line says what it does, and the next one how to go about it.
 */
export const explainMessages = {
  en: {
    explain: "About {name}",
    "explain.sort":
      "Finds photos that are blurry, where someone has their eyes closed, or that look much alike.\nCheck the photos, then press a kind to choose all of it at once. Nothing is deleted.",
    "explain.finish":
      "Does to a whole shoot what you would do to it step by step.\nFor each scene, colors go by the photo on screen, or by its best one. Cropping and matching work as they are set in their own tools. One undo takes back the edits.",
    "explain.match":
      "Gives other photos the light and the colors of this one, so that a series looks taken in one go.\nEdit one photo until you like it, choose the others, then match them. It can also match only the backdrop behind people.",
    "explain.copy":
      "Puts the edits of this photo on others.\nPress Copy, choose the other photos, then Paste. The switches say what goes along, such as the crop.",
    "explain.project":
      "A project is the photos of one shoot, together with their edits.\nYour pictures are never changed: only the stars and flags you give go into your files. Fade writes a new file when you export.",
    "explain.drive":
      "Keeps the project's photos and edits in your drive, so that you find them on your other devices.",
    "explain.crop":
      "Keeps a part of the photo, and turns or straightens it.\nWhat you cut off is only hidden. Crop again to bring it back.\nFade can also find the crop by itself, for one photo or for all that are chosen.",
    "explain.heal":
      "Covers what should not be there with a piece of the same photo: a spot, dust, or a whole object.\nHeal blends the piece in, Copy takes it as it is, and Remove takes away what you paint over.\nWhere people show, it can also find blemishes on skin and lint on clothes.",
    "explain.reshape":
      "Pushes a shape in or out, or makes it larger or smaller, like clay.\nMany small pushes with a large ring look more natural than a long one with a small ring.",
    "explain.step":
      "A step is one layer of the edit. Here you say how strongly it shows, and in which part of the photo.\nTurn down the opacity when an effect is right but too strong.",
    "explain.presets":
      "Sets many sliders at once.\nRest the mouse on one to see it on the photo, or press it to keep it. Another one takes its place, and what you changed by hand stays.",
    "explain.ownEffects":
      "Effects that you write yourself in TypeScript, with sliders of their own.\nOpen an example to see how one is made.",
    "explain.steps":
      "The edit as a row of steps, from the photo on the left to the result on the right. The tools change only the step that you choose.\nAdd a step with a mask to change one part of the photo. A split makes two versions side by side and blends them.\nTo move a step, hold it for a moment and drag it.",
    "explain.versions":
      "Fade keeps every change. Press a version to go back to it. Nothing is lost.\nPin the ones that matter, and write a note on them.\nA fork starts a second edit from a version, so that you can try another idea and keep the first.",
    "explain.histogram":
      "Shows how much of the photo is dark or bright. Dark is on the left, bright on the right.\nA pile at either end means lost detail.",
    "explain.waveform":
      "Shows the brightness at each place, from left to right in the photo.\nWhat touches the top has lost its detail to white, and what touches the bottom to black.",
    "explain.parade":
      "Shows how much red, green and blue there is at each place, from left to right in the photo.\nWhites and grays should be as high in all three. If one is higher, the photo has a tint.",
    "explain.vectorscope":
      "Shows which colors there are. Gray is in the middle, and strong colors are far out.\nSkin lies along the line, whoever it is.",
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
      "Undoes what the lens did: bent lines, dark corners, and red or blue fringes along edges.\nThe camera's correction does most of it for RAW photos. The rest is by eye.",
    "explain.skin":
      "Evens out skin and keeps its pores.\nPress Add step, Retouch people, then Add skin retouch, so that it changes only skin.",
    "explain.whiten":
      "Takes the yellow out of teeth and the red out of eyes.\nAdd it with Add step, Retouch people, so that it changes nothing else.",
    "explain.makeup":
      "Lays a color over lips, cheeks, eyelids or eyebrows, and keeps their light and shade.\nAdd it with Add step, Retouch people, then choose the color on the wheel.",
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
    "explain.sort":
      "Trouve les photos floues, celles où quelqu'un a les yeux fermés et celles qui se ressemblent beaucoup.\nVérifiez les photos, puis appuyez sur une catégorie pour tout y choisir d'un coup. Rien n'est supprimé.",
    "explain.finish":
      "Fait à toute une séance ce que vous feriez étape par étape.\nDans chaque scène, les couleurs suivent la photo affichée, ou la meilleure. Le recadrage et l'harmonisation suivent les réglages de leurs outils. Une seule annulation retire les retouches.",
    "explain.match":
      "Donne à d'autres photos la lumière et les couleurs de celle-ci, pour qu'une série paraisse prise d'un seul coup.\nRetouchez une photo à votre goût, choisissez les autres, puis accordez-les. Vous pouvez aussi n'accorder que l'arrière-plan derrière les personnes.",
    "explain.copy":
      "Applique les retouches de cette photo à d'autres.\nAppuyez sur Copier, choisissez les autres photos, puis Coller. Les interrupteurs disent ce qui suit, comme le recadrage.",
    "explain.project":
      "Un projet réunit les photos d'une séance et leurs retouches.\nVos images ne sont jamais modifiées : seules les étoiles et les marques que vous donnez vont dans vos fichiers. Fade écrit un nouveau fichier quand vous exportez.",
    "explain.drive":
      "Garde les photos et les retouches du projet dans votre espace de stockage, pour les retrouver sur vos autres appareils.",
    "explain.crop":
      "Garde une partie de la photo, la tourne ou la redresse.\nCe que vous coupez est seulement caché. Recadrez à nouveau pour le retrouver.\nFade peut aussi trouver le recadrage, pour une photo ou pour toutes celles choisies.",
    "explain.heal":
      "Couvre ce qui gêne avec un morceau de la même photo : une tache, une poussière ou un objet entier.\nCorriger fond le morceau dans l'image, Copier le prend tel quel, et Effacer enlève ce que vous peignez.\nS'il y a des personnes, il cherche aussi les imperfections de la peau et les peluches des vêtements.",
    "explain.reshape":
      "Pousse une forme vers l'intérieur ou l'extérieur, l'agrandit ou la réduit, comme de l'argile.\nPlusieurs petites poussées avec un grand cercle sont plus naturelles qu'une longue avec un petit.",
    "explain.step":
      "Une étape est une couche de la retouche. Ici, vous dites avec quelle force elle se voit, et dans quelle partie de la photo.\nBaissez l'opacité quand un effet est juste, mais trop fort.",
    "explain.presets":
      "Règle plusieurs curseurs d'un coup.\nLaissez la souris sur l'un d'eux pour le voir sur la photo, ou appuyez pour le garder. Un autre prend sa place, et vos propres réglages restent.",
    "explain.ownEffects":
      "Des effets que vous écrivez vous-même en TypeScript, avec leurs propres curseurs.\nOuvrez un exemple pour voir comment c'est fait.",
    "explain.steps":
      "La retouche en une suite d'étapes, de la photo à gauche au résultat à droite. Les outils ne changent que l'étape choisie.\nAjoutez une étape avec un masque pour changer une partie de la photo. Une division fait deux versions côte à côte et les fusionne.\nPour déplacer une étape, maintenez-la un instant, puis faites-la glisser.",
    "explain.versions":
      "Fade garde chaque changement. Appuyez sur une version pour y revenir. Rien n'est perdu.\nÉpinglez celles qui comptent et ajoutez-y une note.\nVariante commence une seconde retouche à partir d'une version, pour essayer une autre idée en gardant la première.",
    "explain.histogram":
      "Montre la part sombre et la part claire de la photo. Le sombre est à gauche, le clair à droite.\nUn amas à un bout signale des détails perdus.",
    "explain.waveform":
      "Montre la luminosité à chaque endroit, de gauche à droite dans la photo.\nCe qui touche le haut n'est plus que du blanc, et ce qui touche le bas n'est plus que du noir.",
    "explain.parade":
      "Montre le rouge, le vert et le bleu à chaque endroit, de gauche à droite dans la photo.\nLes blancs et les gris doivent être à la même hauteur dans les trois. Si l'une est plus haute, la photo a une dominante.",
    "explain.vectorscope":
      "Montre quelles couleurs sont là. Le gris est au milieu, les couleurs vives sont loin du centre.\nLa peau suit la ligne, quelle que soit la personne.",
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
      "Annule ce que l'objectif a fait : lignes courbées, coins sombres, franges rouges ou bleues le long des contours.\nLa correction de l'appareil fait l'essentiel pour les photos RAW. Le reste se règle à l'œil.",
    "explain.skin":
      "Unifie la peau et garde ses pores.\nAppuyez sur Ajouter une étape, Retoucher les personnes, puis sur Ajouter une retouche de la peau, pour ne changer que la peau.",
    "explain.whiten":
      "Enlève le jaune des dents et le rouge des yeux.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes, pour ne rien changer d'autre.",
    "explain.makeup":
      "Pose une couleur sur les lèvres, les joues, les paupières ou les sourcils, en gardant leurs ombres et leurs lumières.\nAjoutez-le avec Ajouter une étape, Retoucher les personnes, puis choisissez la couleur sur la roue.",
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
    "explain.sort":
      "ぼけた写真、目を閉じている写真、よく似た写真を見つけます。\n写真を調べてから種類を押すと、その種類をまとめて選べます。何も削除されません。",
    "explain.finish":
      "一つずつ行う作業を、撮影した写真すべてにまとめて行います。\n色は、シーンごとに表示中の写真、なければ一番良い写真に合わせます。トリミングと色合わせは、それぞれのツールの設定に従います。編集は一度で元に戻せます。",
    "explain.match":
      "ほかの写真の明るさと色を、この写真に合わせます。一連の写真に統一感が出ます。\nまず 1 枚を仕上げ、ほかの写真を選んでから合わせてください。人物の後ろの背景だけを合わせることもできます。",
    "explain.copy":
      "この写真の編集を、ほかの写真にも使います。\nコピーを押し、ほかの写真を選んでから貼り付けます。切り抜きなど、何を含めるかはスイッチで選べます。",
    "explain.project":
      "プロジェクトは、ひとつの撮影の写真とその編集をまとめたものです。\n画像そのものは変更されません。ファイルに書き込まれるのは、付けた星と印だけです。書き出すと新しいファイルができます。",
    "explain.drive":
      "プロジェクトの写真と編集をドライブに保存し、ほかの端末でも使えるようにします。",
    "explain.crop":
      "写真の一部を残し、回転や傾きの補正もできます。\n切り取った部分は隠れているだけです。もう一度切り抜けば元に戻せます。\n一枚でも、選んだ写真全部でも、自動でトリミングできます。",
    "explain.heal":
      "しみ、ほこり、不要な物を、同じ写真の別の部分で覆います。\n「修正」は周りになじませ、「コピー」はそのまま写し、「消去」は塗った物を取り除きます。\n人物がいる写真では、肌の気になる点や服のほこりも探せます。",
    "explain.reshape":
      "粘土のように、形を押したり、大きくしたり、小さくしたりします。\n小さな円で長く動かすより、大きな円で少しずつ何度も押すほうが自然です。",
    "explain.step":
      "ステップは編集の 1 つの層です。ここでは、その強さと、写真のどこに効くかを決めます。\n効果はよいのに強すぎるときは、不透明度を下げてください。",
    "explain.presets":
      "多くのスライダーを一度に設定します。\nマウスを重ねると写真で試せて、押すと適用されます。別のものを選ぶと入れ替わり、自分で変えた設定はそのまま残ります。",
    "explain.ownEffects":
      "TypeScript で自分で書く効果です。専用のスライダーも付けられます。\n例を開くと、作り方がわかります。",
    "explain.steps":
      "左の写真から右の仕上がりまで、編集をステップの並びで表します。ツールは、選んだステップだけを変えます。\n写真の一部だけを変えるには、マスク付きのステップを追加します。分岐は 2 つの編集を並べて合成します。\nステップを動かすには、少し押したままにしてからドラッグします。",
    "explain.versions":
      "すべての変更が残ります。バージョンを押すと、その時点に戻ります。何も失われません。\n大切なバージョンはピン留めして、メモを付けられます。\n「バリエーション」を使うと、あるバージョンから別の編集を始められます。最初の編集はそのまま残ります。",
    "explain.histogram":
      "写真に暗い部分と明るい部分がどれだけあるかを示します。左が暗く、右が明るい部分です。\n端に山が寄っていると、細部が失われています。",
    "explain.waveform":
      "写真の左から右へ、場所ごとの明るさを示します。\n上端に届いた部分は白く飛び、下端に届いた部分は黒くつぶれています。",
    "explain.parade":
      "写真の左から右へ、赤、緑、青の量を場所ごとに示します。\n白やグレーは 3 つとも同じ高さになります。1 つだけ高いときは、その色に偏っています。",
    "explain.vectorscope":
      "どんな色があるかを示します。中心がグレーで、外側ほど鮮やかです。\n肌の色は、誰でも線の上に並びます。",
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
      "曲がった線、暗い四隅、輪郭の赤や青のにじみなど、レンズの影響を取り除きます。\nRAW 写真では、カメラの補正でほとんど直ります。残りは目で見て調整してください。",
    "explain.skin":
      "毛穴を残したまま、肌を整えます。\n「ステップを追加」の「人物をレタッチ」から「肌補正を追加」を選ぶと、肌だけが変わります。",
    "explain.whiten":
      "歯の黄ばみや目の赤みを取ります。\n「ステップを追加」の「人物をレタッチ」から追加すると、ほかの部分は変わりません。",
    "explain.makeup":
      "光と影を残したまま、唇、頬、まぶた、眉に色をのせます。\n「ステップを追加」の「人物をレタッチ」から追加し、ホイールで色を選んでください。",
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
