import type { WordKey } from "@shikanime-studio/design/i18n";
import { defineCatalogs } from "@shikanime-studio/design/i18n";
import { boitesWords } from "@shikanime-studio/foundation/boites/words";
import { sendingWords } from "@shikanime-studio/foundation/sending/words";

export const { catalogs, useWords, wordIn } = defineCatalogs({
  en: {
    ...sendingWords.en,
    ...boitesWords.en,
    "app.description": "Send files with a link that ends when you choose.",
    "news.downloaded": "Your files were downloaded",
    "nav.drive": "Drive",
    "nav.phone": "Transfert on a phone",
    signIn: "Sign in",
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
    "pick.tooMuch":
      "A link holds up to {count} files and {limit}. Choose fewer.",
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
    "email.password": "They are protected with a password. Ask {name} for it.",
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
    "send.tooLarge": "These files are too large. A link holds up to {limit}.",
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
    "news.received": "{name} sent you files",
    "ask.open": "Ask for files",
    "ask.title": "Ask for files",
    "ask.lead":
      "You get a link. Anyone who has it can send you files, without an account.",
    "ask.for": "What for",
    "ask.forHint": "They see it, with your name.",
    "ask.message": "Message",
    "ask.end": "They can send files for",
    "ask.make": "Get a link",
    "ask.ready":
      "Send this link to who has the files. You are told when some arrive.",
    "ask.again": "Done",
    "asks.title": "Your requests",
    "asks.answers":
      "{count, plural, =0 {Nothing yet} one {Answered once} other {Answered # times}}",
    "asks.copy": "Copy the request {name}",
    "asks.close": "Close the request {name}",
    "asks.closeHint": "Close request",
    "received.title": "Files you received",
    "received.about":
      "From {name} · {count, plural, one {# file} other {# files}} · {size}",
    "received.delete": "Delete {name} from {from}",
    "received.deleteHint": "Delete files",
    "answer.label": "Send files",
    "answer.lead": "{name} asks you for files. You need no account.",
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
      "It takes no more files. Ask who sent you the link for a new one.",
    "requestFailure.RequestGone":
      "This request was closed just now. Ask {name} for a new link.",
    "requestFailure.NoRoom":
      "{name} has no room left for these files. Tell them, or send fewer.",
    "requestFailure.LinkGone": "These files were not taken. Send them again.",
    "requestFailure.TooFast":
      "That was a lot at once. Wait a minute and try again.",
    "receive.private": "These files are for someone else",
    "receive.privateBody":
      "Only who asked for them can open them. If that is you, sign in.",
    "drive.opening": "Opening the drive",
    "drive.deniedTitle": "Sign in to open your drive",
    "drive.deniedBody":
      "It keeps files until you delete them. Anyone can send files with a link.",
    "drive.open": "Open the drive",
    "drive.noFolder": "This folder did not open",
    "drive.yourFiles": "Your files",
    "drive.folders": "Folders",
    "drive.files": "Files",
    "drive.emptyTitle": "Nothing here yet",
    "drive.emptyBody": "Add files, or drop them here.",
    "drive.preview": "Preview {name}",
    "drive.choose": "Choose {name}",
    "drive.chosenFiles": "Chosen files",
    "drive.chosen": "{count} chosen · {size}",
    "drive.clear": "Clear",
    "drive.sendLink": "Send a link",
    "drive.done": "Done",
    "drive.download": "Download",
    "drive.keep": "Keep on this device",
    "drive.letGo": "Remove from this device",
    "drive.kept": "On this device",
    "drive.waiting": "Not in the drive yet",
    "drive.waitingItems":
      "{name} · {count, plural, one {# item} other {# items}}",
    "drive.linkLater": "Files that wait to be sent can't have a link yet",
    "drive.delete": "Delete",
    "drive.actions": "Actions for {name}",
    "drive.deleteTitle": "Delete {name}?",
    "drive.deleteFolder":
      "It goes with everything in it, and can't be brought back here.",
    "drive.deleteFile": "It can't be brought back here.",
    "drive.toAdd": "Files to add",
    "drive.add": "Add files",
    "drive.newFolder": "New folder",
    "drive.name": "Name",
    "drive.create": "Create",
    "drive.adding": "Adding {name}",
    "drive.progress": "{done} of {total}",
    "drive.used": "Used",
    "drive.usage": "{used} of {quota}",
    "drive.usedOnly": "{used} used",
    "storage.section": "Storage",
    "storage.none": "Choose where to keep your files",
    "storage.lead":
      "Your drive and the folders of your projects are kept in your own Google Drive, in a folder named Transfert.",
    "storage.studio":
      "You have room in the studio's storage. New files go there until you connect a Google Drive.",
    "storage.limits":
      "Transfert only reaches the files that it made there, and nothing else in your Google Drive. The people of your projects open theirs through Transfert, and need no Google account.",
    "storage.connect": "Connect Google Drive",
    "storage.unavailable": "Google Drive can't be connected yet.",
    "storage.connected": "New files go to your Google Drive.",
    "storage.lost":
      "Your Google Drive did not let Transfert in. Connect it again if this goes on.",
    "storage.again": "Connect again",
    "storage.disconnect": "Disconnect",
    "storage.disconnectTitle": "Disconnect your Google Drive?",
    "storage.disconnectBody":
      "The files stay in your Google Drive. Nobody can open them here, the people of your projects included, until you connect it again.",
    "storage.refused":
      "Google Drive was not connected. Allow Transfert to keep files in it, and try again.",
    "projects.title": "Projects",
    "projects.one": "Project",
    "projects.all": "All projects",
    "projects.connectHint":
      "Let Transfert see your projects to open their folders here. This is asked once.",
    "projects.connect": "Show my projects",
    "projects.connectFailed":
      "There was no answer. Check your connection and try again.",
    "projects.back": "Go back to {app}",
    "projects.none":
      "No project has a folder yet. Projects are made in Fade, and one has a folder when its owner has a drive.",
    "projects.manage": "Manage projects",
    "projects.openInFade": "Open in Fade",
    "projects.mine": "Yours",
    "projects.of": "By {name}",
    "projects.deniedTitle": "This project is not open to you",
    "projects.deniedBody":
      "Its files are for the people in it, and its owner needs a drive. Ask its owner to invite you.",
    "projects.onlyLook": "You can look at this project, not add to it.",
    "projects.noLinks": "Files of a project are only for its people",
    "problem.unknown": "Something went wrong. Try again.",
    "problem.badName": "“{name}” can't be a name. Try another one.",
    "problem.changed": "The file changed in the meantime. Look at it again.",
    "problem.denied": "You are signed out, or have no drive.",
    "problem.full": "There is not enough room left in the drive.",
    "problem.studioFull":
      "Transfert is full at the moment. Try again in a few days, when older links have expired.",
    "problem.noRoomHere": "There is not enough room on this device.",
    "problem.linksFull":
      "Your links hold as much as they can. Revoke one, or wait for one to expire.",
    "problem.linkTooLarge": "A link holds up to {limit}. Choose fewer files.",
    "problem.nameTaken": "There is already something called “{name}”.",
    "problem.notFound": "It is not there any more.",
    "problem.unavailable": "The drive did not answer. Try again.",
    "problem.wrongSize": "The file changed while it was sent. Try again.",
    "assistant.why":
      "Let an assistant such as Claude see the links that you sent, and change what they say. The names of files, titles, messages and the links themselves go to the company that runs the assistant. The files and passwords do not, and it can't take a link back.",
    "assistant.tool.list_transfers": "List sent files",
    "assistant.tool.change_transfer": "Change a link",
  },
  fr: {
    ...sendingWords.fr,
    ...boitesWords.fr,
    "app.description":
      "Envoyez des fichiers avec un lien, qui expire quand vous le voulez.",
    "news.downloaded": "Vos fichiers ont été téléchargés",
    "nav.drive": "Drive",
    "nav.phone": "Transfert sur téléphone",
    signIn: "Se connecter",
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
      "Un lien contient jusqu'à {count} fichiers et {limit}. Choisissez-en moins.",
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
      "Ils sont protégés par un mot de passe. Demandez-le à {name}.",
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
    "send.tooLarge":
      "Ces fichiers sont trop lourds. Un lien contient jusqu'à {limit}.",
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
    "news.received": "{name} vous a envoyé des fichiers",
    "ask.open": "Demander des fichiers",
    "ask.title": "Demander des fichiers",
    "ask.lead":
      "Vous obtenez un lien. Toute personne qui l'a peut vous envoyer des fichiers, sans compte.",
    "ask.for": "Pour quoi",
    "ask.forHint": "Ces personnes le voient, avec votre nom.",
    "ask.message": "Message",
    "ask.end": "L'envoi est possible pendant",
    "ask.make": "Obtenir un lien",
    "ask.ready":
      "Envoyez ce lien à qui a les fichiers. Vous serez prévenu à leur arrivée.",
    "ask.again": "Terminé",
    "asks.title": "Vos demandes",
    "asks.answers":
      "{count, plural, =0 {Rien pour l'instant} one {# réponse} other {# réponses}}",
    "asks.copy": "Copier la demande {name}",
    "asks.close": "Fermer la demande {name}",
    "asks.closeHint": "Fermer la demande",
    "received.title": "Fichiers reçus",
    "received.about":
      "De {name} · {count, plural, one {# fichier} other {# fichiers}} · {size}",
    "received.delete": "Supprimer {name} de {from}",
    "received.deleteHint": "Supprimer les fichiers",
    "answer.label": "Envoyer des fichiers",
    "answer.lead":
      "{name} vous demande des fichiers. Aucun compte n'est nécessaire.",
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
      "Elle ne prend plus de fichiers. Demandez un nouveau lien à qui vous l'a envoyé.",
    "requestFailure.RequestGone":
      "Cette demande vient d'être fermée. Demandez un nouveau lien à {name}.",
    "requestFailure.NoRoom":
      "{name} n'a plus de place pour ces fichiers. Prévenez cette personne, ou envoyez-en moins.",
    "requestFailure.LinkGone":
      "Ces fichiers n'ont pas été pris. Envoyez-les de nouveau.",
    "requestFailure.TooFast":
      "C'était beaucoup d'un coup. Attendez une minute et réessayez.",
    "receive.private": "Ces fichiers sont pour quelqu'un d'autre",
    "receive.privateBody":
      "Seule la personne qui les a demandés peut les ouvrir. Si c'est vous, connectez-vous.",
    "drive.opening": "Ouverture du drive",
    "drive.deniedTitle": "Connectez-vous pour ouvrir votre drive",
    "drive.deniedBody":
      "Il garde vos fichiers jusqu'à ce que vous les supprimiez. Tout le monde peut envoyer des fichiers avec un lien.",
    "drive.open": "Ouvrir le drive",
    "drive.noFolder": "Ce dossier ne s'est pas ouvert",
    "drive.yourFiles": "Vos fichiers",
    "drive.folders": "Dossiers",
    "drive.files": "Fichiers",
    "drive.emptyTitle": "Rien ici pour l'instant",
    "drive.emptyBody": "Ajoutez des fichiers, ou déposez-les ici.",
    "drive.preview": "Aperçu de {name}",
    "drive.choose": "Choisir {name}",
    "drive.chosenFiles": "Fichiers choisis",
    "drive.chosen":
      "{count, plural, one {# choisi} other {# choisis}} · {size}",
    "drive.clear": "Effacer",
    "drive.sendLink": "Envoyer un lien",
    "drive.done": "Terminé",
    "drive.download": "Télécharger",
    "drive.keep": "Garder sur cet appareil",
    "drive.letGo": "Retirer de cet appareil",
    "drive.kept": "Sur cet appareil",
    "drive.waiting": "Pas encore dans le drive",
    "drive.waitingItems":
      "{name} · {count, plural, one {# élément} other {# éléments}}",
    "drive.linkLater":
      "Les fichiers en attente d'envoi ne peuvent pas encore avoir de lien",
    "drive.delete": "Supprimer",
    "drive.actions": "Actions pour {name}",
    "drive.deleteTitle": "Supprimer {name} ?",
    "drive.deleteFolder":
      "Il part avec tout son contenu, et ne peut pas être récupéré ici.",
    "drive.deleteFile": "Il ne peut pas être récupéré ici.",
    "drive.toAdd": "Fichiers à ajouter",
    "drive.add": "Ajouter des fichiers",
    "drive.newFolder": "Nouveau dossier",
    "drive.name": "Nom",
    "drive.create": "Créer",
    "drive.adding": "Ajout de {name}",
    "drive.progress": "{done} sur {total}",
    "drive.used": "Utilisé",
    "drive.usage": "{used} sur {quota}",
    "drive.usedOnly": "{used} utilisés",
    "storage.section": "Stockage",
    "storage.none": "Choisissez où conserver vos fichiers",
    "storage.lead":
      "Votre drive et les dossiers de vos projets sont conservés dans votre propre Google Drive, dans un dossier nommé Transfert.",
    "storage.studio":
      "Vous avez de la place dans l'espace du studio. Les nouveaux fichiers y vont tant que vous n'avez pas connecté de Google Drive.",
    "storage.limits":
      "Transfert n'accède qu'aux fichiers qu'il y a créés, et à rien d'autre dans votre Google Drive. Les membres de vos projets ouvrent les leurs dans Transfert, sans compte Google.",
    "storage.connect": "Connecter Google Drive",
    "storage.unavailable": "Google Drive ne peut pas encore être connecté.",
    "storage.connected": "Les nouveaux fichiers vont dans votre Google Drive.",
    "storage.lost":
      "Votre Google Drive n'a pas laissé entrer Transfert. Reconnectez-le si cela continue.",
    "storage.again": "Reconnecter",
    "storage.disconnect": "Déconnecter",
    "storage.disconnectTitle": "Déconnecter votre Google Drive ?",
    "storage.disconnectBody":
      "Les fichiers restent dans votre Google Drive. Personne ne pourra les ouvrir ici, pas même les membres de vos projets, tant que vous ne l'aurez pas reconnecté.",
    "storage.refused":
      "Google Drive n'a pas été connecté. Autorisez Transfert à y conserver des fichiers, puis réessayez.",
    "projects.title": "Projets",
    "projects.one": "Projet",
    "projects.all": "Tous les projets",
    "projects.connectHint":
      "Laissez Transfert voir vos projets pour ouvrir leurs dossiers ici. C'est demandé une seule fois.",
    "projects.connect": "Afficher mes projets",
    "projects.connectFailed":
      "Pas de réponse. Vérifiez votre connexion internet et réessayez.",
    "projects.back": "Retour à {app}",
    "projects.none":
      "Aucun projet n'a encore de dossier. Les projets se créent dans Fade, et un projet a un dossier quand son propriétaire a un drive.",
    "projects.manage": "Gérer les projets",
    "projects.openInFade": "Ouvrir dans Fade",
    "projects.mine": "Le vôtre",
    "projects.of": "Par {name}",
    "projects.deniedTitle": "Ce projet ne vous est pas ouvert",
    "projects.deniedBody":
      "Ses fichiers sont réservés à ses membres, et son propriétaire doit avoir un drive. Demandez-lui une invitation.",
    "projects.onlyLook":
      "Vous pouvez consulter ce projet, mais pas y ajouter de fichiers.",
    "projects.noLinks": "Les fichiers d'un projet sont réservés à ses membres",
    "problem.unknown": "Quelque chose n'a pas marché. Réessayez.",
    "problem.badName":
      "« {name} » ne peut pas servir de nom. Essayez-en un autre.",
    "problem.changed":
      "Le fichier a changé entre-temps. Regardez-le à nouveau.",
    "problem.denied": "Vous êtes déconnecté(e), ou n'avez pas de drive.",
    "problem.full": "Il n'y a plus assez de place dans le drive.",
    "problem.studioFull":
      "Transfert est plein pour le moment. Réessayez dans quelques jours, quand d'anciens liens auront expiré.",
    "problem.noRoomHere": "Il n'y a pas assez de place sur cet appareil.",
    "problem.linksFull":
      "Vos liens sont pleins. Révoquez-en un, ou attendez qu'il expire.",
    "problem.linkTooLarge":
      "Un lien contient jusqu'à {limit}. Choisissez moins de fichiers.",
    "problem.nameTaken": "Il y a déjà quelque chose qui s'appelle « {name} ».",
    "problem.notFound": "Il n'est plus là.",
    "problem.unavailable": "Le drive n'a pas répondu. Réessayez.",
    "problem.wrongSize": "Le fichier a changé pendant l'envoi. Réessayez.",
    "assistant.why":
      "Laissez un assistant comme Claude voir les liens que vous avez envoyés, et changer ce qu'ils disent. Les noms de fichiers, les titres, les messages et les liens eux-mêmes sont envoyés à l'entreprise qui gère l'assistant. Les fichiers et les mots de passe ne le sont pas, et il ne peut pas supprimer un lien.",
    "assistant.tool.list_transfers": "Lister les fichiers envoyés",
    "assistant.tool.change_transfer": "Modifier un lien",
  },
  ja: {
    ...sendingWords.ja,
    ...boitesWords.ja,
    "app.description": "リンクでファイルを送れます。期限は自由に選べます。",
    "news.downloaded": "ファイルがダウンロードされました",
    "nav.drive": "ドライブ",
    "nav.phone": "スマートフォン版 Transfert",
    signIn: "ログイン",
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
      "1つのリンクに入るのは{count}ファイル、{limit}までです。減らしてください。",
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
      "1つのリンクで送れるのは {count} 件までです。ファイルを減らしてください。",
    "send.empty": "{name} は空のファイルです。外してください。",
    "send.tooLarge":
      "ファイルが大きすぎます。1つのリンクで送れるのは {limit} までです。",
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
      "{count, plural, =1 {ダウンロードできます} other {#件のファイルを受け取れます}}",
    "receive.expired": "リンクの期限切れ",
    "receive.unknown": "まだ応答がありません",
    "receive.locked": "パスワードが必要です",
    "receive.lockedBody":
      "送った人が、このファイルをパスワードで保護しています。",
    "receive.open": "開く",
    "receive.wrong": "パスワードが違います。",
    "receive.tooFast": "試した回数が多すぎます。1分ほどお待ちください。",
    "receive.noAnswer":
      "リンクを確認できませんでした。接続が戻ったらもう一度お試しください。",
    "receive.gone": "ファイルが削除されたか、リンクの期限が切れています。",
    "receive.files": "{count}件のファイル",
    "receive.about": "{what} · {size} · {date}まで",
    "receive.downloadAll": "すべてダウンロード · {size}",
    "receive.download": "ダウンロード",
    "news.received": "{name} さんからファイルが届きました",
    "ask.open": "ファイルを依頼する",
    "ask.title": "ファイルを依頼する",
    "ask.lead":
      "リンクができます。受け取った人は、アカウントなしでファイルを送れます。",
    "ask.for": "用件",
    "ask.forHint": "お名前と一緒に相手に表示されます。",
    "ask.message": "メッセージ",
    "ask.end": "受付期間",
    "ask.make": "リンクを作る",
    "ask.ready":
      "ファイルを持っている人にこのリンクを送ってください。届いたらお知らせします。",
    "ask.again": "完了",
    "asks.title": "依頼中",
    "asks.answers":
      "{count, plural, =0 {まだ届いていません} other {#回届きました}}",
    "asks.copy": "{name} の依頼リンクをコピー",
    "asks.close": "{name} の依頼を終了",
    "asks.closeHint": "依頼を終了",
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
      "ファイルは受け付けていません。リンクを送ってきた人に新しいリンクを頼んでください。",
    "requestFailure.RequestGone":
      "この依頼は終了したところです。{name} さんに新しいリンクを頼んでください。",
    "requestFailure.NoRoom":
      "{name} さんの容量が足りません。本人に伝えるか、ファイルを減らしてください。",
    "requestFailure.LinkGone":
      "ファイルを受け付けられませんでした。もう一度送ってください。",
    "requestFailure.TooFast":
      "短い間に多く送信しました。1分ほど待って、もう一度お試しください。",
    "receive.private": "ほかの人宛てのファイルです",
    "receive.privateBody":
      "開けるのは依頼した本人だけです。ご本人の場合はサインインしてください。",
    "drive.opening": "ドライブを開いています",
    "drive.deniedTitle": "ログインしてドライブを開いてください",
    "drive.deniedBody":
      "ファイルは削除するまで保存されます。リンクでの送信は誰でも使えます。",
    "drive.open": "ドライブを開く",
    "drive.noFolder": "フォルダを開けませんでした",
    "drive.yourFiles": "あなたのファイル",
    "drive.folders": "フォルダ",
    "drive.files": "ファイル",
    "drive.emptyTitle": "まだ何もありません",
    "drive.emptyBody": "ファイルを追加するか、ここにドロップしてください。",
    "drive.preview": "{name} をプレビュー",
    "drive.choose": "{name} を選択",
    "drive.chosenFiles": "選択したファイル",
    "drive.chosen": "{count}件を選択中 · {size}",
    "drive.clear": "選択を解除",
    "drive.sendLink": "リンクを送る",
    "drive.done": "完了",
    "drive.download": "ダウンロード",
    "drive.keep": "この端末に保存",
    "drive.letGo": "この端末から削除",
    "drive.kept": "この端末にあります",
    "drive.waiting": "まだドライブにありません",
    "drive.waitingItems": "{name}・{count}件",
    "drive.linkLater": "送信待ちのファイルのリンクはまだ作れません",
    "drive.delete": "削除",
    "drive.actions": "{name} の操作",
    "drive.deleteTitle": "{name} を削除しますか？",
    "drive.deleteFolder": "中身もすべて削除され、ここでは元に戻せません。",
    "drive.deleteFile": "ここでは元に戻せません。",
    "drive.toAdd": "追加するファイル",
    "drive.add": "ファイルを追加",
    "drive.newFolder": "新しいフォルダ",
    "drive.name": "名前",
    "drive.create": "作成",
    "drive.adding": "{name} を追加中",
    "drive.progress": "{total}件中 {done}件目",
    "drive.used": "使用量",
    "drive.usage": "{quota} 中 {used}",
    "drive.usedOnly": "{used} 使用中",
    "storage.section": "保存先",
    "storage.none": "ファイルの保存先を選んでください",
    "storage.lead":
      "ドライブとプロジェクトのフォルダーは、ご自身の Google ドライブの「Transfert」フォルダーに保存されます。",
    "storage.studio":
      "スタジオのストレージを使えます。Google ドライブを接続するまで、新しいファイルはそこに保存されます。",
    "storage.limits":
      "Transfert が扱えるのは、Transfert が作成したファイルだけです。Google ドライブのほかのファイルには触れません。プロジェクトのメンバーは Transfert でファイルを開けるので、Google アカウントは不要です。",
    "storage.connect": "Google ドライブを接続",
    "storage.unavailable": "Google ドライブはまだ接続できません。",
    "storage.connected": "新しいファイルは Google ドライブに保存されます。",
    "storage.lost":
      "Google ドライブにアクセスできませんでした。続く場合は、もう一度接続してください。",
    "storage.again": "もう一度接続",
    "storage.disconnect": "接続を解除",
    "storage.disconnectTitle": "Google ドライブの接続を解除しますか？",
    "storage.disconnectBody":
      "ファイルは Google ドライブに残ります。もう一度接続するまで、プロジェクトのメンバーを含め、誰もここでは開けません。",
    "storage.refused":
      "Google ドライブを接続できませんでした。ファイルの保存を許可して、もう一度お試しください。",
    "projects.title": "プロジェクト",
    "projects.one": "プロジェクト",
    "projects.all": "すべてのプロジェクト",
    "projects.connectHint":
      "Transfertにプロジェクトの表示を許可すると、ここでフォルダーを開けます。確認は一度だけです。",
    "projects.connect": "プロジェクトを表示",
    "projects.connectFailed":
      "Accountsから応答がありません。もう一度お試しください。",
    "projects.back": "{app}に戻る",
    "projects.none":
      "フォルダーのあるプロジェクトはまだありません。プロジェクトはFadeで作成でき、オーナーがドライブを持っているとフォルダーができます。",
    "projects.manage": "プロジェクトを管理",
    "projects.openInFade": "Fade で開く",
    "projects.mine": "自分のプロジェクト",
    "projects.of": "{name}さんのプロジェクト",
    "projects.deniedTitle": "このプロジェクトは開けません",
    "projects.deniedBody":
      "ファイルを見られるのはメンバーだけで、オーナーにはドライブが必要です。オーナーに招待してもらってください。",
    "projects.onlyLook":
      "このプロジェクトは閲覧のみです。ファイルは追加できません。",
    "projects.noLinks": "プロジェクトのファイルはメンバーだけのものです",
    "problem.unknown": "問題が発生しました。もう一度お試しください。",
    "problem.badName":
      "「{name}」は名前に使えません。別の名前をお試しください。",
    "problem.changed":
      "その間にファイルが変更されました。もう一度確認してください。",
    "problem.denied": "ログアウトしているか、ドライブがありません。",
    "problem.full": "ドライブの空き容量が足りません。",
    "problem.studioFull":
      "現在、Transfert の容量がいっぱいです。古いリンクの期限が切れる数日後にもう一度お試しください。",
    "problem.noRoomHere": "この端末の空き容量が足りません。",
    "problem.linksFull":
      "リンクの容量がいっぱいです。どれかを無効にするか、期限が切れるまでお待ちください。",
    "problem.linkTooLarge":
      "1つのリンクで送れるのは {limit} までです。ファイルを減らしてください。",
    "problem.nameTaken": "「{name}」という名前はすでに使われています。",
    "problem.notFound": "もう存在しません。",
    "problem.unavailable":
      "ドライブが応答しませんでした。もう一度お試しください。",
    "problem.wrongSize":
      "送信中にファイルが変更されました。もう一度お試しください。",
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
