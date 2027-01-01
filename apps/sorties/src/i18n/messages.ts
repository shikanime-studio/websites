import type { WordKey } from "@shikanime-studio/design/i18n";
import { defineCatalogs } from "@shikanime-studio/design/i18n";

const en = {
  "nav.continue": "Continue with Shikanime Studio",

  "landing.eyebrow": "Going out, together",
  "landing.body":
    "Dinner, a museum, a day at the sea. Send one link, see when everyone is free, and keep the date, the place and who is coming in one spot.",
  "landing.howTitle": "How it works",
  "landing.howHeading": "From an idea to a date.",
  "landing.step1Title": "Say what it is",
  "landing.step1Body":
    "What you feel like doing, and the days that could work. The place can wait.",
  "landing.step2Title": "Send the link",
  "landing.step2Body":
    "Whoever joins can connect a Google Calendar. Only the times they are busy are read, never what they are doing.",
  "landing.step3Title": "Choose the date",
  "landing.step3Body":
    "Pick a time that everyone has free. If someone gets busy later, the sortie says so.",
  "landing.title": "A date everyone has free.",

  "start.title": "What are you planning?",
  "start.submit": "Get the link",
  "start.list": "Your sorties",
  "start.remove": "Remove",
  "invitePeople.open": "Invite people",
  "invitePeople.save": "Save the guests",

  "subject.title": "What it's about",
  "subject.unknown": "{app} does not know this any more.",
  "subject.over": "{title} is over.",
  "subject.open": "See it in {app}",

  "home.dateTbd": "No date yet",
  "home.filterAll": "All",
  "home.search": "Search a title or place",
  "home.searchEmpty": "Try another title or place.",
  "home.noResultsTitle": "No sortie matches this search.",
  "home.clearSearch": "Clear search",
  "home.errorTitle": "The board did not load",
  "home.retry": "Try again",
  "home.lookingForDate": "Finding a date",

  "sortie.whenWhere": "When and where",
  "sortie.when": "When",
  "sortie.where": "Where",
  "sortie.lasts": "Lasts",
  "sortie.ics": "Another calendar",
  "sortie.google": "Google Calendar",
  "sortie.copyLink": "Copy link",
  "sortie.copied": "Copied",
  "sortie.notCopied": "Could not copy",
  "sortie.toLinks": "Show on my Links page",
  "sortie.onLinks": "On your Links page",
  "links.silent": "Links did not answer. Try again in a moment.",
  "links.notAllowed":
    "Sorties needs your permission to change your Links page.",
  "links.noWindow":
    "Your browser blocked the window of Accounts. Allow it, then try again.",
  "links.full": "Your Links page is full. It has room for {most}.",
  "sortie.shareTitle": "The link",
  "sortie.shareBody":
    "Anyone with this link can read the date and the place, and join.",

  "status.planning": "Planning",
  "status.scheduled": "Date set",
  "status.over": "Done",

  "people.title": "Who is coming",
  "people.joined": "Coming",
  "people.guests": "Invited by email",
  "people.organiser": "Organiser",

  "join.signIn": "Sign in to join",
  "join.by": "{name} invites you",
  "join.cta": "Join",
  "join.in": "You are coming.",
  "join.was": "You were there.",
  "join.leave": "Leave",

  "plan.change": "Change the date",
  "plan.look": "See who is free",
  "plan.menu": "Options for the date",
  "plan.start": "Find a date together",
  "plan.changeWindow": "Change the days",
  "plan.saveWindow": "Look in these days",
  "plan.from": "From",
  "plan.days": "Number of days",
  "plan.duration": "How long",
  "plan.refresh": "Read the calendars again",
  "plan.reading": "Reading the calendars…",
  "plan.connect": "Connect my Google Calendar",
  "plan.connectHint":
    "Only the times you are busy are read and shown to the people on this sortie. What you are doing is never read.",
  "plan.connectAgain": "Connect Google Calendar again",
  "plan.trouble.expired":
    "Google no longer lets Sorties read your calendar. Connect it again.",
  "plan.trouble.refused":
    "Google was not allowed to share when you are busy. Connect again, and tick the box about your calendar.",
  "plan.trouble.absent":
    "This Google account has no Google Calendar. Connect another account.",
  "plan.trouble.closed":
    "Google does not let Sorties read calendars at the moment. This is on our side: connecting again will not help.",
  "plan.trouble.unreachable": "Google did not answer. Try again in a moment.",
  "plan.state.read": "Calendar read",
  "plan.state.waiting": "Not read yet",
  "plan.state.failed": "Could not be read",
  "plan.state.unshared": "No calendar",
  "plan.state.invited": "Invited, has not joined",
  "plan.readCount": "{read} of {total} calendars read",
  "plan.noneRead": "Free times show here once someone connects a calendar.",
  "plan.noOpening":
    "No time in these days suits everyone. Try other days, or a shorter sortie.",
  "plan.press": "Press a time to set the date.",
  "plan.agenda": "The agenda",
  "plan.weekBefore": "The week before",
  "plan.weekAfter": "The week after",
  "plan.slot": "{when}, {free} of {total} free",
  "plan.type": "Type a day and a time",
  "plan.own": "Day and time",
  "plan.setOwn": "Set this time",
  "plan.writeEvent":
    "Write it in my Google Calendar, and invite everyone by email",
  "plan.allowEvent": "Let Sorties write the event",
  "plan.done": "The date is set",
  "plan.doneEvent": "The date is set, and Google has sent the invitations",
  "plan.doneNoEvent":
    "The date is set, but the event could not be written in your calendar",
  "plan.leftEvent":
    "The event for the earlier date is still in your calendar. Delete it there.",
  "plan.clashTitle": "Someone is no longer free",
  "plan.clash": "{name} is now busy {time}",
  "plan.openEvent": "Open the event",
  "plan.legendFree": "Everyone free",
  "plan.legendBusy": "Nobody free",
  "plan.legendUnread": "Not read",
  "plan.legendChosen": "The date",
  "plan.gridLabel": "Agenda by day and hour",

  "live.title": "On the day",
  "live.hint":
    "Everyone with the link sees where you are, until you stop or leave this page. Keep it open on your screen.",
  "live.start": "Share where I am",
  "live.stop": "Stop sharing",
  "live.none": "Nobody is sharing where they are.",
  "live.map": "Map",
  "live.unsupported": "This browser cannot tell where you are.",
  "live.unsupportedHelp":
    "Open this page in another browser, such as Firefox or Chrome.",
  "live.denied": "The browser was not allowed to tell where you are.",
  "live.lost": "No connection. This is where people were last seen.",
  "live.refused":
    "Only people who are on this sortie can share where they are.",
  "live.mapLabel": "Map of everyone who shares",
  "live.me": "{name} (you)",
  "live.there": "There",
  "live.away": "{distance} away",
  "live.sharing": "You share where you are",
  "live.place": "The place",

  "form.title": "New sortie",
  "form.fieldTitle": "Title",
  "form.fieldTitlePlaceholder": "Saturday at the river",
  "form.fieldRequired": "This field is required.",
  "form.sending": "Creating…",
  "form.guests": "Who to invite",
  "form.guestsHint":
    "Someone from an earlier sortie, or any email address. Nothing is sent now: they are invited if you write the date in your Google Calendar.",
  "form.guestsInvalid":
    "Choose someone from the list, or finish their email address: {list}",
  "form.guestsNone": "Nobody by this name yet. Type their email address.",
  "form.guestsPlaceholder": "Name or email",
  "guest.account": "Shikanime Studio account · {email}",
  "guest.guest": "Invited before · {email}",
  "guest.new": "Invite by email",
  "guest.studio": "Shikanime Studio account",
  "guest.gone":
    "{name} can't be found by name anymore. Type their email address.",
  "guest.connect": "Allow finding people",
  "guest.connectHint":
    "Looking for someone else with a Shikanime Studio account? Those who agreed to it can be found by their name. You allow it once, in Accounts.",

  "detail.locationTbd": "No place yet",
  "detail.openMaps": "Open in Google Maps",
  "detail.addToCalendar": "Add to calendar",
  "detail.status": "Status",
  "detail.photos": "Photos",
  "detail.photoAlt": "Photo {number}",
  "detail.signInToView": "Sign in to see this sortie.",
  "files.title": "Files",
  "files.who": "Only the people on this sortie see them here.",
  "files.count": "{count, plural, one {# file} other {# files}} · {size}",
  "files.until": "From {name}, until {date}",
  "files.expired": "Expired on {date}",
  "files.unfinished": "Files are still missing. Nobody else sees them yet.",
  "files.see": "See files",
  "files.hide": "Hide files",
  "files.save": "Save",
  "files.saveAll": "Save all · {size}",
  "files.oneByOne": "Too large to save together. Open a file to save it.",
  "files.gone": "These files were removed, or their time is over.",
  "files.locked":
    "Who sent these files put a password on them, which you give in Transfert.",
  "files.private": "Only who requested these files can see them.",
  "files.again": "Try again",
  "files.open": "Open in Transfert",
  "files.remove": "Remove",
  "files.connect": "Allow sending with Transfert",
  "files.connectHint":
    "Share your photos and files with everyone on this sortie. The first time, you allow Sorties to use Transfert in your name.",
  "files.send": "Send files",
  "files.sendHint":
    "Any kind, RAW too. Up to {count} files at a time, {size} each. They are deleted after a week.",
  "files.sending": "Sending {done} of {total}",
  "files.sent": "Files sent",
  "files.tooMany": "Choose up to {count} files at a time.",
  "files.wrongSize": "{name} is empty or larger than {size}.",

  "notif.sortie_scheduled": "A date is set",
  "notif.files_ready": "Files ready",
  "notif.position_shared": "Sharing where they are",
  "notif.arrived": "Arrived",

  "error.title": "Something went wrong.",
  "error.body":
    "The page hit an unexpected error. Your sorties are still saved.",
  "error.retry": "Try again",
  "error.reload": "Reload the page",

  "notFound.body": "The link may be wrong, or the sortie is gone.",
  "app.title": "Sorties — go out, together",
  "app.description":
    "Plan to go out with one link: what, where, and a date everyone has free.",
  "error.kicker": "Error",

  "place.add": "Add a place",
  "place.change": "Change the place",
  "place.save": "Save the place",
  "place.cancel": "Cancel",
  "place.openMap": "Choose on the map",
  "place.asTyped": "As you typed it, without a pin on the map.",
  "place.map": "Map of the place",
  "place.tapMap": "Tap the map to put the pin exactly where it happens.",
  "place.noMap": "The map can’t be loaded now. A name is enough.",
  "place.label": "Location",
  "place.locate": "Use my location",
  "place.locating": "Locating…",
  "place.denied": "Location permission was declined.",

  "failed.accountsAway": "Accounts did not answer. Try again in a moment.",
  "failed.fileNotSent":
    "The files did not get through. Check your connection and try again.",
  "failed.nobodyFound":
    "This person can't be found by name anymore. Type their email address.",
  "failed.notAllowed": "You can't do this on this sortie. Who runs it can.",
  "failed.notConnected":
    "Sorties may not do this in your name yet. Allow it, then try again.",
  "failed.notOffered": "Choose a time in these days that has not passed",
  "failed.subjectAway.reiya": "Reiya did not answer. Try again in a moment.",
  "failed.sortieNotFound":
    "This sortie is gone, or it belongs to another account.",
  "failed.transfertAway": "Transfert did not answer. Try again in a moment.",
  "failed.transfertFull":
    "Your transfers hold as much as they can. Remove some, or wait for some to expire.",
  "failed.studioFull":
    "The service is out of capacity. Try again in a few days, when older links have expired.",
  "failed.unfit.guests":
    "Invite at most 20 people, each with a full email address.",
  "failed.unfit.other":
    "Something you filled in can't be saved as it is. Shorten it and try again.",
  "failed.unfit.title": "Give the sortie a title of 1 to 120 letters.",
  "assistant.why":
    "Let an assistant such as Claude use Sorties as you. What it reads, such as titles, places and the names of people, goes to the company that runs the assistant. Email addresses and calendars stay here. It tells nobody anything: inviting people and choosing the date stay with you.",
  "assistant.tool.list_sorties": "List sorties",
  "assistant.tool.get_sortie": "Get a sortie",
  "assistant.tool.create_sortie": "Create a sortie",
  "assistant.tool.set_place": "Change the place",
  "assistant.tool.set_days": "Change the days",
} as const;

