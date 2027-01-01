import type { WordKey } from "@shikanime-studio/design/i18n";
import type { Copying } from "../copying";
import { defineCatalogs } from "@shikanime-studio/design/i18n";

/**
 * The words around a link that is sent, wherever it is. An app that shows some
 * of these parts in its own pages takes them into its own words.
 */
export const {
  catalogs: sendingWords,
  useWords: useSendingWords,
  wordIn: sendingWordIn,
} = defineCatalogs({
  en: {
    "emails.to": "Send it to",
    "emails.address": "Handle or email address",
    "emails.add": "Add",
    "emails.added": "Gets the link",
    "emails.remove": "Remove {address}",
    "emails.wrong": "{address} is no email address or @handle.",
    "emails.tooMany": "A link goes to up to {count} people at a time.",
    "emails.list": "Sent to",
    "emails.again": "Try again",
    "emails.otherWay":
      "The link works all the same: copy it and send it another way.",
    "emails.outcome.waiting": "Not sent yet.",
    "emails.outcome.sent": "Sent.",
    "emails.outcome.refused":
      "Not sent: this address takes no email from us. Check how it is written.",
    "emails.outcome.tooMany":
      "Not sent: you reached what a day allows. Try again tomorrow.",
    "emails.outcome.unreachable":
      "Not sent: Transfert can't email this address yet.",
    "emails.outcome.unavailable":
      "Not sent: the email service did not answer. Try again.",
    "handles.outcome.sent": "Sent to their notifications.",
    "handles.outcome.nobody": "Not sent: nobody has this handle.",
    "handles.outcome.refused":
      "Not sent: they get no notifications from Transfert.",
    "handles.outcome.unavailable":
      "Not sent: the studio's accounts did not answer. Try again.",
    "details.title": "Name",
    "details.message": "Message",
    "details.end": "The link ends after",
    "details.days": "{days, plural, one {# day} other {# days}}",
    "details.password": "Password",
    "details.passwordHint":
      "Leave it empty for none. Send it apart from the link.",
    "details.passwordShort": "Use at least {count} characters.",
    "link.ready": "Link ready",
    "link.copy": "Copy link",
    "link.copied": "Copied!",
    "link.notCopied": "Could not copy",
    "link.hint": "Anyone with this link can download until it expires.",
    "link.hintPassword":
      "Who has this link needs the password too. Send it apart.",
    "sending.preparing":
      "Preparing {count, plural, one {# file} other {# files}}…",
    "sending.uploading":
      "Sending {count, plural, one {# file} other {# files}}…",
    "sending.done": "{done} of {total}",
    "sending.stop": "Stop",
    "failure.FileUnread":
      "{name} could not be read. Try again, or leave it out.",
    "failure.TooManyFiles":
      "A link holds up to {most} files, and these are {count}. Choose fewer.",
    "failure.FileEmpty": "{name} is empty. Leave it out.",
    "failure.FilesTooLarge":
      "These files take {size}, and a link holds up to {most}. Choose fewer, or make them smaller.",
    "failure.NoAnswer":
      "Nothing answered. Check your connection and try again: it goes on from where it stopped.",
    "failure.FileNotStored":
      "{name} did not get through. Try again: it goes on from where it stopped.",
    "failure.NotSignedIn": "You are signed out. Sign in and try again.",
    "failure.NotKept":
      "This browser has no room for these files. Free some space, or choose fewer.",
    "failure.NoRoom":
      "Your links hold as much as they can. Revoke one in Transfert, or wait for one to expire.",
    "failure.StudioFull":
      "The service is out of capacity. Try again in a few days, when older links have expired.",
    "failure.TooFast": "You sent a lot just now. Wait a minute and try again.",
    "failure.OtherFiles":
      "The files changed since the last try. Send them again as a new link.",
    "failure.LinkGone": "This link has ended. Send the files again.",
    "failure.TransfertAway":
      "Transfert does not answer now. Try again in a while.",
  },
  fr: {
    "emails.to": "Envoyer à",
    "emails.address": "Identifiant ou adresse e-mail",
    "emails.add": "Ajouter",
    "emails.added": "Reçoivent le lien",
    "emails.remove": "Retirer {address}",
    "emails.wrong": "{address} n'est ni une adresse e-mail ni un @identifiant.",
    "emails.tooMany": "Un lien s'envoie à {count} personnes au plus à la fois.",
    "emails.list": "Envoyé à",
    "emails.again": "Réessayer",
    "emails.otherWay":
      "Le lien fonctionne quand même : copiez-le et envoyez-le autrement.",
    "emails.outcome.waiting": "Pas encore envoyé.",
    "emails.outcome.sent": "Envoyé.",
    "emails.outcome.refused":
      "Non envoyé : cette adresse n'accepte pas nos e-mails. Vérifiez son écriture.",
    "emails.outcome.tooMany":
      "Non envoyé : vous avez atteint la limite d'une journée. Réessayez demain.",
    "emails.outcome.unreachable":
      "Non envoyé : Transfert ne peut pas encore écrire à cette adresse.",
    "emails.outcome.unavailable":
      "Non envoyé : le service d'e-mail n'a pas répondu. Réessayez.",
    "handles.outcome.sent": "Envoyé dans ses notifications.",
    "handles.outcome.nobody": "Non envoyé : personne n'a cet identifiant.",
    "handles.outcome.refused":
      "Non envoyé : cette personne ne reçoit pas de notifications de Transfert.",
    "handles.outcome.unavailable":
      "Non envoyé : les comptes du studio n'ont pas répondu. Réessayez.",
    "details.title": "Nom",
    "details.message": "Message",
    "details.end": "Le lien expire après",
    "details.days": "{days, plural, one {# jour} other {# jours}}",
    "details.password": "Mot de passe",
    "details.passwordHint":
      "Laissez vide pour ne pas en mettre. Envoyez-le séparément du lien.",
    "details.passwordShort": "Utilisez au moins {count} caractères.",
    "link.ready": "Le lien est prêt",
    "link.copy": "Copier le lien",
    "link.copied": "Copié !",
    "link.notCopied": "Copie impossible",
    "link.hint":
      "Toute personne ayant ce lien peut télécharger jusqu'à son expiration.",
    "link.hintPassword":
      "Avec ce lien, il faut aussi le mot de passe. Envoyez-le séparément.",
    "sending.preparing":
      "Préparation de {count, plural, one {# fichier} other {# fichiers}}…",
    "sending.uploading":
      "Envoi de {count, plural, one {# fichier} other {# fichiers}}…",
    "sending.done": "{done} sur {total}",
    "sending.stop": "Arrêter",
    "failure.FileUnread":
      "{name} n'a pas pu être lu. Réessayez, ou retirez-le.",
    "failure.TooManyFiles":
      "Un lien contient jusqu'à {most} fichiers, et il y en a {count}. Choisissez-en moins.",
    "failure.FileEmpty": "{name} est vide. Retirez-le.",
    "failure.FilesTooLarge":
      "Ces fichiers pèsent {size}, et un lien contient jusqu'à {most}. Choisissez-en moins, ou réduisez-les.",
    "failure.NoAnswer":
      "Rien n'a répondu. Vérifiez votre connexion et réessayez : l'envoi reprend où il s'est arrêté.",
    "failure.FileNotStored":
      "{name} n'est pas arrivé. Réessayez : l'envoi reprend où il s'est arrêté.",
    "failure.NotSignedIn": "Vous êtes déconnecté. Connectez-vous et réessayez.",
    "failure.NotKept":
      "Ce navigateur n'a pas la place pour ces fichiers. Libérez de l'espace, ou choisissez-en moins.",
    "failure.NoRoom":
      "Vos liens sont pleins. Révoquez-en un dans Transfert, ou attendez qu'il expire.",
    "failure.StudioFull":
      "Le service est saturé. Réessayez dans quelques jours, quand d'anciens liens auront expiré.",
    "failure.TooFast":
      "Vous venez de beaucoup envoyer. Attendez une minute et réessayez.",
    "failure.OtherFiles":
      "Les fichiers ont changé depuis le dernier essai. Envoyez-les de nouveau avec un nouveau lien.",
    "failure.LinkGone": "Ce lien a expiré. Envoyez de nouveau les fichiers.",
    "failure.TransfertAway":
      "Transfert ne répond pas pour le moment. Réessayez dans un instant.",
  },
  ja: {
    "emails.to": "送る相手",
    "emails.address": "ユーザー名またはメールアドレス",
    "emails.add": "追加",
    "emails.added": "リンクが届く人",
    "emails.remove": "{address} を外す",
    "emails.wrong":
      "{address} はメールアドレスでも @ユーザー名でもありません。",
    "emails.tooMany": "一度に送れる相手は {count} 人までです。",
    "emails.list": "送信先",
    "emails.again": "もう一度試す",
    "emails.otherWay":
      "リンクはそのまま使えます。コピーして別の方法で送ってください。",
    "emails.outcome.waiting": "まだ送信されていません。",
    "emails.outcome.sent": "送信しました。",
    "emails.outcome.refused":
      "送信できません：このアドレスは受け付けられませんでした。入力を確認してください。",
    "emails.outcome.tooMany":
      "送信できません：1 日の上限に達しました。明日もう一度お試しください。",
    "emails.outcome.unreachable":
      "送信できません：Transfert からはまだこのアドレスにメールを送れません。",
    "emails.outcome.unavailable":
      "送信できません：メールサービスが応答しませんでした。もう一度お試しください。",
    "handles.outcome.sent": "通知に届きました。",
    "handles.outcome.nobody": "送信できません：このユーザー名の人はいません。",
    "handles.outcome.refused":
      "送信できません：この人は Transfert からの通知を受け取っていません。",
    "handles.outcome.unavailable":
      "送信できません：スタジオのアカウントが応答しませんでした。もう一度お試しください。",
    "details.title": "名前",
    "details.message": "メッセージ",
    "details.end": "リンクの期限",
    "details.days": "{days}日",
    "details.password": "パスワード",
    "details.passwordHint":
      "不要なら空のままにします。リンクとは別に伝えてください。",
    "details.passwordShort": "{count}文字以上にしてください。",
    "link.ready": "リンクができました",
    "link.copy": "リンクをコピー",
    "link.copied": "コピーしました",
    "link.notCopied": "コピーできません",
    "link.hint":
      "期限が切れるまで、このリンクを知っている人は誰でもダウンロードできます。",
    "link.hintPassword":
      "ダウンロードにはパスワードも必要です。リンクとは別に伝えてください。",
    "sending.preparing": "{count}件のファイルを準備中…",
    "sending.uploading": "{count}件のファイルを送信中…",
    "sending.done": "{done} / {total}",
    "sending.stop": "中止",
    "failure.FileUnread":
      "{name} を読み込めませんでした。もう一度試すか、外してください。",
    "failure.TooManyFiles":
      "1 つのリンクで送れるのは {most} 件までですが、{count} 件あります。減らしてください。",
    "failure.FileEmpty": "{name} は空のファイルです。外してください。",
    "failure.FilesTooLarge":
      "合計 {size} です。1 つのリンクで送れるのは {most} までです。減らすか、小さくしてください。",
    "failure.NoAnswer":
      "応答がありませんでした。接続を確認して、もう一度お試しください。途中から再開します。",
    "failure.FileNotStored":
      "{name} を送信できませんでした。もう一度お試しください。途中から再開します。",
    "failure.NotSignedIn":
      "サインアウトしています。サインインして、もう一度お試しください。",
    "failure.NotKept":
      "このブラウザにはこれらのファイルを置く空きがありません。空きを増やすか、ファイルを減らしてください。",
    "failure.NoRoom":
      "リンクの容量がいっぱいです。Transfert でどれかを無効にするか、期限が切れるまでお待ちください。",
    "failure.StudioFull":
      "サービスの容量が上限に達しています。古いリンクの期限が切れる数日後にもう一度お試しください。",
    "failure.TooFast":
      "短い間に多く送信しました。1 分ほど待って、もう一度お試しください。",
    "failure.OtherFiles":
      "前回からファイルが変わりました。新しいリンクで送り直してください。",
    "failure.LinkGone":
      "このリンクは終了しています。ファイルを送り直してください。",
    "failure.TransfertAway":
      "Transfert が応答しません。しばらくしてからもう一度お試しください。",
  },
});
export type SendingWordKey = WordKey<typeof useSendingWords>;

/** What the button that copies a link says. */
export const copyLabel = {
  Rest: "link.copy",
  Copied: "link.copied",
  Refused: "link.notCopied",
} as const satisfies Record<Copying["_tag"], SendingWordKey>;
