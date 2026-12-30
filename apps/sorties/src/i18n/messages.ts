import type { WordKey } from "@shikanime-studio/design/i18n";
import { defineCatalogs } from "@shikanime-studio/design/i18n";

const en = {
  "nav.profile": "Your page",
  "nav.phone": "Sorties on a phone",
  "nav.continue": "Continue with Shikanime Studio",

  "kind.shoot": "Photoshoot",
  "kind.outing": "Outing",

  "role.photographer": "Photographer",
  "role.cosplayer": "Cosplayer",
  "role.assistant": "Assistant",

  "landing.eyebrow": "Going out, together",
  "landing.body":
    "Dinner, a museum, a day at the sea, a photoshoot. Send one link, see when everyone is free, and keep the date, the place and who is coming in one spot.",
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
  "landing.kindsTitle": "What it is for",
  "landing.kindsHeading": "Any reason to go out.",
  "landing.shootBody":
    "The same, with what a shoot needs: roles, a call sheet, and the photos delivered in a private gallery.",
  "landing.outingBody":
    "Dinner, a museum, a walk, a concert. A place, a date, and who is coming.",

  "start.title": "What are you planning?",
  "start.submit": "Get the link",
  "start.asks": "The request goes to {name}.",
  "start.list": "Your sorties",
  "start.ownShoot": "You run it yourself.",
  "start.remove": "Remove",
  "notes.save": "Save the notes",
  "notes.saved": "The notes are saved.",
  "invitePeople.open": "Invite people",
  "invitePeople.save": "Save the guests",

  "convention.title": "Convention",
  "convention.unknown": "Reiya does not know this convention.",
  "convention.over": "This convention is over.",
  "convention.daysTbd": "Dates to be announced",
  "convention.noBooths": "No booths announced yet",
  "convention.items":
    "{count, plural, =0 {No items yet} one {# item} other {# items}}",
  "convention.merch": "Merch there",
  "convention.open": "See it in Reiya",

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
  "sortie.character": "Character",
  "sortie.lasts": "Lasts",
  "sortie.byShoot": "Photographed by {photographer} for {client}",
  "sortie.bySelf": "Photographed by {photographer}",
  "sortie.open": "Open the shoot",
  "sortie.ics": "Another calendar",
  "sortie.google": "Google Calendar",
  "sortie.copyLink": "Copy link",
  "sortie.copied": "Copied",
  "sortie.notCopied": "Could not copy",
  "sortie.shareTitle": "The link",
  "sortie.shareBody":
    "Anyone with this link can read the date and the place, and join. Send it to the people who are coming.",

  "status.requested": "Requested",
  "status.accepted": "Accepted",
  "status.scheduled": "Date set",
  "status.completed": "Shoot completed",
  "status.delivered": "Photos delivered",
  "status.accept": "Accept the request",
  "status.outing.accepted": "Planning",
  "status.outing.scheduled": "Date set",
  "status.outing.completed": "Done",
  "status.waitForPhotographer": "The photographer has not answered yet.",

  "stage.booked": "Planned",
  "stage.scheduled": "Date set",
  "stage.shoot": "Shoot day",
  "stage.processing": "Photos selected",
  "stage.preview": "First photos",
  "stage.delivered": "Delivered",

  "people.title": "Who is coming",
  "people.cast": "Call sheet",
  "people.joined": "Coming",
  "people.guests": "Invited by email",
  "people.organiser": "Organiser",

  "join.signIn": "Sign in to join",
  "join.signInInvite": "Sign in to accept",
  "join.by": "{name} invites you",
  "join.byNobody": "You are invited",
  "join.hint": "Are you coming? Join, and help find a date.",
  "join.datedHint": "Are you coming? Join, so that they can count on you.",
  "join.overHint": "Were you there? Join, to share photos and files.",
  "join.inviteHint":
    "There is a role for you on this shoot. Accept it to be on the call sheet.",
  "join.cta": "Join",
  "join.accept": "Accept the invitation",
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
  "form.photographerUnknown": "No photographer has this page.",
  "form.fieldNotes": "Notes",
  "form.fieldNotesPlaceholder": "What to bring, where to meet…",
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
    "Looking for someone else with a Shikanime Studio account? Those who agreed to it can be found by their name. Accounts asks you once.",

  "detail.location": "Location",
  "detail.locationTbd": "No place yet",
  "detail.openMaps": "Open in Google Maps",
  "detail.addToCalendar": "Add to calendar",
  "detail.characterTbd": "Character TBD",
  "detail.status": "Status",
  "detail.progress": "Progress",
  "detail.nextStep": "Next step",
  "detail.photos": "Photos",
  "detail.photoAlt": "Shoot {id}",
  "detail.signInToView": "Sign in to view this shoot.",
  "detail.errorTitle": "This sortie did not load",
  "detail.statusUpdated": "Status updated",
  "files.title": "Files",
  "files.none": "No files yet.",
  "files.who": "Only the people on this sortie see them here.",
  "files.count": "{count, plural, one {# file} other {# files}} · {size}",
  "files.until": "From {name}, until {date}",
  "files.expired": "Expired on {date}",
  "files.unfinished": "Files are still missing. Nobody else sees them yet.",
  "files.open": "Open in Transfert",
  "files.project": "Project in Fade",
  "files.projectHint": "Photos last there after the links have ended.",
  "files.openProject": "Open in Fade",
  "files.edit": "Edit in Fade",
  "files.editHint":
    "Edit in Fade makes a project there and copies the photos into it. Finished photos that you send from it show here.",
  "files.release":
    "{count, plural, one {# finished photo} other {# finished photos}} · {name}",
  "files.releaseNumber": "Release {number}",
  "files.releasesAway":
    "Fade did not answer, so finished photos sent from there may be missing here.",
  "files.remove": "Remove",
  "files.connect": "Allow sending with Transfert",
  "files.connectHint":
    "Share your photos and files with everyone on this sortie. Sorties asks once to use Transfert in your name.",
  "files.send": "Send files",
  "files.sendHint":
    "Any kind, RAW too. Up to {count} files at a time, {size} each. They are deleted after a week.",
  "files.sending": "Sending {done} of {total}",
  "files.sent": "Files sent",
  "files.tooMany": "Choose up to {count} files at a time.",
  "files.wrongSize": "{name} is empty or larger than {size}.",
  "detail.invites": "Invitation links",

  "notif.sortie_requested": "New shoot request",
  "notif.sortie_accepted": "Shoot accepted",
  "notif.sortie_scheduled": "A date is set",
  "notif.photos_added": "New photos",
  "notif.photos_ready": "Photos ready",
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
    "Plan to go out with one link: what, where, and a date everyone has free. Photoshoots too.",
  "error.kicker": "Error",

  "cast.role": "Role",
  "cast.name": "Name",
  "cast.namePlaceholder": "Name as it should appear on the call sheet",
  "cast.removePerson": "Remove person",
  "cast.add": "Add someone",
  "cast.edit": "Edit characters and call sheet",
  "cast.save": "Save",

  "character.label": "Characters",
  "character.hint":
    "One per shoot, or several for a group. Add “Name — Series”.",
  "character.unknown":
    "Nothing in the studio list yet. It is added when you save.",
  "character.add": "Add “{name}”",

  "invite.intro":
    "Send the link to a photographer, cosplayer or assistant. Opening it signs them in through the studio account and puts them on the cast with the role you picked.",
  "invite.note": "Note (optional)",
  "invite.notePlaceholder": "Make-up artist",
  "invite.expires": "Expires",
  "invite.never": "No expiry",
  "invite.days": "{days, plural, one {# day} other {# days}}",
  "invite.until": "until {date}",
  "invite.create": "Create link",
  "invite.revoke": "Revoke",
  "invite.none":
    "No active links. Anyone with the recap link can still view the shoot, but only a link created here adds them to the cast.",

  "place.add": "Add a place",
  "place.change": "Change the place",
  "place.save": "Save the place",
  "place.cancel": "Cancel",
  "place.hint": "Look for a name or an address, or choose on the map.",
  "place.openMap": "Choose on the map",
  "place.asTyped": "As you typed it, without a pin on the map.",
  "place.map": "Map of the place",
  "place.tapMap": "Tap the map to put the pin exactly where it happens.",
  "place.noMap": "The map can’t be loaded now. A name is enough.",
  "place.label": "Location",
  "place.locate": "Use my location",
  "place.locating": "Locating…",
  "place.denied": "Location permission was declined.",

  "public.request": "Request a shoot",
  "public.closed": "Not taking requests right now.",
  "public.upcoming": "Upcoming shoots",
  "public.recent": "Recent work",
  "public.photoCount": "Photos: {count}",

  "profile.kicker": "Public profile",
  "profile.title": "Your page",
  "profile.intro":
    "One link for everything: who you are, what is coming up, and the work you have delivered.",
  "profile.signIn": "Sign in to edit your public profile.",
  "profile.handle": "Handle",
  "profile.handleHint":
    "Your page is at this name. It is the same in every app, and kept in Accounts.",
  "profile.noHandle": "None yet",
  "profile.chooseHandle": "Choose it in Accounts",
  "profile.changeHandle": "Change it in Accounts",
  "profile.open": "Open your page",
  "profile.headline": "Headline",
  "profile.headlinePlaceholder": "Cosplay & portrait photographer — Paris",
  "profile.bio": "Short bio",
  "profile.location": "Based in",
  "profile.instagramHint": "Handle without @. Links to instagram.com/<handle>",
  "profile.accept": "Accept new requests",
  "profile.links": "Links",
  "profile.linkLabel": "Label",
  "profile.linkPlaceholder": "Portfolio",
  "profile.linkUrl": "URL",
  "profile.removeLink": "Remove link",
  "profile.remove": "Remove",
  "profile.addLink": "Add link",
  "profile.save": "Save profile",
  "profile.saved": "Saved.",

  "failed.fadeAway": "Fade did not answer. Try again in a moment.",
  "failed.fadeFull":
    "You are in as many projects in Fade as you can be. Leave or delete one there, then try again.",
  "failed.accountsAway": "Accounts did not answer. Try again in a moment.",
  "failed.alreadyAnswered":
    "This request was answered already. Reload the page to see how.",
  "failed.fileNotSent":
    "The files did not get through. Check your connection and try again.",
  "failed.inviteOver":
    "This invitation is no longer valid. Ask for a new link.",
  "failed.nobodyFound":
    "This person can't be found by name anymore. Type their email address.",
  "failed.noPhotographer.email":
    "No photographer uses this email address in Sorties. Ask them for the link of their page.",
  "failed.noPhotographer.handle":
    "No photographer has this page. Check the link they gave you.",
  "failed.notAllowed": "You can't do this on this sortie. Ask who runs it.",
  "failed.notConnected":
    "Sorties may not do this in your name yet. Allow it, then try again.",
  "failed.notOffered": "Choose a time in these days that has not passed",
  "failed.notTakingRequests":
    "This photographer is not taking requests at the moment.",
  "failed.reiyaAway": "Reiya did not answer. Try again in a moment.",
  "failed.sortieNotFound":
    "This sortie is gone, or it belongs to another account.",
  "failed.transfertAway": "Transfert did not answer. Try again in a moment.",
  "failed.transfertFull":
    "Your transfers hold as much as they can. Remove some, or wait for some to expire.",
  "failed.studioFull":
    "Transfert is full at the moment. Try again in a few days, when older links have expired.",
  "failed.unfit.email": "This is not an email address. Check it for a mistake.",
  "failed.unfit.guests":
    "Invite at most 20 people, each with a full email address.",
  "failed.unfit.handle": "Use 2 to 48 letters, digits or dashes for a handle.",
  "failed.unfit.links":
    "Give at most 8 links, each with a full address, such as https://example.com.",
  "failed.unfit.names":
    "Add at most 8 characters and 12 people, with names of up to 80 letters.",
  "failed.unfit.notes":
    "These notes are too long. Keep them under 2,000 letters.",
  "failed.unfit.other":
    "Something you filled in can't be saved as it is. Shorten it and try again.",
  "failed.unfit.title": "Give the sortie a title of 1 to 120 letters.",
  "assistant.why":
    "Let an assistant such as Claude use Sorties as you. What it reads, such as titles, notes, places and the names of people, goes to the company that runs the assistant. Email addresses and calendars stay here. It tells nobody anything: inviting people and choosing the date stay with you.",
  "assistant.tool.list_sorties": "List sorties",
  "assistant.tool.get_sortie": "Get a sortie",
  "assistant.tool.create_sortie": "Create a sortie",
  "assistant.tool.set_notes": "Change the notes",
  "assistant.tool.set_place": "Change the place",
  "assistant.tool.set_days": "Change the days",
} as const;

