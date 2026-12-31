import { defineCatalogs } from "@shikanime-studio/design/i18n";

/**
 * The words around letting an app do something in another one. An app takes them
 * into its own words.
 */
export const { catalogs: accessWords, useWords: useAccessWords } =
  defineCatalogs({
    en: {
      "access.connect": "Connect {other}",
      "access.allowed": "{app} can use {other}",
      "access.allowedBody": "Close this window and go back to where you were.",
      "access.goOnHere": "Go on here",
      "access.opening": "Opening {other}",
      "access.notAllowed": "{other} is not connected",
      "access.refused":
        "{app} needs your permission for that. Nothing was changed.",
      "access.away":
        "Accounts did not answer. Check your connection and try again.",
      "access.again": "Try again",
    },
    fr: {
      "access.connect": "Connecter {other}",
      "access.allowed": "{app} peut utiliser {other}",
      "access.allowedBody": "Fermez cette fenêtre et revenez où vous étiez.",
      "access.goOnHere": "Continuer ici",
      "access.opening": "Ouverture de {other}",
      "access.notAllowed": "{other} n'est pas connecté",
      "access.refused":
        "{app} a besoin de votre autorisation. Rien n'a changé.",
      "access.away":
        "Accounts n'a pas répondu. Vérifiez votre connexion internet et réessayez.",
      "access.again": "Réessayer",
    },
    ja: {
      "access.connect": "{other} に接続",
      "access.allowed": "{app} で {other} を使えるようになりました",
      "access.allowedBody":
        "このウィンドウを閉じて、元の画面に戻ってください。",
      "access.goOnHere": "ここで続ける",
      "access.opening": "{other} を開いています",
      "access.notAllowed": "{other} に接続できませんでした",
      "access.refused":
        "{app} にはあなたの許可が必要です。何も変更されていません。",
      "access.away":
        "Accounts が応答しませんでした。通信状況を確認して、もう一度お試しください。",
      "access.again": "もう一度試す",
    },
  });
