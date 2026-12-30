import type { WordKey } from "@shikanime-studio/design/i18n";
import type { CopyState } from "../use-copy";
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
    "emails.to": "Email it to",
    "emails.toHint":
      "Leave it empty for only a link. Put a space or a comma between addresses.",
    "emails.wrong": "{address} is not an email address.",
    "emails.tooMany": "A link goes to up to {count} addresses at a time.",
    "emails.list": "Emails",
    "emails.again": "Try again",
    "emails.otherWay":
      "The link works all the same: copy it and send it another way.",
    "emails.outcome.waiting": "Not sent yet.",
    "emails.outcome.sent": "Sent.",
    "emails.outcome.refused":
      "Not sent: this address takes no email from us. Check how it is written.",
    "emails.outcome.tooMany":
      "Not sent: you reached the emails of a day. Try again tomorrow.",
    "emails.outcome.unreachable":
      "Not sent: Transfert can't email this address yet.",
    "emails.outcome.unavailable":
      "Not sent: the email service did not answer. Try again.",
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
    "sending.title": "Send with Transfert",
    "sending.files": "{count, plural, one {# file} other {# files}}",
    "sending.get": "Get a link",
    "sending.send": "Send",
    "sending.opening": "One moment…",
    "sending.preparing":
      "Preparing {count, plural, one {# file} other {# files}}…",
    "sending.uploading":
      "Sending {count, plural, one {# file} other {# files}}…",
    "sending.done": "{done} of {total}",
    "sending.stop": "Stop",
    "sending.close": "Done",
    "sending.allow": "Allow it",
    "sending.allowHint":
      "{app} needs your permission to send files with Transfert, once. It is asked in another tab. Then come back here.",
    "sending.signIn": "Sign in",
    "sending.signInHint":
      "Sign in to send files with a link. It opens another tab. Then come back here.",
    "sending.goOn": "I'm back, go on",
    "sending.allowed": "All set. Close this tab and go back to where you were.",
    "sending.notAllowed":
      "Nothing was allowed. Close this tab and try again when you want.",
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
    "failure.NotConnected":
      "Transfert may not be used for you any more. Allow it again.",
    "failure.NoRoom":
      "Your links hold as much as they can. Revoke one in Transfert, or wait for one to expire.",
    "failure.StudioFull":
      "Transfert is full at the moment. Try again in a few days, when older links have expired.",
    "failure.TooFast": "You sent a lot just now. Wait a minute and try again.",
    "failure.OtherFiles":
      "The files changed since the last try. Send them again as a new link.",
    "failure.LinkGone": "This link has ended. Send the files again.",
    "failure.TransfertAway":
      "Transfert does not answer now. Try again in a while.",
    "failure.NoTab":
      "The browser did not open a tab. Allow it for this page and try again.",
  },
  fr: {
    "emails.to": "Envoyer par e-mail à",
    "emails.toHint":
      "Laissez vide pour n'avoir qu'un lien. Séparez les adresses par un espace ou une virgule.",
    "emails.wrong": "{address} n'est pas une adresse e-mail.",
    "emails.tooMany": "Un lien s'envoie à {count} adresses au plus à la fois.",
    "emails.list": "E-mails",
    "emails.again": "Réessayer",
    "emails.otherWay":
      "Le lien fonctionne quand même : copiez-le et envoyez-le autrement.",
    "emails.outcome.waiting": "Pas encore envoyé.",
    "emails.outcome.sent": "Envoyé.",
    "emails.outcome.refused":
      "Non envoyé : cette adresse n'accepte pas nos e-mails. Vérifiez son écriture.",
    "emails.outcome.tooMany":
      "Non envoyé : vous avez atteint le nombre d'e-mails par jour. Réessayez demain.",
    "emails.outcome.unreachable":
      "Non envoyé : Transfert ne peut pas encore écrire à cette adresse.",
    "emails.outcome.unavailable":
      "Non envoyé : le service d'e-mail n'a pas répondu. Réessayez.",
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
    "sending.title": "Envoyer avec Transfert",
    "sending.files": "{count, plural, one {# fichier} other {# fichiers}}",
    "sending.get": "Obtenir un lien",
    "sending.send": "Envoyer",
    "sending.opening": "Un instant…",
    "sending.preparing":
      "Préparation de {count, plural, one {# fichier} other {# fichiers}}…",
    "sending.uploading":
      "Envoi de {count, plural, one {# fichier} other {# fichiers}}…",
    "sending.done": "{done} sur {total}",
    "sending.stop": "Arrêter",
    "sending.close": "Terminé",
    "sending.allow": "Autoriser",
    "sending.allowHint":
      "{app} a besoin de votre accord, une seule fois, pour envoyer des fichiers avec Transfert. Il est demandé dans un autre onglet. Revenez ensuite ici.",
    "sending.signIn": "Se connecter",
    "sending.signInHint":
      "Connectez-vous pour envoyer des fichiers avec un lien. Un autre onglet s'ouvre. Revenez ensuite ici.",
    "sending.goOn": "Je suis de retour, continuer",
    "sending.allowed":
      "C'est fait. Fermez cet onglet et revenez où vous étiez.",
    "sending.notAllowed":
      "Rien n'a été autorisé. Fermez cet onglet et réessayez quand vous voulez.",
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
    "failure.NotConnected":
      "Transfert ne peut plus être utilisé en votre nom. Autorisez-le de nouveau.",
    "failure.NoRoom":
      "Vos liens sont pleins. Révoquez-en un dans Transfert, ou attendez qu'il expire.",
    "failure.StudioFull":
      "Transfert est plein pour le moment. Réessayez dans quelques jours, quand d'anciens liens auront expiré.",
    "failure.TooFast":
      "Vous venez de beaucoup envoyer. Attendez une minute et réessayez.",
    "failure.OtherFiles":
      "Les fichiers ont changé depuis le dernier essai. Envoyez-les de nouveau avec un nouveau lien.",
    "failure.LinkGone": "Ce lien a expiré. Envoyez de nouveau les fichiers.",
    "failure.TransfertAway":
      "Transfert ne répond pas pour le moment. Réessayez dans un instant.",
    "failure.NoTab":
      "Le navigateur n'a pas ouvert d'onglet. Autorisez-le pour cette page et réessayez.",
  },
  ja: {
    "emails.to": "メールの宛先",
    "emails.toHint":
      "リンクだけが必要な場合は空のままにしてください。アドレスはスペースかカンマで区切ります。",
    "emails.wrong": "{address} はメールアドレスではありません。",
    "emails.tooMany": "一度に送れる宛先は {count} 件までです。",
    "emails.list": "メール",
    "emails.again": "もう一度試す",
    "emails.otherWay":
      "リンクはそのまま使えます。コピーして別の方法で送ってください。",
    "emails.outcome.waiting": "まだ送信されていません。",
    "emails.outcome.sent": "送信しました。",
    "emails.outcome.refused":
      "送信できません：このアドレスは受け付けられませんでした。入力を確認してください。",
    "emails.outcome.tooMany":
      "送信できません：1日の上限に達しました。明日もう一度お試しください。",
    "emails.outcome.unreachable":
      "送信できません：Transfert からはまだこのアドレスにメールを送れません。",
    "emails.outcome.unavailable":
      "送信できません：メールサービスが応答しませんでした。もう一度お試しください。",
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
    "sending.title": "Transfert で送る",
    "sending.files": "{count}ファイル",
    "sending.get": "リンクを作る",
    "sending.send": "送信",
    "sending.opening": "お待ちください…",
    "sending.preparing": "{count}件のファイルを準備中…",
    "sending.uploading": "{count}件のファイルを送信中…",
    "sending.done": "{done} / {total}",
    "sending.stop": "中止",
    "sending.close": "完了",
    "sending.allow": "許可する",
    "sending.allowHint":
      "{app} が Transfert でファイルを送るには、一度だけ許可が必要です。別のタブで確認し、終わったらここに戻ってください。",
    "sending.signIn": "サインイン",
    "sending.signInHint":
      "リンクでファイルを送るにはサインインしてください。別のタブが開きます。終わったらここに戻ってください。",
    "sending.goOn": "戻ったので続ける",
    "sending.allowed":
      "完了しました。このタブを閉じて、元の画面に戻ってください。",
    "sending.notAllowed":
      "許可されませんでした。このタブを閉じて、必要なときにもう一度お試しください。",
    "failure.FileUnread":
      "{name} を読み込めませんでした。もう一度試すか、外してください。",
    "failure.TooManyFiles":
      "1つのリンクで送れるのは {most} 件までですが、{count} 件あります。減らしてください。",
    "failure.FileEmpty": "{name} は空のファイルです。外してください。",
    "failure.FilesTooLarge":
      "合計 {size} です。1つのリンクで送れるのは {most} までです。減らすか、小さくしてください。",
    "failure.NoAnswer":
      "応答がありませんでした。接続を確認して、もう一度お試しください。途中から再開します。",
    "failure.FileNotStored":
      "{name} を送信できませんでした。もう一度お試しください。途中から再開します。",
    "failure.NotSignedIn":
      "サインアウトしています。サインインして、もう一度お試しください。",
    "failure.NotConnected":
      "Transfert の利用が許可されていません。もう一度許可してください。",
    "failure.NoRoom":
      "リンクの容量がいっぱいです。Transfert でどれかを無効にするか、期限が切れるまでお待ちください。",
    "failure.StudioFull":
      "現在、Transfert の容量がいっぱいです。古いリンクの期限が切れる数日後にもう一度お試しください。",
    "failure.TooFast":
      "短い間に多く送信しました。1分ほど待って、もう一度お試しください。",
    "failure.OtherFiles":
      "前回からファイルが変わりました。新しいリンクで送り直してください。",
    "failure.LinkGone":
      "このリンクは終了しています。ファイルを送り直してください。",
    "failure.TransfertAway":
      "Transfert が応答しません。しばらくしてからもう一度お試しください。",
    "failure.NoTab":
      "ブラウザがタブを開きませんでした。このページに許可して、もう一度お試しください。",
  },
});
export type SendingWordKey = WordKey<typeof useSendingWords>;

/** What the button that copies a link says. */
export const copyLabel = {
  rest: "link.copy",
  copied: "link.copied",
  refused: "link.notCopied",
} as const satisfies Record<CopyState, SendingWordKey>;