const fr: Record<keyof typeof en, string> = {
  "nav.continue": "Continuer avec Shikanime Studio",

  "landing.eyebrow": "Sortir, ensemble",
  "landing.body":
    "Un dîner, un musée, une journée à la mer. Envoyez un lien, voyez quand tout le monde est libre, et gardez la date, le lieu et qui vient au même endroit.",
  "landing.howTitle": "Comment ça marche",
  "landing.howHeading": "D'une idée à une date.",
  "landing.step1Title": "Dites ce que c'est",
  "landing.step1Body":
    "Ce que vous avez envie de faire, et les jours possibles. Le lieu peut attendre.",
  "landing.step2Title": "Envoyez le lien",
  "landing.step2Body":
    "Chacun peut connecter son agenda Google en rejoignant. Seules les heures occupées sont lues, jamais ce qu'elles contiennent.",
  "landing.step3Title": "Choisissez la date",
  "landing.step3Body":
    "Prenez un moment où tout le monde est libre. Si quelqu'un ne l'est plus, la sortie le signale.",
  "landing.title": "Une date libre pour tout le monde.",

  "start.title": "Que prévoyez-vous ?",
  "start.submit": "Obtenir le lien",
  "start.list": "Vos sorties",
  "start.remove": "Retirer",
  "invitePeople.open": "Inviter des gens",
  "invitePeople.save": "Enregistrer les invités",

  "subject.title": "Au programme",
  "subject.unknown": "Ce n'est plus dans {app}.",
  "subject.over": "C'est terminé : {title}.",
  "subject.open": "Voir dans {app}",

  "home.dateTbd": "Pas encore de date",
  "home.filterAll": "Toutes",
  "home.search": "Titre ou lieu",
  "home.searchEmpty": "Essayez un autre titre ou lieu.",
  "home.noResultsTitle": "Aucune sortie ne correspond à cette recherche.",
  "home.clearSearch": "Effacer la recherche",
  "home.errorTitle": "Le tableau n'a pas chargé",
  "home.retry": "Réessayer",
  "home.lookingForDate": "Date en recherche",

  "sortie.whenWhere": "Quand et où",
  "sortie.when": "Quand",
  "sortie.where": "Où",
  "sortie.lasts": "Durée",
  "sortie.ics": "Un autre agenda",
  "sortie.google": "Google Calendar",
  "sortie.copyLink": "Copier le lien",
  "sortie.copied": "Copié",
  "sortie.notCopied": "Copie impossible",
  "sortie.toLinks": "Montrer sur ma page Links",
  "sortie.onLinks": "Sur votre page Links",
  "links.silent": "Links n'a pas répondu. Réessayez dans un instant.",
  "links.notAllowed":
    "Sorties a besoin de votre autorisation pour modifier votre page Links.",
  "links.noWindow":
    "Votre navigateur a bloqué la fenêtre d'Accounts. Autorisez-la, puis réessayez.",
  "links.full": "Votre page Links est pleine. Elle peut avoir {most} liens.",
  "sortie.shareTitle": "Le lien",
  "sortie.shareBody":
    "Toute personne ayant ce lien peut voir la date et le lieu, et rejoindre la sortie.",

  "status.planning": "En préparation",
  "status.scheduled": "Date fixée",
  "status.over": "Terminée",

  "people.title": "Qui vient",
  "people.joined": "Vient",
  "people.guests": "Invités par e-mail",
  "people.organiser": "Organisateur",

  "join.signIn": "Se connecter pour rejoindre",
  "join.by": "{name} vous invite",
  "join.cta": "Rejoindre",
  "join.in": "Vous venez.",
  "join.was": "Vous y étiez.",
  "join.leave": "Quitter",

  "plan.change": "Changer la date",
  "plan.look": "Voir qui est libre",
  "plan.menu": "Options pour la date",
  "plan.start": "Trouver une date ensemble",
  "plan.changeWindow": "Changer les jours",
  "plan.saveWindow": "Chercher dans ces jours",
  "plan.from": "À partir du",
  "plan.days": "Nombre de jours",
  "plan.duration": "Durée",
  "plan.refresh": "Relire les agendas",
  "plan.reading": "Lecture des agendas…",
  "plan.connect": "Connecter mon agenda Google",
  "plan.connectHint":
    "Seules vos heures occupées sont lues et montrées aux participants. Ce que vous faites n'est jamais lu.",
  "plan.connectAgain": "Reconnecter Google Agenda",
  "plan.trouble.expired":
    "Google ne laisse plus Sorties lire votre agenda. Reconnectez-le.",
  "plan.trouble.refused":
    "Google n'a pas eu l'autorisation de partager vos heures occupées. Reconnectez-vous et cochez la case de l'agenda.",
  "plan.trouble.absent":
    "Ce compte Google n'a pas d'agenda. Connectez-en un autre.",
  "plan.trouble.closed":
    "Google ne laisse pas Sorties lire les agendas en ce moment. Cela vient de nous : reconnecter n'y changera rien.",
  "plan.trouble.unreachable":
    "Google n'a pas répondu. Réessayez dans un instant.",
  "plan.state.read": "Agenda lu",
  "plan.state.waiting": "Pas encore lu",
  "plan.state.failed": "Lecture impossible",
  "plan.state.unshared": "Pas d'agenda",
  "plan.state.invited": "Invité, pas encore là",
  "plan.readCount": "{read} agendas lus sur {total}",
  "plan.noneRead":
    "Les moments libres s'affichent ici dès qu'un agenda est connecté.",
  "plan.noOpening":
    "Aucun moment ne convient à tous. Essayez d'autres jours ou une sortie plus courte.",
  "plan.press": "Appuyez sur une heure pour fixer la date.",
  "plan.agenda": "L'agenda",
  "plan.weekBefore": "La semaine précédente",
  "plan.weekAfter": "La semaine suivante",
  "plan.slot": "{when}, {free} libres sur {total}",
  "plan.type": "Saisir un jour et une heure",
  "plan.own": "Jour et heure",
  "plan.setOwn": "Fixer cette heure",
  "plan.writeEvent":
    "L'écrire dans mon agenda Google et inviter tout le monde par e-mail",
  "plan.allowEvent": "Autoriser Sorties à créer l'événement",
  "plan.done": "La date est fixée",
  "plan.doneEvent": "La date est fixée, et Google a envoyé les invitations",
  "plan.doneNoEvent":
    "La date est fixée, mais l'événement n'a pas pu être créé dans votre agenda",
  "plan.leftEvent":
    "L'événement de l'ancienne date est encore dans votre agenda. Supprimez-le là-bas.",
  "plan.clashTitle": "Quelqu'un n'est plus libre",
  "plan.clash": "{name} est maintenant occupé(e) {time}",
  "plan.openEvent": "Ouvrir l'événement",
  "plan.legendFree": "Tout le monde libre",
  "plan.legendBusy": "Personne de libre",
  "plan.legendUnread": "Pas lu",
  "plan.legendChosen": "La date",
  "plan.gridLabel": "Agenda par jour et par heure",

  "live.title": "Le jour J",
  "live.hint":
    "Toute personne ayant le lien voit où vous êtes, jusqu'à ce que vous arrêtiez ou quittiez cette page. Gardez-la ouverte à l'écran.",
  "live.start": "Partager ma position",
  "live.stop": "Arrêter le partage",
  "live.none": "Personne ne partage sa position.",
  "live.map": "Carte",
  "live.unsupported": "Ce navigateur ne peut pas donner votre position.",
  "live.unsupportedHelp":
    "Ouvrez cette page dans un autre navigateur, comme Firefox ou Chrome.",
  "live.denied": "Le navigateur n'a pas été autorisé à donner votre position.",
  "live.lost": "Pas de connexion. Voici où chacun a été vu en dernier.",
  "live.refused":
    "Seules les personnes qui participent à cette sortie peuvent partager leur position.",
  "live.mapLabel": "Carte de ceux qui partagent leur position",
  "live.me": "{name} (vous)",
  "live.there": "Sur place",
  "live.away": "à {distance}",
  "live.sharing": "Vous partagez votre position",
  "live.place": "Le lieu",

  "form.title": "Nouvelle sortie",
  "form.fieldTitle": "Titre",
  "form.fieldTitlePlaceholder": "Samedi au bord de l'eau",
  "form.fieldRequired": "Ce champ est obligatoire.",
  "form.sending": "Création…",
  "form.guests": "Qui inviter",
  "form.guestsHint":
    "Quelqu'un d'une sortie précédente, ou n'importe quelle adresse e-mail. Rien n'est envoyé maintenant : ils sont invités si vous inscrivez la date dans votre agenda Google.",
  "form.guestsInvalid":
    "Choisissez quelqu'un dans la liste, ou terminez son adresse e-mail : {list}",
  "form.guestsNone":
    "Personne à ce nom pour l'instant. Écrivez son adresse e-mail.",
  "form.guestsPlaceholder": "Nom ou e-mail",
  "guest.account": "Compte Shikanime Studio · {email}",
  "guest.guest": "Déjà invité · {email}",
  "guest.new": "Inviter par e-mail",
  "guest.studio": "Compte Shikanime Studio",
  "guest.gone":
    "{name} n'est plus trouvable par son nom. Écrivez son adresse e-mail.",
  "guest.connect": "Autoriser la recherche",
  "guest.connectHint":
    "Vous cherchez quelqu'un d'autre qui a un compte Shikanime Studio ? Les personnes qui l'ont accepté se trouvent par leur nom. Vous l'autorisez une seule fois, dans Accounts.",

  "detail.locationTbd": "Lieu à définir",
  "detail.openMaps": "Ouvrir dans Google Maps",
  "detail.addToCalendar": "Ajouter à l'agenda",
  "detail.status": "Statut",
  "detail.photos": "Photos",
  "detail.photoAlt": "Photo {number}",
  "detail.signInToView": "Connectez-vous pour voir cette sortie.",
  "files.title": "Fichiers",
  "files.who": "Seuls les participants à cette sortie les voient ici.",
  "files.count": "{count, plural, one {# fichier} other {# fichiers}} · {size}",
  "files.until": "De {name}, jusqu'au {date}",
  "files.expired": "Expiré le {date}",
  "files.unfinished":
    "Il manque encore des fichiers. Personne d'autre ne les voit pour l'instant.",
  "files.see": "Voir les fichiers",
  "files.hide": "Masquer les fichiers",
  "files.save": "Enregistrer",
  "files.saveAll": "Tout enregistrer · {size}",
  "files.oneByOne":
    "Trop lourd pour tout enregistrer d'un coup. Ouvrez un fichier pour l'enregistrer.",
  "files.gone": "Ces fichiers ont été retirés, ou leur délai est écoulé.",
  "files.locked":
    "La personne qui a envoyé ces fichiers les a protégés par un mot de passe, à saisir dans Transfert.",
  "files.private": "Ces fichiers ne sont visibles que par leur destinataire.",
  "files.again": "Réessayer",
  "files.open": "Ouvrir dans Transfert",
  "files.remove": "Retirer",
  "files.connect": "Autoriser l'envoi avec Transfert",
  "files.connectHint":
    "Partagez vos photos et vos fichiers avec tous les participants. La première fois, vous autorisez Sorties à utiliser Transfert en votre nom.",
  "files.send": "Envoyer des fichiers",
  "files.sendHint":
    "Tous les formats, RAW compris. Jusqu'à {count} fichiers à la fois, de {size} chacun. Ils sont supprimés après une semaine.",
  "files.sending": "Envoi de {done} sur {total}",
  "files.sent": "Fichiers envoyés",
  "files.tooMany": "Choisissez {count} fichiers au plus à la fois.",
  "files.wrongSize": "{name} est vide ou dépasse {size}.",

  "notif.sortie_scheduled": "Une date est fixée",
  "notif.files_ready": "Fichiers prêts",
  "notif.position_shared": "Position partagée",
  "notif.arrived": "Arrivée sur place",

  "error.title": "Quelque chose a cassé.",
  "error.body":
    "La page a rencontré une erreur inattendue. Vos sorties sont conservées.",
  "error.retry": "Réessayer",
  "error.reload": "Recharger la page",

  "notFound.body": "Le lien est peut-être faux, ou la sortie n'existe plus.",
  "app.title": "Sorties — sortir, ensemble",
  "app.description":
    "Organisez une sortie avec un seul lien : quoi, où, et une date libre pour tout le monde.",
  "error.kicker": "Erreur",

  "place.add": "Ajouter un lieu",
  "place.change": "Changer le lieu",
  "place.save": "Enregistrer le lieu",
  "place.cancel": "Annuler",
  "place.openMap": "Choisir sur la carte",
  "place.asTyped": "Tel que vous l'avez écrit, sans repère sur la carte.",
  "place.map": "Carte du lieu",
  "place.tapMap": "Touchez la carte pour mettre le repère à l'endroit exact.",
  "place.noMap":
    "La carte ne peut pas être chargée pour le moment. Un nom suffit.",
  "place.label": "Lieu",
  "place.locate": "Utiliser ma position",
  "place.locating": "Localisation…",
  "place.denied": "L'accès à la position a été refusé.",

  "failed.accountsAway": "Accounts n'a pas répondu. Réessayez dans un instant.",
  "failed.fileNotSent":
    "Les fichiers ne sont pas passés. Vérifiez la connexion et réessayez.",
  "failed.nobodyFound":
    "Cette personne n'est plus trouvable par son nom. Écrivez son adresse e-mail.",
  "failed.notAllowed":
    "Vous ne pouvez pas faire cela sur cette sortie. La personne qui l'organise le peut.",
  "failed.notConnected":
    "Sorties n'a pas encore le droit de faire cela en votre nom. Autorisez-le, puis réessayez.",
  "failed.notOffered": "Choisissez un moment à venir dans ces jours",
  "failed.subjectAway.reiya":
    "Reiya n'a pas répondu. Réessayez dans un instant.",
  "failed.sortieNotFound":
    "Cette sortie n'existe plus, ou appartient à un autre compte.",
  "failed.transfertAway":
    "Transfert n'a pas répondu. Réessayez dans un instant.",
  "failed.transfertFull":
    "Vos envois ont atteint leur limite. Retirez-en, ou attendez qu'ils expirent.",
  "failed.studioFull":
    "Le service est saturé. Réessayez dans quelques jours, quand d'anciens liens auront expiré.",
  "failed.unfit.guests":
    "Invitez 20 personnes au plus, chacune avec une adresse e-mail complète.",
  "failed.unfit.other":
    "Un champ ne peut pas être enregistré tel quel. Raccourcissez-le et réessayez.",
  "failed.unfit.title": "Donnez à la sortie un titre de 1 à 120 caractères.",
  "assistant.why":
    "Laissez un assistant comme Claude utiliser Sorties en votre nom. Ce qu'il lit, comme les titres, les lieux et les noms des participants, est envoyé à l'entreprise qui gère l'assistant. Les adresses e-mail et les agendas restent ici. Il ne prévient personne : inviter et choisir la date restent à vous.",
  "assistant.tool.list_sorties": "Lister les sorties",
  "assistant.tool.get_sortie": "Lire une sortie",
  "assistant.tool.create_sortie": "Créer une sortie",
  "assistant.tool.set_place": "Changer le lieu",
  "assistant.tool.set_days": "Changer les jours",
};