const fr: Record<keyof typeof en, string> = {
  "nav.profile": "Votre page",
  "nav.phone": "Sorties sur téléphone",
  "nav.continue": "Continuer avec Shikanime Studio",

  "kind.shoot": "Shooting photo",
  "kind.outing": "Sortie",

  "role.photographer": "Photographe",
  "role.cosplayer": "Cosplayeur",
  "role.assistant": "Assistant",

  "landing.eyebrow": "Sortir, ensemble",
  "landing.body":
    "Un dîner, un musée, une journée à la mer, un shooting. Envoyez un lien, voyez quand tout le monde est libre, et gardez la date, le lieu et qui vient au même endroit.",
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
  "landing.kindsTitle": "À quoi ça sert",
  "landing.kindsHeading": "Toutes les raisons de sortir.",
  "landing.shootBody":
    "La même chose, avec ce qu'il faut pour un shooting : des rôles, une équipe, et les photos livrées dans une galerie privée.",
  "landing.outingBody":
    "Un dîner, un musée, une balade, un concert. Un lieu, une date, et qui vient.",

  "start.title": "Que prévoyez-vous ?",
  "start.submit": "Obtenir le lien",
  "start.asks": "La demande sera envoyée à {name}.",
  "start.list": "Vos sorties",
  "start.ownShoot": "Vous le gérez vous-même.",
  "start.remove": "Retirer",
  "notes.save": "Enregistrer les notes",
  "notes.saved": "Les notes sont enregistrées.",
  "invitePeople.open": "Inviter des gens",
  "invitePeople.save": "Enregistrer les invités",

  "convention.title": "Convention",
  "convention.unknown": "Reiya ne connaît pas cette convention.",
  "convention.over": "Cette convention est terminée.",
  "convention.daysTbd": "Dates à venir",
  "convention.noBooths": "Aucun stand annoncé pour le moment",
  "convention.items":
    "{count, plural, =0 {Aucun article pour le moment} one {# article} other {# articles}}",
  "convention.merch": "Le merch sur place",
  "convention.open": "Voir dans Reiya",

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
  "sortie.character": "Personnage",
  "sortie.lasts": "Durée",
  "sortie.byShoot": "Photographié par {photographer} pour {client}",
  "sortie.bySelf": "Photographié par {photographer}",
  "sortie.open": "Ouvrir le shooting",
  "sortie.ics": "Un autre agenda",
  "sortie.google": "Google Calendar",
  "sortie.copyLink": "Copier le lien",
  "sortie.copied": "Copié",
  "sortie.notCopied": "Copie impossible",
  "sortie.shareTitle": "Le lien",
  "sortie.shareBody":
    "Toute personne ayant ce lien peut voir la date et le lieu, et rejoindre la sortie. Envoyez-le à ceux qui viennent.",

  "status.requested": "Demandé",
  "status.accepted": "Accepté",
  "status.scheduled": "Date fixée",
  "status.completed": "Shooting terminé",
  "status.delivered": "Photos livrées",
  "status.accept": "Accepter la demande",
  "status.outing.accepted": "En préparation",
  "status.outing.scheduled": "Date fixée",
  "status.outing.completed": "Terminée",
  "status.waitForPhotographer": "Le ou la photographe n’a pas encore répondu.",

  "stage.booked": "Prévu",
  "stage.scheduled": "Date fixée",
  "stage.shoot": "Jour du shooting",
  "stage.processing": "Photos sélectionnées",
  "stage.preview": "Premières photos",
  "stage.delivered": "Livré",

  "people.title": "Qui vient",
  "people.cast": "Équipe",
  "people.joined": "Vient",
  "people.guests": "Invités par e-mail",
  "people.organiser": "Organisateur",

  "join.signIn": "Se connecter pour rejoindre",
  "join.signInInvite": "Se connecter pour accepter",
  "join.by": "{name} vous invite",
  "join.byNobody": "Vous êtes invité·e",
  "join.hint": "Vous venez ? Rejoignez la sortie et aidez à trouver une date.",
  "join.datedHint":
    "Vous venez ? Rejoignez la sortie pour qu'on compte sur vous.",
  "join.overHint":
    "Vous y étiez ? Rejoignez la sortie pour partager photos et fichiers.",
  "join.inviteHint":
    "Un rôle vous attend sur ce shooting. Acceptez-le pour rejoindre l'équipe.",
  "join.cta": "Rejoindre",
  "join.accept": "Accepter l'invitation",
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
  "form.photographerUnknown": "Aucun photographe n'a cette page.",
  "form.fieldNotes": "Notes",
  "form.fieldNotesPlaceholder": "Quoi apporter, où se retrouver…",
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
    "Vous cherchez quelqu'un d'autre qui a un compte Shikanime Studio ? Les personnes qui l'ont accepté se trouvent par leur nom. Accounts vous le demande une seule fois.",

  "detail.location": "Lieu",
  "detail.locationTbd": "Lieu à définir",
  "detail.openMaps": "Ouvrir dans Google Maps",
  "detail.addToCalendar": "Ajouter à l'agenda",
  "detail.characterTbd": "Personnage à définir",
  "detail.status": "Statut",
  "detail.progress": "Progression",
  "detail.nextStep": "Prochaine étape",
  "detail.photos": "Photos",
  "detail.photoAlt": "Shooting {id}",
  "detail.signInToView": "Connectez-vous pour voir ce shooting.",
  "detail.errorTitle": "Cette sortie n'a pas chargé",
  "detail.statusUpdated": "Statut mis à jour",
  "files.title": "Fichiers",
  "files.none": "Pas encore de fichiers.",
  "files.who": "Seuls les participants à cette sortie les voient ici.",
  "files.count": "{count, plural, one {# fichier} other {# fichiers}} · {size}",
  "files.until": "De {name}, jusqu'au {date}",
  "files.expired": "Expiré le {date}",
  "files.unfinished":
    "Il manque encore des fichiers. Personne d'autre ne les voit pour l'instant.",
  "files.open": "Ouvrir dans Transfert",
  "files.project": "Projet dans Fade",
  "files.projectHint": "Les photos y restent après la fin des liens.",
  "files.openProject": "Ouvrir dans Fade",
  "files.edit": "Retoucher dans Fade",
  "files.editHint":
    "Retoucher dans Fade y crée un projet et y copie les photos. Les photos finies que vous envoyez depuis ce projet apparaissent ici.",
  "files.release":
    "{count, plural, one {# photo finie} other {# photos finies}} · {name}",
  "files.releaseNumber": "Livraison {number}",
  "files.releasesAway":
    "Fade n'a pas répondu : des photos finies envoyées de là manquent peut-être ici.",
  "files.remove": "Retirer",
  "files.connect": "Autoriser l'envoi avec Transfert",
  "files.connectHint":
    "Partagez vos photos et vos fichiers avec tous les participants. Sorties demande une seule fois à utiliser Transfert en votre nom.",
  "files.send": "Envoyer des fichiers",
  "files.sendHint":
    "Tous les formats, RAW compris. Jusqu'à {count} fichiers à la fois, de {size} chacun. Ils sont supprimés après une semaine.",
  "files.sending": "Envoi de {done} sur {total}",
  "files.sent": "Fichiers envoyés",
  "files.tooMany": "Choisissez {count} fichiers au plus à la fois.",
  "files.wrongSize": "{name} est vide ou dépasse {size}.",
  "detail.invites": "Liens d'invitation",

  "notif.sortie_requested": "Nouvelle demande de shooting",
  "notif.sortie_accepted": "Shooting accepté",
  "notif.sortie_scheduled": "Une date est fixée",
  "notif.photos_added": "Nouvelles photos",
  "notif.photos_ready": "Photos prêtes",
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
    "Organisez une sortie avec un seul lien : quoi, où, et une date libre pour tout le monde. Les shootings aussi.",
  "error.kicker": "Erreur",

  "cast.role": "Rôle",
  "cast.name": "Nom",
  "cast.namePlaceholder": "Le nom à afficher dans l'équipe",
  "cast.removePerson": "Retirer cette personne",
  "cast.add": "Ajouter quelqu'un",
  "cast.edit": "Modifier les personnages et l'équipe",
  "cast.save": "Enregistrer",

  "character.label": "Personnages",
  "character.hint":
    "Un par shooting, ou plusieurs pour un groupe. Ajoutez « Nom — Série ».",
  "character.unknown":
    "Pas encore dans la liste du studio. Il y sera ajouté à l'enregistrement.",
  "character.add": "Ajouter « {name} »",

  "invite.intro":
    "Envoyez le lien à un photographe, un cosplayeur ou un assistant. En l'ouvrant, la personne se connecte avec son compte du studio et rejoint l'équipe avec le rôle choisi.",
  "invite.note": "Note (facultatif)",
  "invite.notePlaceholder": "Maquillage",
  "invite.expires": "Expire",
  "invite.never": "Sans expiration",
  "invite.days": "{days, plural, one {# jour} other {# jours}}",
  "invite.until": "jusqu'au {date}",
  "invite.create": "Créer le lien",
  "invite.revoke": "Révoquer",
  "invite.none":
    "Aucun lien actif. Toute personne ayant le lien du récapitulatif peut voir le shooting, mais seul un lien créé ici l'ajoute à l'équipe.",

  "place.add": "Ajouter un lieu",
  "place.change": "Changer le lieu",
  "place.save": "Enregistrer le lieu",
  "place.cancel": "Annuler",
  "place.hint": "Cherchez un nom ou une adresse, ou choisissez sur la carte.",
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

  "public.request": "Demander un shooting",
  "public.closed": "N'accepte pas de demandes en ce moment.",
  "public.upcoming": "Prochains shootings",
  "public.recent": "Travaux récents",
  "public.photoCount": "Photos : {count}",

  "profile.kicker": "Profil public",
  "profile.title": "Votre page",
  "profile.intro":
    "Un seul lien pour tout : qui vous êtes, ce qui arrive, et le travail que vous avez livré.",
  "profile.signIn": "Connectez-vous pour modifier votre profil public.",
  "profile.handle": "Identifiant",
  "profile.handleHint":
    "Votre page est à ce nom. Il est le même dans toutes les apps, et gardé par Accounts.",
  "profile.noHandle": "Aucun pour l'instant",
  "profile.chooseHandle": "Le choisir dans Accounts",
  "profile.changeHandle": "Le changer dans Accounts",
  "profile.open": "Ouvrir votre page",
  "profile.headline": "Accroche",
  "profile.headlinePlaceholder": "Photographe cosplay et portrait — Paris",
  "profile.bio": "Courte bio",
  "profile.location": "Basé(e) à",
  "profile.instagramHint":
    "Identifiant sans @. Mène à instagram.com/<identifiant>",
  "profile.accept": "Accepter de nouvelles demandes",
  "profile.links": "Liens",
  "profile.linkLabel": "Nom",
  "profile.linkPlaceholder": "Portfolio",
  "profile.linkUrl": "URL",
  "profile.removeLink": "Retirer le lien",
  "profile.remove": "Retirer",
  "profile.addLink": "Ajouter un lien",
  "profile.save": "Enregistrer le profil",
  "profile.saved": "Enregistré.",

  "failed.fadeAway": "Fade n'a pas répondu. Réessayez dans un instant.",
  "failed.fadeFull":
    "Vous êtes dans autant de projets de Fade que possible. Quittez-en ou supprimez-en un, puis réessayez.",
  "failed.accountsAway": "Accounts n'a pas répondu. Réessayez dans un instant.",
  "failed.alreadyAnswered":
    "Cette demande a déjà reçu une réponse. Rechargez la page pour la voir.",
  "failed.fileNotSent":
    "Les fichiers ne sont pas passés. Vérifiez la connexion et réessayez.",
  "failed.inviteOver":
    "Cette invitation n'est plus valable. Demandez un nouveau lien.",
  "failed.nobodyFound":
    "Cette personne n'est plus trouvable par son nom. Écrivez son adresse e-mail.",
  "failed.noPhotographer.email":
    "Aucun photographe n'utilise cette adresse e-mail dans Sorties. Demandez-lui le lien de sa page.",
  "failed.noPhotographer.handle":
    "Aucun photographe n'a cette page. Vérifiez le lien reçu.",
  "failed.notAllowed":
    "Vous ne pouvez pas faire cela sur cette sortie. Demandez à la personne qui l'organise.",
  "failed.notConnected":
    "Sorties n'a pas encore le droit de faire cela en votre nom. Autorisez-le, puis réessayez.",
  "failed.notOffered": "Choisissez un moment à venir dans ces jours",
  "failed.notTakingRequests":
    "Ce photographe n'accepte pas de demandes en ce moment.",
  "failed.reiyaAway": "Reiya n'a pas répondu. Réessayez dans un instant.",
  "failed.sortieNotFound":
    "Cette sortie n'existe plus, ou appartient à un autre compte.",
  "failed.transfertAway":
    "Transfert n'a pas répondu. Réessayez dans un instant.",
  "failed.transfertFull":
    "Vos envois ont atteint leur limite. Retirez-en, ou attendez qu'ils expirent.",
  "failed.studioFull":
    "Transfert est plein pour le moment. Réessayez dans quelques jours, quand d'anciens liens auront expiré.",
  "failed.unfit.email":
    "Ceci n'est pas une adresse e-mail. Cherchez une faute de frappe.",
  "failed.unfit.guests":
    "Invitez 20 personnes au plus, chacune avec une adresse e-mail complète.",
  "failed.unfit.handle":
    "Un identifiant a de 2 à 48 lettres sans accent, chiffres ou tirets.",
  "failed.unfit.links":
    "Donnez 8 liens au plus, chacun avec une adresse complète, comme https://example.com.",
  "failed.unfit.names":
    "Ajoutez 8 personnages et 12 personnes au plus, avec des noms de 80 lettres maximum.",
  "failed.unfit.notes":
    "Ces notes sont trop longues. Restez sous 2 000 caractères.",
  "failed.unfit.other":
    "Un champ ne peut pas être enregistré tel quel. Raccourcissez-le et réessayez.",
  "failed.unfit.title": "Donnez à la sortie un titre de 1 à 120 caractères.",
  "assistant.why":
    "Laissez un assistant comme Claude utiliser Sorties en votre nom. Ce qu'il lit, comme les titres, les notes, les lieux et les noms des participants, est envoyé à l'entreprise qui gère l'assistant. Les adresses e-mail et les agendas restent ici. Il ne prévient personne : inviter et choisir la date restent à vous.",
  "assistant.tool.list_sorties": "Lister les sorties",
  "assistant.tool.get_sortie": "Lire une sortie",
  "assistant.tool.create_sortie": "Créer une sortie",
  "assistant.tool.set_notes": "Changer les notes",
  "assistant.tool.set_place": "Changer le lieu",
  "assistant.tool.set_days": "Changer les jours",
};

