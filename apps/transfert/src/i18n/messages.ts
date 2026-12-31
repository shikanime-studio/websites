import type { WordKey } from "@shikanime-studio/design/i18n";
import { defineCatalogs } from "@shikanime-studio/design/i18n";
import { accessWords } from "@shikanime-studio/foundation/access/words";
import { sendingWords } from "@shikanime-studio/foundation/sending/words";

export const { catalogs, useWords, wordIn } = defineCatalogs({
  en: {
    ...accessWords.en,
    ...sendingWords.en,
    "app.description": "Send files with a link that ends when you choose.",
    "news.downloaded": "Your files were downloaded",
    "home.label": "Send files",
    "home.lead": "Send files with a link. You choose when it ends.",
    "home.transfers": "Your live transfers",
    "home.unseen": "+{count} new",
    "home.sentWith": "Sent with {app}",
    "home.ends": "Ends {date}",
    "home.downloads": "{count, plural, one {# download} other {# downloads}}",
    "home.copy": "Copy the link to {name}",
    "home.revoke": "Revoke {name}",
    "home.revokeHint": "Revoke link",
    "send.choose": "Choose files",
    "send.drop": "Or drop files and folders anywhere on this page.",
    "pick.open": "Choose from Boites",
    "pick.title": "Files in Boites",
    "pick.all": "All files",
    "pick.up": "Up one folder",
    "pick.empty": "There are no files here.",
    "pick.add": "Add {count, plural, one {# file} other {# files}} · {size}",
    "pick.tooMuch": "A link holds up to {count} files. Choose fewer.",
    "pick.again": "Try again",
    "pick.notAllowed":
      "Transfert needs your permission to open your files in Boites.",
    "pick.gone": "It is not in Boites any more.",
    "pick.away": "Boites did not answer. Try again.",
    "pick.unanswered":
      "There was no answer. Check your connection and try again.",
    "send.chosen": "{count, plural, one {# file} other {# files}} · {size}",
    "send.more": "Add files",
    "send.send": "Get a link",
    "send.progress": "{done} of {total}",
    "send.email": "Send",
    "emails.title": "Email link",
    "emails.open": "Email the link to {name}",
    "emails.send": "Send email",
    "emails.emailed":
      "{count, plural, one {Emailed to # person} other {Emailed to # people}}",
    "emails.missed":
      "{count, plural, one {# email not sent} other {# emails not sent}}",
    "email.title": "{name} sent you files",
    "email.about": "Files: {count} · {size} · until {date}",
    "email.password":
      "They are protected with a password. {name} can give it to you.",
    "email.open": "See the files",
    "email.why":
      "{name} ({email}) had Transfert send you this. Answer to write to them.",
    "email.careful": "If you don't know them, leave the link alone.",
    "change.title": "Change link",
    "change.open": "Change {name}",
    "change.end": "The link ends",
    "change.keepEnd": "On {date}, as now",
    "change.fromToday": "{days, plural, one {# day} other {# days}} from today",
    "change.password": "New password",
    "change.keepPassword": "Leave it empty to keep the one it has.",
    "change.noPassword": "Remove the password",
    "change.save": "Save",
    "send.uploading":
      "Uploading {count, plural, one {# file} other {# files}}…",
    "send.again": "Send another",
    "send.tooMany": "A link holds up to {count} files. Leave some out.",
    "send.empty": "{name} is empty. Leave it out.",
    "send.needsBoites":
      "More than {limit} from your device goes through your Boites. Connect it to send these files.",
    "send.noRoom":
      "More than {limit} from your device goes through Boites, which has no room for it. Make room there, or connect your Google Drive to it.",
    "send.changed":
      "A file in Boites has changed since you chose it. Choose it again.",
    "send.notAllowed":
      "Transfert needs your permission for your files in Boites.",
    "send.full":
      "Your links hold as much as they can. Revoke one, or wait for one to expire.",
    "send.studioFull":
      "Transfert is full at the moment. Try again in a few days, when older links have expired.",
    "send.failed": "The files could not be sent. Try again.",
    "handover.waits":
      "{count, plural, one {# file from {app} is ready. Sign in to send it.} other {# files from {app} are ready. Sign in to send them.}}",
    "handover.back": "Back to {app}",
    "handover.gone":
      "These files are not here any more. Go back to where they came from, and send them again.",
    "waiting.title": "Not sent yet",
    "waiting.files": "{name} · {count, plural, one {# file} other {# files}}",
    "receive.label": "Receive files",
    "receive.ready":
      "{count, plural, one {Download ready} other {# files ready}}",
    "receive.expired": "Link expired",
    "receive.unknown": "No answer yet",
    "receive.locked": "Password needed",
    "receive.lockedBody":
      "Who sent these files protected them with a password.",
    "receive.open": "Open",
    "receive.wrong": "This is not the password.",
    "receive.tooFast": "That was tried too often. Wait a minute.",
    "receive.noAnswer":
      "This link could not be looked up. Try again once you have a connection.",
    "receive.gone": "The files were deleted or the link has expired.",
    "receive.files": "{count, plural, one {# file} other {# files}}",
    "receive.about": "{what} · {size} · until {date}",
    "receive.downloadAll": "Download all · {size}",
    "receive.download": "Download",
    "receive.oneByOne":
      "Too large to download together. Open a file to download it.",
    "news.received": "{name} sent you files",
    "request.open": "Request files",
    "request.title": "Request files",
    "request.lead":
      "You get a link. Anyone who has it can send you files, without an account.",
    "request.for": "What for",
    "request.forHint": "They see it, with your name.",
    "request.message": "Message",
    "request.end": "They can send files for",
    "request.make": "Get a link",
    "request.ready":
      "Send this link to who has the files. You are told when some arrive.",
    "request.again": "Done",
    "requests.title": "Your requests",
    "requests.answers":
      "{count, plural, =0 {Nothing yet} one {Answered once} other {Answered # times}}",
    "requests.copy": "Copy the request {name}",
    "requests.close": "Close the request {name}",
    "requests.closeHint": "Close request",
    "received.title": "Files you received",
    "received.about":
      "From {name} · {count, plural, one {# file} other {# files}} · {size}",
    "received.delete": "Delete {name} from {from}",
    "received.deleteHint": "Delete files",
    "answer.label": "Send files",
    "answer.lead": "{name} would like files from you. You need no account.",
    "answer.until": "Until {date}.",
    "answer.from": "Your name",
    "answer.fromHint": "{name} sees it with the files.",
    "answer.message": "Message",
    "answer.send": "Send to {name}",
    "answer.sent": "{name} has your files",
    "answer.sentBody":
      "{count, plural, one {# file} other {# files}}. Only {name} can open them.",
    "answer.more": "Send more",
    "answer.goneTitle": "This request is closed",
    "answer.gone":
      "It takes no more files. Who sent you the link can make a new one.",
    "requestFailure.RequestGone":
      "This request was closed just now. {name} can send you a new link.",
    "requestFailure.NoRoom":
      "{name} has no room left for these files. Tell them, or send fewer.",
    "requestFailure.LinkGone": "These files were not taken. Send them again.",
    "requestFailure.TooFast":
      "That was a lot at once. Wait a minute and try again.",
    "receive.private": "These files are for someone else",
    "receive.privateBody":
      "Only who requested them can open them. If that is you, sign in.",
    "assistant.why":
      "Let an assistant such as Claude see the links that you sent, and change what they say. The names of files, titles, messages and the links themselves go to the company that runs the assistant. The files and passwords do not, and it can't take a link back.",
    "assistant.tool.list_transfers": "List sent files",
    "assistant.tool.change_transfer": "Change a link",
  },
  fr: {
    ...accessWords.fr,
    ...sendingWords.fr,
    "app.description":
      "Envoyez des fichiers avec un lien, qui expire quand vous le voulez.",
    "news.downloaded": "Vos fichiers ont été téléchargés",
    "home.label": "Envoyer des fichiers",
    "home.lead":
      "Envoyez des fichiers avec un lien. Vous choisissez quand il expire.",
    "home.transfers": "Vos envois en cours",
    "home.unseen": "+{count, plural, one {# nouveau} other {# nouveaux}}",
    "home.sentWith": "Envoyé avec {app}",
    "home.ends": "Expire le {date}",
    "home.downloads":
      "{count, plural, one {# téléchargement} other {# téléchargements}}",
    "home.copy": "Copier le lien vers {name}",
    "home.revoke": "Révoquer {name}",
    "home.revokeHint": "Révoquer le lien",
    "send.choose": "Choisir des fichiers",
    "send.drop":
      "Ou déposez des fichiers et des dossiers n'importe où sur cette page.",
    "pick.open": "Choisir dans Boites",
    "pick.title": "Fichiers dans Boites",
    "pick.all": "Tous les fichiers",
    "pick.up": "Dossier parent",
    "pick.empty": "Il n'y a pas de fichiers ici.",
    "pick.add":
      "Ajouter {count, plural, one {# fichier} other {# fichiers}} · {size}",
    "pick.tooMuch":
      "Un lien contient jusqu'à {count} fichiers. Choisissez-en moins.",
    "pick.again": "Réessayer",
    "pick.notAllowed":
      "Transfert a besoin de votre autorisation pour ouvrir vos fichiers dans Boites.",
    "pick.gone": "Il n'est plus dans Boites.",
    "pick.away": "Boites n'a pas répondu. Réessayez.",
    "pick.unanswered":
      "Pas de réponse. Vérifiez votre connexion internet et réessayez.",
    "send.chosen":
      "{count, plural, one {# fichier} other {# fichiers}} · {size}",
    "send.more": "Ajouter des fichiers",
    "send.send": "Obtenir un lien",
    "send.progress": "{done} sur {total}",
    "send.email": "Envoyer",
    "emails.title": "Envoyer le lien par e-mail",
    "emails.open": "Envoyer par e-mail le lien vers {name}",
    "emails.send": "Envoyer l'e-mail",
    "emails.emailed":
      "{count, plural, one {Envoyé à # personne} other {Envoyé à # personnes}}",
    "emails.missed":
      "{count, plural, one {# e-mail non envoyé} other {# e-mails non envoyés}}",
    "email.title": "{name} vous a envoyé des fichiers",
    "email.about": "Fichiers : {count} · {size} · jusqu'au {date}",
    "email.password":
      "Ils sont protégés par un mot de passe. {name} peut vous le donner.",
    "email.open": "Voir les fichiers",
    "email.why":
      "{name} ({email}) vous envoie ceci avec Transfert. Répondez pour lui écrire.",
    "email.careful":
      "Si vous ne connaissez pas cette personne, n'ouvrez pas le lien.",
    "change.title": "Modifier le lien",
    "change.open": "Modifier {name}",
    "change.end": "Le lien expire",
    "change.keepEnd": "Le {date}, comme maintenant",
    "change.fromToday": "Dans {days, plural, one {# jour} other {# jours}}",
    "change.password": "Nouveau mot de passe",
    "change.keepPassword": "Laissez vide pour garder l'actuel.",
    "change.noPassword": "Retirer le mot de passe",
    "change.save": "Enregistrer",
    "send.uploading":
      "Envoi de {count, plural, one {# fichier} other {# fichiers}}…",
    "send.again": "Envoyer autre chose",
    "send.tooMany": "Un lien contient jusqu'à {count} fichiers. Retirez-en.",
    "send.empty": "{name} est vide. Retirez-le.",
    "send.needsBoites":
      "Au-delà de {limit}, les fichiers de votre appareil passent par votre Boites. Connectez-la pour les envoyer.",
    "send.noRoom":
      "Au-delà de {limit}, les fichiers de votre appareil passent par Boites, qui n'a pas assez de place. Faites-y de la place, ou connectez-y votre Google Drive.",
    "send.changed":
      "Un fichier a changé dans Boites depuis votre choix. Choisissez-le de nouveau.",
    "send.notAllowed":
      "Transfert a besoin de votre autorisation pour vos fichiers dans Boites.",
    "send.full":
      "Vos liens sont pleins. Révoquez-en un, ou attendez qu'il expire.",
    "send.studioFull":
      "Transfert est plein pour le moment. Réessayez dans quelques jours, quand d'anciens liens auront expiré.",
    "send.failed": "Les fichiers n'ont pas pu être envoyés. Réessayez.",
    "handover.waits":
      "{count, plural, one {# fichier de {app} est prêt} other {# fichiers de {app} sont prêts}}. Connectez-vous pour {count, plural, one {l'envoyer} other {les envoyer}}.",
    "handover.back": "Revenir à {app}",
    "handover.gone":
      "Ces fichiers ne sont plus ici. Retournez d'où ils venaient, et envoyez-les de nouveau.",
    "waiting.title": "Pas encore envoyés",
    "waiting.files":
      "{name} · {count, plural, one {# fichier} other {# fichiers}}",
    "receive.label": "Recevoir des fichiers",
    "receive.ready":
      "{count, plural, one {Téléchargement prêt} other {# fichiers prêts}}",
    "receive.expired": "Lien expiré",
    "receive.unknown": "Pas encore de réponse",
    "receive.locked": "Mot de passe requis",
    "receive.lockedBody":
      "La personne qui a envoyé ces fichiers les a protégés par un mot de passe.",
    "receive.open": "Ouvrir",
    "receive.wrong": "Ce n'est pas le bon mot de passe.",
    "receive.tooFast": "Trop d'essais. Attendez une minute.",
    "receive.noAnswer":
      "Ce lien n'a pas pu être vérifié. Réessayez une fois la connexion revenue.",
    "receive.gone": "Les fichiers ont été supprimés ou le lien a expiré.",
    "receive.files": "{count, plural, one {# fichier} other {# fichiers}}",
    "receive.about": "{what} · {size} · jusqu'au {date}",
    "receive.downloadAll": "Tout télécharger · {size}",
    "receive.download": "Télécharger",
    "receive.oneByOne":
      "Trop lourd pour tout télécharger d'un coup. Ouvrez un fichier pour le télécharger.",
    "news.received": "{name} vous a envoyé des fichiers",
    "request.open": "Recevoir des fichiers",
    "request.title": "Recevoir des fichiers",
    "request.lead":
      "Vous obtenez un lien. Toute personne qui l'a peut vous envoyer des fichiers, sans compte.",
    "request.for": "Pour quoi",
    "request.forHint": "Ces personnes le voient, avec votre nom.",
    "request.message": "Message",
    "request.end": "L'envoi est possible pendant",
    "request.make": "Obtenir un lien",
    "request.ready":
      "Envoyez ce lien à qui a les fichiers. Vous serez prévenu à leur arrivée.",
    "request.again": "Terminé",
    "requests.title": "Vos demandes",
    "requests.answers":
      "{count, plural, =0 {Rien pour l'instant} one {# réponse} other {# réponses}}",
    "requests.copy": "Copier la demande {name}",
    "requests.close": "Fermer la demande {name}",
    "requests.closeHint": "Fermer la demande",
    "received.title": "Fichiers reçus",
    "received.about":
      "De {name} · {count, plural, one {# fichier} other {# fichiers}} · {size}",
    "received.delete": "Supprimer {name} de {from}",
    "received.deleteHint": "Supprimer les fichiers",
    "answer.label": "Envoyer des fichiers",
    "answer.lead":
      "{name} aimerait recevoir des fichiers de votre part. Aucun compte n'est nécessaire.",
    "answer.until": "Jusqu'au {date}.",
    "answer.from": "Votre nom",
    "answer.fromHint": "{name} le voit avec les fichiers.",
    "answer.message": "Message",
    "answer.send": "Envoyer à {name}",
    "answer.sent": "{name} a vos fichiers",
    "answer.sentBody":
      "{count, plural, one {# fichier} other {# fichiers}}. Seul le compte de {name} peut les ouvrir.",
    "answer.more": "En envoyer d'autres",
    "answer.goneTitle": "Cette demande est fermée",
    "answer.gone":
      "Elle ne prend plus de fichiers. La personne qui vous a envoyé le lien peut en créer un nouveau.",
    "requestFailure.RequestGone":
      "Cette demande vient d'être fermée. {name} peut vous envoyer un nouveau lien.",
    "requestFailure.NoRoom":
      "{name} n'a plus de place pour ces fichiers. Prévenez cette personne, ou envoyez-en moins.",
    "requestFailure.LinkGone":
      "Ces fichiers n'ont pas été pris. Envoyez-les de nouveau.",
    "requestFailure.TooFast":
      "C'était beaucoup d'un coup. Attendez une minute et réessayez.",
    "receive.private": "Ces fichiers sont pour quelqu'un d'autre",
    "receive.privateBody":
      "Seule la personne à qui ils sont destinés peut les ouvrir. Si c'est vous, connectez-vous.",
    "assistant.why":
      "Laissez un assistant comme Claude voir les liens que vous avez envoyés, et changer ce qu'ils disent. Les noms de fichiers, les titres, les messages et les liens eux-mêmes sont envoyés à l'entreprise qui gère l'assistant. Les fichiers et les mots de passe ne le sont pas, et il ne peut pas supprimer un lien.",
    "assistant.tool.list_transfers": "Lister les fichiers envoyés",
    "assistant.tool.change_transfer": "Modifier un lien",
  },
  ja: {
    ...accessWords.ja,
    ...sendingWords.ja,
    "app.description": "リンクでファイルを送れます。期限は自由に選べます。",
    "news.downloaded": "ファイルがダウンロードされました",
    "home.label": "ファイルを送る",
    "home.lead": "リンクでファイルを送れます。いつ期限が切れるかを選べます。",
    "home.transfers": "有効な送信",
    "home.unseen": "新着 {count}件",
    "home.sentWith": "{app} から送信",
    "home.ends": "{date}まで",
    "home.downloads": "ダウンロード {count}回",
    "home.copy": "{name}のリンクをコピー",
    "home.revoke": "{name} を無効にする",
    "home.revokeHint": "リンクを無効にする",
    "send.choose": "ファイルを選ぶ",
    "send.drop":
      "ファイルやフォルダは、このページのどこにでもドロップできます。",
    "pick.open": "Boites から選ぶ",
    "pick.title": "Boites のファイル",
    "pick.all": "すべてのファイル",
    "pick.up": "上のフォルダへ",
    "pick.empty": "ここにファイルはありません。",
    "pick.add": "{count}ファイルを追加 · {size}",
    "pick.tooMuch":
      "1 つのリンクに入るのは{count}ファイルまでです。減らしてください。",
    "pick.again": "もう一度試す",
    "pick.notAllowed": "Boites のファイルを開くには、許可が必要です。",
    "pick.gone": "Boites にはもうありません。",
    "pick.away": "Boites が応答しませんでした。もう一度お試しください。",
    "pick.unanswered":
      "応答がありませんでした。通信状況を確認して、もう一度お試しください。",
    "send.chosen": "{count}ファイル · {size}",
    "send.more": "ファイルを追加",
    "send.send": "リンクを作る",
    "send.progress": "{done} / {total}",
    "send.email": "送信",
    "emails.title": "リンクをメールで送る",
    "emails.open": "{name} のリンクをメールで送る",
    "emails.send": "メールを送信",
    "emails.emailed": "{count}人にメール",
    "emails.missed": "未送信{count}件",
    "email.title": "{name}さんからファイルが届きました",
    "email.about": "ファイル：{count}件 · {size} · {date}まで",
    "email.password":
      "パスワードで保護されています。{name}さんに確認してください。",
    "email.open": "ファイルを見る",
    "email.why":
      "{name}さん（{email}）が Transfert から送信しました。返信すると本人に届きます。",
    "email.careful": "心当たりがない場合は、リンクを開かないでください。",
    "change.title": "リンクを変更",
    "change.open": "{name} を変更",
    "change.end": "リンクの期限",
    "change.keepEnd": "{date}（変更しない）",
    "change.fromToday": "今日から{days}日後",
    "change.password": "新しいパスワード",
    "change.keepPassword": "空のままなら、今のパスワードを使い続けます。",
    "change.noPassword": "パスワードをなくす",
    "change.save": "保存",
    "send.uploading": "{count}件のファイルを送信中…",
    "send.again": "ほかのファイルを送る",
    "send.tooMany":
      "1 つのリンクで送れるのは {count} 件までです。ファイルを減らしてください。",
    "send.empty": "{name} は空のファイルです。外してください。",
    "send.needsBoites":
      "端末から {limit} を超えるファイルは Boites を通して送ります。送るには Boites に接続してください。",
    "send.noRoom":
      "端末から {limit} を超えるファイルは Boites を通して送りますが、空き容量が足りません。Boites の容量を空けるか、Google ドライブを接続してください。",
    "send.changed":
      "選んだあとで Boites のファイルが変わりました。もう一度選んでください。",
    "send.notAllowed": "Boites のファイルを使うには許可が必要です。",
    "send.full":
      "リンクの容量がいっぱいです。どれかを無効にするか、期限が切れるまでお待ちください。",
    "send.studioFull":
      "現在、Transfert の容量がいっぱいです。古いリンクの期限が切れる数日後にもう一度お試しください。",
    "send.failed": "ファイルを送信できませんでした。もう一度お試しください。",
    "handover.waits":
      "{app} の{count}ファイルを送る準備ができました。送るにはサインインしてください。",
    "handover.back": "{app} に戻る",
    "handover.gone":
      "これらのファイルはもうここにありません。元のアプリに戻って、もう一度送ってください。",
    "waiting.title": "未送信",
    "waiting.files": "{name}・{count}ファイル",
    "receive.label": "ファイルを受け取る",
    "receive.ready":
      "{count, plural, =1 {ダウンロードできます} other {# 件のファイルを受け取れます}}",
    "receive.expired": "リンクの期限切れ",
    "receive.unknown": "まだ応答がありません",
    "receive.locked": "パスワードが必要です",
    "receive.lockedBody":
      "送った人が、このファイルをパスワードで保護しています。",
    "receive.open": "開く",
    "receive.wrong": "パスワードが違います。",
    "receive.tooFast": "試した回数が多すぎます。1 分ほどお待ちください。",
    "receive.noAnswer":
      "リンクを確認できませんでした。接続が戻ったらもう一度お試しください。",
    "receive.gone": "ファイルが削除されたか、リンクの期限が切れています。",
    "receive.files": "{count}件のファイル",
    "receive.about": "{what} · {size} · {date}まで",
    "receive.downloadAll": "すべてダウンロード · {size}",
    "receive.download": "ダウンロード",
    "receive.oneByOne":
      "大きすぎてまとめてダウンロードできません。ファイルを開いてダウンロードしてください。",
    "news.received": "{name} さんからファイルが届きました",
    "request.open": "ファイルを依頼する",
    "request.title": "ファイルを依頼する",
    "request.lead":
      "リンクができます。受け取った人は、アカウントなしでファイルを送れます。",
    "request.for": "用件",
    "request.forHint": "お名前と一緒に相手に表示されます。",
    "request.message": "メッセージ",
    "request.end": "受付期間",
    "request.make": "リンクを作る",
    "request.ready":
      "ファイルを持っている人にこのリンクを送ってください。届いたらお知らせします。",
    "request.again": "完了",
    "requests.title": "依頼中",
    "requests.answers":
      "{count, plural, =0 {まだ届いていません} other {#回届きました}}",
    "requests.copy": "{name} の依頼リンクをコピー",
    "requests.close": "{name} の依頼を終了",
    "requests.closeHint": "依頼を終了",
    "received.title": "届いたファイル",
    "received.about": "{name} さんから · {count}ファイル · {size}",
    "received.delete": "{from} さんからの {name} を削除",
    "received.deleteHint": "ファイルを削除",
    "answer.label": "ファイルを送る",
    "answer.lead":
      "{name} さんがファイルを依頼しています。アカウントは不要です。",
    "answer.until": "{date}まで。",
    "answer.from": "お名前",
    "answer.fromHint": "ファイルと一緒に {name} さんに表示されます。",
    "answer.message": "メッセージ",
    "answer.send": "{name} さんに送る",
    "answer.sent": "{name} さんに届きました",
    "answer.sentBody": "{count}ファイル。開けるのは {name} さんだけです。",
    "answer.more": "さらに送る",
    "answer.goneTitle": "この依頼は終了しました",
    "answer.gone":
      "ファイルは受け付けていません。リンクを送ってきた人が新しいリンクを作れます。",
    "requestFailure.RequestGone":
      "この依頼は終了したところです。{name} さんが新しいリンクを送れます。",
    "requestFailure.NoRoom":
      "{name} さんの容量が足りません。本人に伝えるか、ファイルを減らしてください。",
    "requestFailure.LinkGone":
      "ファイルを受け付けられませんでした。もう一度送ってください。",
    "requestFailure.TooFast":
      "短い間に多く送信しました。1 分ほど待って、もう一度お試しください。",
    "receive.private": "ほかの人宛てのファイルです",
    "receive.privateBody":
      "開けるのは依頼した本人だけです。ご本人の場合はサインインしてください。",
    "assistant.why":
      "Claude などのアシスタントが、送ったリンクを見て、その説明を変更できるようにします。ファイル名、タイトル、メッセージ、リンクは、アシスタントの運営会社に送られます。ファイルの中身とパスワードは送られません。リンクを取り消すこともできません。",
    "assistant.tool.list_transfers": "送ったファイルを一覧表示",
    "assistant.tool.change_transfer": "リンクを変更",
  },
});

export type MessageKey = WordKey<typeof useWords>;

const blank = /\{(\w+)\}/g;

/** One message with its blanks filled in, where there is no component. */
export const filledIn = (
  language: Parameters<typeof wordIn>[0],
  key: Parameters<typeof wordIn>[1],
  blanks: Readonly<Record<string, string>> = {},
): string =>
  wordIn(language, key).replace(
    blank,
    (all, name: string) => blanks[name] ?? all,
  );