const ja: Record<keyof typeof en, string> = {
  "nav.continue": "Shikanime Studio で続ける",

  "landing.eyebrow": "みんなで、おでかけ",
  "landing.body":
    "食事、美術館、海。リンクをひとつ送れば、みんなの空きが見え、日時も場所も来る人もひとつにまとまります。",
  "landing.howTitle": "流れ",
  "landing.howHeading": "思いつきから、日程まで。",
  "landing.step1Title": "内容を決める",
  "landing.step1Body":
    "やりたいことと、候補の日にち。場所はあとでも決められます。",
  "landing.step2Title": "リンクを送る",
  "landing.step2Body":
    "参加した人は Google カレンダーをつなげます。読み取るのは予定のある時間だけで、内容は読みません。",
  "landing.step3Title": "日程を選ぶ",
  "landing.step3Body":
    "全員が空いている時間を選びます。あとから誰かの予定が入ると、お知らせします。",
  "landing.title": "みんなが空いている日。",

  "start.title": "何を計画しますか？",
  "start.submit": "リンクを取得",
  "start.list": "あなたの予定",
  "start.remove": "外す",
  "invitePeople.open": "人を招待",
  "invitePeople.save": "招待する人を保存",

  "subject.title": "予定の内容",
  "subject.unknown": "{app}に見つかりません。",
  "subject.over": "{title}は終了しました。",
  "subject.open": "{app}で見る",

  "home.dateTbd": "日時未定",
  "home.filterAll": "すべて",
  "home.search": "題名・場所で検索",
  "home.searchEmpty": "別の題名・場所でお試しください。",
  "home.noResultsTitle": "この検索に一致する予定はありません。",
  "home.clearSearch": "検索をクリア",
  "home.errorTitle": "ボードを読み込めませんでした",
  "home.retry": "再試行",
  "home.lookingForDate": "日程調整中",

  "sortie.whenWhere": "日時と場所",
  "sortie.when": "日時",
  "sortie.where": "場所",
  "sortie.lasts": "長さ",
  "sortie.ics": "ほかのカレンダー",
  "sortie.google": "Google カレンダー",
  "sortie.copyLink": "リンクをコピー",
  "sortie.copied": "コピーしました",
  "sortie.notCopied": "コピーできません",
  "sortie.toLinks": "Links のページに載せる",
  "sortie.onLinks": "Links のページに載っています",
  "links.silent":
    "Links が応答しませんでした。少し待ってから、もう一度お試しください。",
  "links.notAllowed":
    "Links のページを変更するには、Sorties への許可が必要です。",
  "links.noWindow":
    "ブラウザーが Accounts のウィンドウをブロックしました。許可してから、もう一度お試しください。",
  "links.full":
    "Links のページがいっぱいです。載せられるのは {most} 件までです。",
  "sortie.shareTitle": "リンク",
  "sortie.shareBody":
    "このリンクがあれば、誰でも日時と場所を見て参加できます。",

  "status.planning": "計画中",
  "status.scheduled": "日程決定",
  "status.over": "終了",

  "people.title": "参加者",
  "people.joined": "参加",
  "people.guests": "メールで招待",
  "people.organiser": "主催",

  "join.signIn": "ログインして参加",
  "join.by": "{name}さんからの招待",
  "join.cta": "参加する",
  "join.in": "参加しています。",
  "join.was": "参加しました。",
  "join.leave": "参加をやめる",

  "plan.change": "日程を変更",
  "plan.look": "空いている人を見る",
  "plan.menu": "日程のオプション",
  "plan.start": "みんなで日程を探す",
  "plan.changeWindow": "候補の日を変更",
  "plan.saveWindow": "この期間で探す",
  "plan.from": "開始日",
  "plan.days": "日数",
  "plan.duration": "長さ",
  "plan.refresh": "カレンダーを読み直す",
  "plan.reading": "カレンダーを読み取り中…",
  "plan.connect": "Google カレンダーをつなぐ",
  "plan.connectHint":
    "読み取って参加者に見せるのは、予定のある時間だけです。予定の内容は読みません。",
  "plan.connectAgain": "Google カレンダーをつなぎ直す",
  "plan.trouble.expired":
    "Google の許可が切れ、カレンダーを読めなくなりました。もう一度つないでください。",
  "plan.trouble.refused":
    "予定のある時間を共有する許可がありませんでした。もう一度つなぎ、カレンダーの項目にチェックを入れてください。",
  "plan.trouble.absent":
    "この Google アカウントにはカレンダーがありません。別のアカウントをつないでください。",
  "plan.trouble.closed":
    "現在、Google が Sorties にカレンダーの読み取りを許可していません。こちら側の問題のため、つなぎ直しても解決しません。",
  "plan.trouble.unreachable":
    "Google から応答がありませんでした。少し後でもう一度お試しください。",
  "plan.state.read": "カレンダー読み取り済み",
  "plan.state.waiting": "まだ読み取っていません",
  "plan.state.failed": "読み取れませんでした",
  "plan.state.unshared": "カレンダーなし",
  "plan.state.invited": "招待済み・未参加",
  "plan.readCount": "{total} 人中 {read} 人のカレンダーを読み取り済み",
  "plan.noneRead": "誰かがカレンダーをつなぐと、空き時間がここに表示されます。",
  "plan.noOpening":
    "全員に合う時間がありません。別の日や短い時間でお試しください。",
  "plan.press": "時間を押すと、日程が決まります。",
  "plan.agenda": "予定表",
  "plan.weekBefore": "前の週",
  "plan.weekAfter": "次の週",
  "plan.slot": "{when}、{total} 人中 {free} 人が空き",
  "plan.type": "日時を入力する",
  "plan.own": "日時",
  "plan.setOwn": "この日時にする",
  "plan.writeEvent": "自分の Google カレンダーに登録し、全員をメールで招待する",
  "plan.allowEvent": "カレンダーへの登録を許可する",
  "plan.done": "日程が決まりました",
  "plan.doneEvent": "日程が決まり、Google から招待が送られました",
  "plan.doneNoEvent": "日程は決まりましたが、カレンダーに登録できませんでした",
  "plan.leftEvent":
    "以前の日程の予定がカレンダーに残っています。カレンダー側で削除してください。",
  "plan.clashTitle": "予定が重なりました",
  "plan.clash": "{name} さんに {time} の予定が入りました",
  "plan.openEvent": "カレンダーの予定を開く",
  "plan.legendFree": "全員空き",
  "plan.legendBusy": "空きなし",
  "plan.legendUnread": "未読み取り",
  "plan.legendChosen": "決定した日時",
  "plan.gridLabel": "日と 1 時間ごとの予定表",

  "live.title": "当日",
  "live.hint":
    "停止するかこのページを離れるまで、リンクを持つ全員に現在地が見えます。画面に開いたままにしてください。",
  "live.start": "現在地を共有",
  "live.stop": "共有を停止",
  "live.none": "現在地を共有している人はいません。",
  "live.map": "地図",
  "live.unsupported": "このブラウザーでは現在地を取得できません。",
  "live.unsupportedHelp":
    "Firefox や Chrome など、別のブラウザーでこのページを開いてください。",
  "live.denied": "現在地の取得が許可されませんでした。",
  "live.lost": "接続がありません。最後に確認できた場所を表示しています。",
  "live.refused": "このお出かけの参加者だけが現在地を共有できます。",
  "live.mapLabel": "現在地を共有している人の地図",
  "live.me": "{name}（あなた）",
  "live.there": "到着",
  "live.away": "あと{distance}",
  "live.sharing": "現在地を共有しています",
  "live.place": "集合場所",

  "form.title": "新しい予定",
  "form.fieldTitle": "タイトル",
  "form.fieldTitlePlaceholder": "土曜の川べり",
  "form.fieldRequired": "この項目は必須です。",
  "form.sending": "作成中…",
  "form.guests": "招待する人",
  "form.guestsHint":
    "以前の参加者、またはメールアドレスを入力してください。今は送信されません。決まった日程を Google カレンダーに登録すると招待されます。",
  "form.guestsInvalid":
    "一覧から選ぶか、メールアドレスを最後まで入力してください：{list}",
  "form.guestsNone":
    "この名前の人はまだいません。メールアドレスを入力してください。",
  "form.guestsPlaceholder": "名前またはメール",
  "guest.account": "Shikanime Studio アカウント · {email}",
  "guest.guest": "以前招待した人 · {email}",
  "guest.new": "メールで招待",
  "guest.studio": "Shikanime Studio アカウント",
  "guest.gone":
    "{name} さんは名前で見つけられなくなりました。メールアドレスを入力してください。",
  "guest.connect": "人の検索を許可",
  "guest.connectHint":
    "Shikanime Studio アカウントを持つほかの人を探していますか？同意した人は名前で見つけられます。Accounts での許可は最初に一度だけです。",

  "detail.locationTbd": "場所未定",
  "detail.openMaps": "Google マップで開く",
  "detail.addToCalendar": "カレンダーに追加",
  "detail.status": "ステータス",
  "detail.photos": "写真",
  "detail.photoAlt": "写真 {number}",
  "detail.signInToView": "この予定を見るにはログインしてください。",
  "files.title": "ファイル",
  "files.who": "ここで見られるのは、この予定の参加者だけです。",
  "files.count": "{count}件のファイル · {size}",
  "files.until": "{name} から、{date} まで",
  "files.expired": "{date} に期限切れ",
  "files.unfinished":
    "まだ届いていないファイルがあります。ほかの人にはまだ見えません。",
  "files.see": "ファイルを見る",
  "files.hide": "ファイルを隠す",
  "files.save": "保存",
  "files.saveAll": "すべて保存 · {size}",
  "files.oneByOne":
    "大きすぎてまとめて保存できません。ファイルを開いて保存してください。",
  "files.gone": "ファイルが取り消されたか、期限が切れています。",
  "files.locked":
    "送った人がパスワードで保護しています。Transfert で入力してください。",
  "files.private": "このファイルは、依頼した人だけが見られます。",
  "files.again": "もう一度試す",
  "files.open": "Transfert で開く",
  "files.remove": "取り消す",
  "files.connect": "Transfert での送信を許可",
  "files.connectHint":
    "写真やファイルを参加者全員と共有できます。Sorties があなたの名前で Transfert を使う許可は、最初に一度だけ求められます。",
  "files.send": "ファイルを送る",
  "files.sendHint":
    "RAW を含むすべての形式。一度に {count}件まで、各 {size} まで。1 週間後に削除されます。",
  "files.sending": "{total}件中 {done}件目を送信中",
  "files.sent": "ファイルを送信しました",
  "files.tooMany": "一度に選べるのは {count}件までです。",
  "files.wrongSize": "{name} は空か、{size} を超えています。",

  "notif.sortie_scheduled": "日程が決まりました",
  "notif.files_ready": "ファイルの準備ができました",
  "notif.position_shared": "現在地の共有が始まりました",
  "notif.arrived": "到着しました",

  "error.title": "問題が発生しました。",
  "error.body": "予期しないエラーが起きました。予定は保存されています。",
  "error.retry": "再試行",
  "error.reload": "ページを再読み込み",

  "notFound.body": "リンクが間違っているか、予定がなくなっています。",
  "app.title": "Sorties — みんなで、おでかけ",
  "app.description":
    "リンクひとつでおでかけの計画を。何をするか、どこへ行くか、みんなが空いている日。",
  "error.kicker": "エラー",

  "place.add": "場所を追加",
  "place.change": "場所を変更",
  "place.save": "場所を保存",
  "place.cancel": "キャンセル",
  "place.openMap": "地図で選ぶ",
  "place.asTyped": "入力したまま使います。地図にピンは付きません。",
  "place.map": "場所の地図",
  "place.tapMap": "地図をタップして、正確な場所にピンを置いてください。",
  "place.noMap": "今は地図を読み込めません。名前だけでも大丈夫です。",
  "place.label": "場所",
  "place.locate": "現在地を使う",
  "place.locating": "現在地を取得中…",
  "place.denied": "位置情報の使用が許可されませんでした。",

  "failed.accountsAway":
    "Accounts から応答がありません。しばらくしてからもう一度お試しください。",
  "failed.fileNotSent":
    "ファイルを送信できませんでした。接続を確認して、もう一度お試しください。",
  "failed.nobodyFound":
    "この人は名前で見つけられなくなりました。メールアドレスを入力してください。",
  "failed.notAllowed": "この予定ではこの操作はできません。主催者ならできます。",
  "failed.notConnected":
    "Sorties はまだあなたの代わりにこれを行えません。許可してから、もう一度お試しください。",
  "failed.notOffered": "期間内の、まだ過ぎていない日時を選んでください",
  "failed.subjectAway.reiya":
    "Reiya から応答がありません。しばらくしてからもう一度お試しください。",
  "failed.sortieNotFound": "この予定は削除されたか、別のアカウントのものです。",
  "failed.transfertAway":
    "Transfert から応答がありません。しばらくしてからもう一度お試しください。",
  "failed.transfertFull":
    "送信中のファイルが上限に達しています。取り消すか、期限切れをお待ちください。",
  "failed.studioFull":
    "サービスの容量が上限に達しています。古いリンクの期限が切れる数日後にもう一度お試しください。",
  "failed.unfit.guests":
    "招待は 20 人までです。それぞれ正しいメールアドレスを入力してください。",
  "failed.unfit.other":
    "入力内容をそのまま保存できません。短くして、もう一度お試しください。",
  "failed.unfit.title": "予定のタイトルを 1〜120 文字で入力してください。",
  "assistant.why":
    "Claude などのアシスタントが、あなたとして Sorties を使えるようにします。アシスタントが読んだタイトル、場所、参加者の名前などは、アシスタントの運営会社に送られます。メールアドレスとカレンダーは送られません。誰かに連絡することもありません。招待と日程の決定は、ご自身で行います。",
  "assistant.tool.list_sorties": "予定を一覧表示",
  "assistant.tool.get_sortie": "予定を取得",
  "assistant.tool.create_sortie": "予定を作成",
  "assistant.tool.set_place": "場所を変更",
  "assistant.tool.set_days": "候補日を変更",
};

export const { catalogs, useWords, wordIn } = defineCatalogs({ en, fr, ja });

export type MessageKey = WordKey<typeof useWords>;