const ja: Record<keyof typeof en, string> = {
  "nav.profile": "自分のページ",
  "nav.phone": "スマートフォン版 Sorties",
  "nav.continue": "Shikanime Studio で続ける",

  "kind.shoot": "撮影",
  "kind.outing": "おでかけ",

  "role.photographer": "撮影者",
  "role.cosplayer": "コスプレイヤー",
  "role.assistant": "アシスタント",

  "landing.eyebrow": "みんなで、おでかけ",
  "landing.body":
    "食事、美術館、海、撮影。リンクをひとつ送れば、みんなの空きが見え、日時も場所も来る人もひとつにまとまります。",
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
  "landing.kindsTitle": "使いみち",
  "landing.kindsHeading": "でかける理由は、なんでも。",
  "landing.shootBody":
    "おでかけに、撮影に必要なものを足して。役割、参加者一覧、写真を届ける非公開ギャラリー。",
  "landing.outingBody": "食事、美術館、散歩、ライブ。場所と日時と、来る人。",

  "start.title": "何を計画しますか？",
  "start.submit": "リンクを取得",
  "start.asks": "{name}さんに依頼を送ります。",
  "start.list": "あなたの予定",
  "start.ownShoot": "自分で進行します。",
  "start.remove": "外す",
  "notes.save": "メモを保存",
  "notes.saved": "メモを保存しました。",
  "invitePeople.open": "人を招待",
  "invitePeople.save": "招待する人を保存",

  "convention.title": "イベント",
  "convention.unknown": "このイベントはReiyaにありません。",
  "convention.over": "このイベントは終了しました。",
  "convention.daysTbd": "日程は未発表です",
  "convention.noBooths": "ブースはまだ発表されていません",
  "convention.items":
    "{count, plural, =0 {アイテムはまだありません} other {#点}}",
  "convention.merch": "会場のグッズ",
  "convention.open": "Reiyaで見る",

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
  "sortie.character": "キャラクター",
  "sortie.lasts": "長さ",
  "sortie.byShoot": "撮影：{photographer} ／ 依頼：{client}",
  "sortie.bySelf": "撮影：{photographer}",
  "sortie.open": "撮影ページを開く",
  "sortie.ics": "ほかのカレンダー",
  "sortie.google": "Google カレンダー",
  "sortie.copyLink": "リンクをコピー",
  "sortie.copied": "コピーしました",
  "sortie.notCopied": "コピーできません",
  "sortie.shareTitle": "リンク",
  "sortie.shareBody":
    "このリンクがあれば、誰でも日時と場所を見て参加できます。来る人に送ってください。",

  "status.requested": "依頼中",
  "status.accepted": "受諾済み",
  "status.scheduled": "日程決定",
  "status.completed": "撮影完了",
  "status.delivered": "写真納品済み",
  "status.accept": "依頼を受ける",
  "status.outing.accepted": "計画中",
  "status.outing.scheduled": "日程決定",
  "status.outing.completed": "終了",
  "status.waitForPhotographer": "撮影者の返事を待っています。",

  "stage.booked": "計画",
  "stage.scheduled": "日程決定",
  "stage.shoot": "撮影日",
  "stage.processing": "写真の選定",
  "stage.preview": "最初の写真",
  "stage.delivered": "納品",

  "people.title": "参加者",
  "people.cast": "参加者一覧",
  "people.joined": "参加",
  "people.guests": "メールで招待",
  "people.organiser": "主催",

  "join.signIn": "ログインして参加",
  "join.signInInvite": "ログインして承諾",
  "join.by": "{name}さんからの招待",
  "join.byNobody": "招待が届いています",
  "join.hint": "行けそうですか？参加して、一緒に日程を決めましょう。",
  "join.datedHint": "行けそうですか？参加して、来ることを伝えましょう。",
  "join.overHint": "参加していましたか？写真やファイルを共有できます。",
  "join.inviteHint":
    "この撮影での役割が用意されています。承諾すると参加者一覧に載ります。",
  "join.cta": "参加する",
  "join.accept": "招待を承諾",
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
  "form.photographerUnknown": "このページの撮影者は見つかりません。",
  "form.fieldNotes": "メモ",
  "form.fieldNotesPlaceholder": "持ち物、集合場所など…",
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
    "Shikanime Studio アカウントを持つほかの人を探していますか？ 同意した人は名前で見つけられます。Accounts での許可は最初に一度だけです。",

  "detail.location": "場所",
  "detail.locationTbd": "場所未定",
  "detail.openMaps": "Google マップで開く",
  "detail.addToCalendar": "カレンダーに追加",
  "detail.characterTbd": "キャラクター未定",
  "detail.status": "ステータス",
  "detail.progress": "進捗",
  "detail.nextStep": "次のステップ",
  "detail.photos": "写真",
  "detail.photoAlt": "撮影 {id}",
  "detail.signInToView": "この撮影を見るにはログインしてください。",
  "detail.errorTitle": "この依頼を読み込めませんでした",
  "detail.statusUpdated": "ステータスを更新しました",
  "files.title": "ファイル",
  "files.none": "まだファイルはありません。",
  "files.who": "ここで見られるのは、この予定の参加者だけです。",
  "files.count": "{count}件のファイル · {size}",
  "files.until": "{name} から、{date} まで",
  "files.expired": "{date} に期限切れ",
  "files.unfinished":
    "まだ届いていないファイルがあります。ほかの人にはまだ見えません。",
  "files.open": "Transfert で開く",
  "files.project": "Fade のプロジェクト",
  "files.projectHint": "リンクの期限が過ぎても、写真はそこに残ります。",
  "files.openProject": "Fade で開く",
  "files.edit": "Fade で編集",
  "files.editHint":
    "「Fade で編集」を押すと、Fade にプロジェクトができ、写真がコピーされます。そこから送った完成写真はここに表示されます。",
  "files.release": "完成写真 {count}枚 · {name}",
  "files.releaseNumber": "リリース{number}",
  "files.releasesAway":
    "Fade から応答がないため、そこから送られた完成写真がここにない場合があります。",
  "files.remove": "取り消す",
  "files.connect": "Transfert での送信を許可",
  "files.connectHint":
    "写真やファイルを参加者全員と共有できます。Sorties があなたの名前で Transfert を使う許可は、最初に一度だけ求められます。",
  "files.send": "ファイルを送る",
  "files.sendHint":
    "RAW を含むすべての形式。一度に {count}件まで、各 {size} まで。1週間後に削除されます。",
  "files.sending": "{total}件中 {done}件目を送信中",
  "files.sent": "ファイルを送信しました",
  "files.tooMany": "一度に選べるのは {count}件までです。",
  "files.wrongSize": "{name} は空か、{size} を超えています。",
  "detail.invites": "招待リンク",

  "notif.sortie_requested": "新しい撮影依頼",
  "notif.sortie_accepted": "撮影が承諾されました",
  "notif.sortie_scheduled": "日程が決まりました",
  "notif.photos_added": "新しい写真",
  "notif.photos_ready": "写真の準備ができました",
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
    "リンクひとつでおでかけの計画を。何をするか、どこへ行くか、みんなが空いている日。撮影にも。",
  "error.kicker": "エラー",

  "cast.role": "役割",
  "cast.name": "名前",
  "cast.namePlaceholder": "香盤表に載せる名前",
  "cast.removePerson": "この人を削除",
  "cast.add": "人を追加",
  "cast.edit": "キャラクターと参加者を編集",
  "cast.save": "保存",

  "character.label": "キャラクター",
  "character.hint":
    "撮影ごとに1人、併せなら複数。「名前 — 作品名」で追加できます。",
  "character.unknown":
    "スタジオのリストにはまだありません。保存時に追加されます。",
  "character.add": "「{name}」を追加",

  "invite.intro":
    "撮影者、コスプレイヤー、アシスタントにリンクを送ってください。開くとスタジオのアカウントでログインし、選んだ役割でメンバーに加わります。",
  "invite.note": "メモ（任意）",
  "invite.notePlaceholder": "メイク担当",
  "invite.expires": "有効期限",
  "invite.never": "期限なし",
  "invite.days": "{days, plural, other {#日}}",
  "invite.until": "{date}まで",
  "invite.create": "リンクを作成",
  "invite.revoke": "無効にする",
  "invite.none":
    "有効なリンクはありません。共有リンクを知っている人は撮影を見られますが、メンバーに加わるにはここで作ったリンクが必要です。",

  "place.add": "場所を追加",
  "place.change": "場所を変更",
  "place.save": "場所を保存",
  "place.cancel": "キャンセル",
  "place.hint": "名前や住所で探すか、地図で選んでください。",
  "place.openMap": "地図で選ぶ",
  "place.asTyped": "入力したまま使います。地図にピンは付きません。",
  "place.map": "場所の地図",
  "place.tapMap": "地図をタップして、正確な場所にピンを置いてください。",
  "place.noMap": "今は地図を読み込めません。名前だけでも大丈夫です。",
  "place.label": "場所",
  "place.locate": "現在地を使う",
  "place.locating": "現在地を取得中…",
  "place.denied": "位置情報の使用が許可されませんでした。",

  "public.request": "撮影を依頼する",
  "public.closed": "現在、依頼を受け付けていません。",
  "public.upcoming": "今後の撮影",
  "public.recent": "最近の作品",
  "public.photoCount": "写真：{count}",

  "profile.kicker": "公開プロフィール",
  "profile.title": "あなたのページ",
  "profile.intro":
    "自己紹介、これからの予定、納品した作品を、ひとつのリンクにまとめます。",
  "profile.signIn": "公開プロフィールを編集するにはログインしてください。",
  "profile.handle": "ユーザー名",
  "profile.handleHint":
    "ページのアドレスになる名前です。すべてのアプリで共通で、Accounts で管理します。",
  "profile.noHandle": "まだありません",
  "profile.chooseHandle": "Accounts で決める",
  "profile.changeHandle": "Accounts で変更する",
  "profile.open": "ページを開く",
  "profile.headline": "肩書き",
  "profile.headlinePlaceholder": "コスプレ・ポートレート撮影 — パリ",
  "profile.bio": "自己紹介",
  "profile.location": "活動拠点",
  "profile.instagramHint":
    "@なしのユーザー名。instagram.com/<ユーザー名> につながります",
  "profile.accept": "新しい依頼を受け付ける",
  "profile.links": "リンク",
  "profile.linkLabel": "名前",
  "profile.linkPlaceholder": "ポートフォリオ",
  "profile.linkUrl": "URL",
  "profile.removeLink": "リンクを削除",
  "profile.remove": "削除",
  "profile.addLink": "リンクを追加",
  "profile.save": "プロフィールを保存",
  "profile.saved": "保存しました。",

  "failed.fadeAway":
    "Fade から応答がありません。しばらくしてからもう一度お試しください。",
  "failed.fadeFull":
    "参加できる Fade のプロジェクト数の上限に達しています。退出するか削除してから、もう一度お試しください。",
  "failed.accountsAway":
    "Accountsから応答がありません。しばらくしてからもう一度お試しください。",
  "failed.alreadyAnswered":
    "このリクエストにはすでに回答があります。ページを再読み込みしてご確認ください。",
  "failed.fileNotSent":
    "ファイルを送信できませんでした。接続を確認して、もう一度お試しください。",
  "failed.inviteOver": "この招待は無効です。新しいリンクを依頼してください。",
  "failed.nobodyFound":
    "この人は名前で見つけられなくなりました。メールアドレスを入力してください。",
  "failed.noPhotographer.email":
    "このメールアドレスのフォトグラファーはSortiesにいません。本人にページのリンクを聞いてください。",
  "failed.noPhotographer.handle":
    "このページのフォトグラファーはいません。受け取ったリンクを確認してください。",
  "failed.notAllowed":
    "この予定ではこの操作はできません。主催者に頼んでください。",
  "failed.notConnected":
    "Sortiesはまだあなたの代わりにこれを行えません。許可してから、もう一度お試しください。",
  "failed.notOffered": "期間内の、まだ過ぎていない日時を選んでください",
  "failed.notTakingRequests":
    "このフォトグラファーは現在リクエストを受け付けていません。",
  "failed.reiyaAway":
    "Reiyaから応答がありません。しばらくしてからもう一度お試しください。",
  "failed.sortieNotFound": "この予定は削除されたか、別のアカウントのものです。",
  "failed.transfertAway":
    "Transfertから応答がありません。しばらくしてからもう一度お試しください。",
  "failed.transfertFull":
    "送信中のファイルが上限に達しています。取り消すか、期限切れをお待ちください。",
  "failed.studioFull":
    "現在、Transfert の容量がいっぱいです。古いリンクの期限が切れる数日後にもう一度お試しください。",
  "failed.unfit.email":
    "メールアドレスとして正しくありません。入力をご確認ください。",
  "failed.unfit.guests":
    "招待は20人までです。それぞれ正しいメールアドレスを入力してください。",
  "failed.unfit.handle":
    "ハンドルは2〜48文字の英字、数字、ハイフンにしてください。",
  "failed.unfit.links":
    "リンクは8件までです。https://example.com のように完全なアドレスを入力してください。",
  "failed.unfit.names":
    "キャラクターは8人、参加者は12人までです。名前は80文字までにしてください。",
  "failed.unfit.notes": "メモが長すぎます。2,000文字以内にしてください。",
  "failed.unfit.other":
    "入力内容をそのまま保存できません。短くして、もう一度お試しください。",
  "failed.unfit.title": "予定のタイトルを1〜120文字で入力してください。",
  "assistant.why":
    "Claude などのアシスタントが、あなたとして Sorties を使えるようにします。アシスタントが読んだタイトル、メモ、場所、参加者の名前などは、アシスタントの運営会社に送られます。メールアドレスとカレンダーは送られません。誰かに連絡することもありません。招待と日程の決定は、ご自身で行います。",
  "assistant.tool.list_sorties": "予定を一覧表示",
  "assistant.tool.get_sortie": "予定を取得",
  "assistant.tool.create_sortie": "予定を作成",
  "assistant.tool.set_notes": "メモを変更",
  "assistant.tool.set_place": "場所を変更",
  "assistant.tool.set_days": "候補日を変更",
};

export const { catalogs, useWords, wordIn } = defineCatalogs({ en, fr, ja });

export type MessageKey = WordKey<typeof useWords>;
