import { defineCatalogs } from "@shikanime-studio/design/i18n";

/**
 * The words around letting an app use someone's files in Boites. An app takes
 * them into its own words.
 */
export const { catalogs: boitesWords, useWords: useBoitesWords } =
  defineCatalogs({
    en: {
      "boites.connect": "Connect Boites",
      "boites.allowed": "{app} can use Boites",
      "boites.allowedBody": "Close this window and go back to where you were.",
      "boites.goOnHere": "Go on here",
      "boites.opening": "Opening Boites",
      "boites.notAllowed": "Boites is not connected",
      "boites.refused":
        "{app} needs your permission to use your files there. Nothing was changed.",
      "boites.away":
        "Accounts did not answer. Check your connection and try again.",
      "boites.again": "Try again",
    },
    fr: {
      "boites.connect": "Connecter Boites",
      "boites.allowed": "{app} peut utiliser Boites",
      "boites.allowedBody": "Fermez cette fenêtre et revenez où vous étiez.",
      "boites.goOnHere": "Continuer ici",
      "boites.opening": "Ouverture de Boites",
      "boites.notAllowed": "Boites n'est pas connecté",
      "boites.refused":
        "{app} a besoin de votre autorisation pour utiliser vos fichiers. Rien n'a changé.",
      "boites.away":
        "Accounts n'a pas répondu. Vérifiez votre connexion internet et réessayez.",
      "boites.again": "Réessayer",
    },
    ja: {
      "boites.connect": "Boites に接続",
      "boites.allowed": "{app} で Boites を使えるようになりました",
      "boites.allowedBody":
        "このウィンドウを閉じて、元の画面に戻ってください。",
      "boites.goOnHere": "ここで続ける",
      "boites.opening": "Boites を開いています",
      "boites.notAllowed": "Boites に接続できませんでした",
      "boites.refused":
        "{app} でファイルを使うには許可が必要です。何も変更されていません。",
      "boites.away":
        "Accounts が応答しませんでした。通信状況を確認して、もう一度お試しください。",
      "boites.again": "もう一度試す",
    },
  });
