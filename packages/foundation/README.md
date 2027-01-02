# @shikanime-studio/foundation

The foundation of every app on TanStack Start. What talks to our servers is in
[`sdk`](../sdk), below it. An app declares what is its own,
and this package puts the rest around it:

- the look comes from Astryx, through [`design`](../design);
- the words come from Astryx's translations, through `design/i18n`;
- people come from Better Auth and Accounts, through `./auth`;
- Effect holds it together: services say who is asking, atoms what is shown.

| Entry              | Gives                                                                           |
| ------------------ | ------------------------------------------------------------------------------- |
| `./address`        | `orNothing`, `text`: what the address of a page can say, for `validateSearch`   |
| `./attention/connection`| `useConnection`: the need of a connection, with its words, for `needing`        |
| `./attention/needing` | `needing`: what the tools of an app can need, and greys those that lack it      |
| `./attention/off`     | `Off`: greys what lacks something, with a label                                 |
| `./assistant`      | `linkAssistant`: lets assistants use the app that is open                       |
| `./assistant/server` | `answerAssistants`: the address of an app for them                            |
| `./assistant/room` | `hostRoom`: what the Durable Object between an assistant and a tab does          |
| `./auth/server`    | `studioAuth`: what Better Auth is told. `studioIdentity`: who is asking         |
| `./auth/tables`    | The tables of Better Auth, for `src/schema.ts` of an app                        |
| `./auth-words`     | `refusalOf`: what to tell someone whose request was refused                     |
| `./sign-in-failed` | `SignInFailed`: the page of a sign-in that failed or was called off             |
| `./styles.css`     | lets Tailwind find the class names of this package                              |
| `./auth/client`    | `studioSession`, `useStudioUser`, `useSignOut`, `SessionMenu`, `SignInButton`, `SignedIn` |
| `./one-tap-prompt` | `OneTapPrompt`: signs in with one tap. `StudioRoot` shows it                    |
| `./head`           | `studioHead`: title, description and styles of every page                       |
| `./public-page`  | `publicPage`, `publicHome`, `hiddenPages`: what search engines may show         |
| `./sitemap`      | `sitemap`: the list of those pages, for an app whose pages change               |
| `./header`         | `AppHeader`: the header, with the bell, the settings and the user in it         |
| `./search`         | `Searched`, `SearchEntry`: what an app has to find. `useOpenSearch`             |
| `./search/sections` | `useSectionEntries`: the settings of an app, for its search                    |
| `./pointing`       | `page`, `pointedAtom`: where a thing is on the page, and the line around it     |
| `./root`           | `StudioDocument`, `StudioRoot`: the page, its look, words, links and session    |
| `./written-root`   | `StudioWrittenRoot`: the same for a site written when it is built               |
| `./failed-change`  | `ChangeFailed`, `ChangeLost`: why a change of the outbox is not made            |
| `./failure`        | `toWords`, `askAuth`, `nothingOwn`: errors with a type, and their words         |
| `./loading/loaded` | `Loaded`: what an atom reads, its outline first, or why it is not there         |
| `./loading/part`   | `Part`: a part of a page that suspends, and fails by itself                     |
| `./loading/not-loaded` | `NotLoaded`: why something is not there, with a key that tries again        |
| `./failure-text`   | `FailureText`: says why something is not there, in its place                    |
| `./task`           | `Task`: how far something is that someone asked for                             |
| `./use-task`       | `useTask`: does it, and tells how far it is                                     |
| `./use-change`     | `useChange`: the same, with a toast when it fails                               |
| `./copying`        | `Copying`: how a copy went, for as long as the page should say so               |
| `./use-copy`        | `useCopy`: copies a text, and tells when the browser refuses                  |
| `./use-leaving`    | `useLeaving`: leads to another site, such as a sign-in, or says why not         |
| `./use-failure`    | `useFailure`: the same words, for a toast                                       |
| `./use-keep`       | `useKeep`: keeps what a loader read on the server                               |
| `./outbox`         | `Outbox.ownedBy`: what waits of someone, for signing out                         |
| `./outbox-atoms`   | `studioOutbox`, `usePerform`, `useWaiting`: changes made without a connection   |
| `./send-changes`   | `SendChanges`: sends what waits, and says what was refused                      |
| `./waiting-note`   | `WaitingNote`: says what is not sent yet, and takes it back                     |
| `./use-online-only` | `useOnlineOnly`: greys the button of what needs the server                     |
| `./shell`          | `answerShell`: the page that opens at any address without a connection          |
| `./whats-new`      | `WhatsNew`: the page that says what changed in the app                          |
| `./studio-pages`   | `forStudioPages`: lets our other apps, and the studio's site, call this one     |
| `./places/ask`     | `findPlaces`, `nameOf`: places of OpenStreetMap by name, and by position        |
| `./places/map`     | `PlaceMap`: a Google map with one pin, which a tap moves                        |
| `./places/google-map` | `newMap`, `openMap`, `showPin`: Google's map, loaded once it is asked for    |
| `./places/server`  | `placesHandlers`: what `/api/places` of an app does                             |
| `./page-failed`    | `PageFailed`: a page that could not be read, with a way to try again            |

## The root of an app

```tsx
export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      title: "Reiya",
      description: wordIn(currentLanguage(), "app.description"),
    }),
  component: () => (
    <StudioRoot catalogs={catalogs} session={session}>
      <Outlet />
    </StudioRoot>
  ),
  shellComponent: StudioDocument,
});
```

An app that opens from the home screen of a phone gives `StudioDocument` its
`installAs`, and brings the files that `StudioHead` of the design package names.

An app whose state is read outside of its pages too, such as Fade, takes
`StudioSurface` instead of `StudioRoot`: the same without a state of its own.

Both also hold the place where `useToast` shows its messages: at the foot of the
window, and on a phone below the header, away from the tabs. An app adds no
`ToastViewport` of its own.

## Installing the app

`AppHeader` has a line for it behind the key of the settings, and on the first
page of the app a card for who comes back on a later day. `src/install` decides
what they say:

| The browser                          | They                                    |
| ------------------------------------ | --------------------------------------- |
| lets a page ask (Chrome, Edge)       | open its window                         |
| offers nothing (Firefox, Safari)     | are not there                           |
| shows the app in a window of its own | are gone                                |

The device remembers the first day and the answer, in `studio-install`.
`testInstall` of `config/install-page` checks it in an app.

## The search

`AppHeader` brings the search of every app, with a key and **Ctrl K**. It finds
the pages and settings of the app, the theme, the language, the guide and the
studio's other apps by itself. In the guide it finds what the pages say too. An
app adds what is its own with a component that hands over entries. It is only
there while the search is open, so nothing is read before:

```tsx
export function SearchedTickets({ children }: SearchedProps) {
  const navigate = useNavigate();
  const tickets = getOrElse(useAtomValue(ownTicketsAtom), () => []);
  return children(
    tickets.map(({ id, title }) => ({
      id: `ticket:${id}`,
      group: "Your tickets",
      label: title,
      where: [page(`/tickets/${id}`), page("/")],
      run: () => void navigate({ to: "/tickets/$id", params: { id } }),
    })),
  );
}
```

- `where` says what to draw the line around: the thing itself, then what leads to
  it. The first that is on screen is taken. `page` is any link to an address, and
  another thing needs an attribute of its own, such as `data-link`.
- `text` is what it says, or what else is known of it, read once with
  `FullText.read` of `@shikanime-studio/std`. What only the text has comes after
  the names, with the sentence it is in. For many long texts, `readTexts` of
  `search/texts` lets the page draw in between.
- `isSearchedOnly` keeps an entry out of the list until someone types.
- `taking` makes an entry of any words, for a search on a server.
- What belongs to someone is read only when `useStudioUser()` is someone.
- A heading or an `id` that several pages have says the one it is `on`.
- A site without accounts or settings has `SiteSearch` of `search/site` in place
  of `AppHeader`, as Docs does. `LateSearch` loads it once someone searches, and
  not before.
- `testStudioSearch` of `config/studio-search` checks the search of an app, and
  `expectPointed` where the line is.

## Found by search engines

Every page is hidden until its route says otherwise. The root of an app has
`hiddenPages` as its `meta`, so a page behind a sign-in, a link that is the key
to something, or a page that nobody thought about stays out of search results. A
page that people may find says so:

```tsx
export const Route = createFileRoute("/events/$slug")({
  loader: ({ params }) => getConvention(params.slug),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const language = currentLanguage();
    return publicPage({
      site: SITE,
      path: `/events/${loaderData.slug}`,
      name: "Reiya",
      title: `${loaderData.name} — Reiya`,
      description: loaderData.description,
      language,
    });
  },
});
```

- A link to any page, hidden or not, shows `share.png` of the app when it is
  shared. `pnpm draw` in `packages/icons` makes it.
- The front page of an app uses `publicHome`, which also names the app.
- `path` is the one address of the page. A filter or an open window in the
  address makes no other page of it.
- `data` says what the page is about, in the words of schema.org. It holds what
  the page shows, and nothing that is made up.
- A file that is not for everyone is sent with `hiddenFile` in its headers.
- A hidden page is not in `robots.txt`: what may not be read can't say that it
  is hidden.
- `testSearch` of `config/search-page` checks all of this in the browser tests.

An app has one address for all languages, so search engines read it in English.
One whose pages are written when it is built has an address for each: its
`writtenSite` knows them, for the sitemap and for `usePageLanguage`.

## The device first

What an app reads from its server stays on the device. The next time it shows
that copy at once and asks the server behind it, so an app opens as fast without
a connection as with one. What the server says always wins:

| The server                 | The copy                        |
| -------------------------- | ------------------------------- |
| answers                    | is replaced                     |
| refuses (signed out, gone) | is erased, and the page says so |
| does not answer            | stays, and is what is shown     |

```ts
export const { Client, kept, runKept } = studioRpc("sorties/Rpc", group, send);

// A copy is read with the schema of the call, never trusted.
const sortieCopy = (token: string) =>
  Copies.device.of(["getSortie", token], Sortie);

// An atom: the copy at once, then what the server says.
const sortieAtom = Atom.family((token: string) =>
  kept(sortieCopy(token), (client) => client("getSortie", { token })),
);

// A loader: the server first, and the copy when it does not answer in 4 seconds.
export const getSortie = (token: string) =>
  runKept(sortieCopy(token), (client) => client("getSortie", { token }));
```

- The first page comes from the server with its data in it. Its component calls
  `useKeep(sortieCopy(token), data)`, or there would be no copy of it.
- The router of an app calls `answerShell(router)` and has `PageFailed` as its
  `defaultErrorComponent`.
- Signing out erases every copy. So does a server that says nobody, or somebody
  else, is signed in.
- Don't keep what would be dangerous when it is old, such as the list of
  sessions in Accounts, nor what is large, such as photos.
- `StudioSurface` says once that the connection is gone.
- What someone changed is on top of the copy: see below.

## What is read

One atom is read by `Loaded`. Components that read with `useAtomSuspense` stand
in a `Part`, which is told what they read. Both show an outline first, and say
why when there is no answer, with a key that tries again:

```tsx
<Loaded
  atom={placesAtom}
  failed={(unread) => <NotLoaded {...unread} own={wordsFor(t)} />}
  waiting={<StudioContentLoading />}
>
  {(places) => <PlacesView places={places} />}
</Loaded>

<Part reads={[sessionsAtom]} waiting={<StudioContentLoading />}>
  <Devices />
</Part>
```

- `keepsOlder` leaves what was read before on the page when it can't be read
  again.
- `failed` may show what it takes instead, such as `Allow` for a permission.
- What another app gives only with a permission fails with `NotReached`, which asks
  for it.
- What is only for who is signed in goes in `SignedIn`, which waits until that is
  known, and gives others the way in.

## What is wrong

What is wrong is told where it matters, and never in the header. A tool that
lacks something is greyed, with the reason. A toast is for what was just pressed,
and the bell for what others did.

An app lists once what its tools can need, each with a hook that says why it is
missing:

```tsx
export const Needing = needing({
  location: function useLocationNeed() {
    const t = useWords();
    return useHasLocation()
      ? undefined
      : { label: t("off"), what: t("noLocation"), help: t("noLocation.help") };
  },
});
```

A tool names its need, and nothing else. While it lacks it, the tool is greyed
with the label. Every app has the needs `connection` and `signIn` without listing
them:

```tsx
<Needing of="location">
  {(off) => <Button {...off} label={t("locate")} onClick={locate} />}
</Needing>
```

- **Several needs**: `of={["signIn", "connection"]}`. The first that is missing
  speaks.
- **Words of one tool**: `say={{ signIn: { what: t("report.signIn") } }}`.
- **Not known yet**: the hook gives `"unknown"`. A key waits greyed, without a
  label, and nothing says that it can't be used.
- **Only to be set up**, such as signing in: the reason has a `link` or a
  `remedy`, which stands beside the label.

Where a label has no room, as in a row or a menu, a key takes `useOnlineOnly()`,
and a switch or a list `useOnlineField()`.

## Changes without a connection

A change is put on the device first, and then sent. Without an answer it waits,
and goes later: when the app opens, when the connection is back, and every
minute in between. Closing the page loses nothing.

```ts
const outbox = studioOutbox({
  runtime: Client.runtime,
  schema: Change, // a union of what can be changed
  deliver, // sends one change
  refusal: Refusal, // a union of the errors that mean no
  touches, // what to read again after it
  session,
});

function useLeave(token: string) {
  const perform = usePerform(outbox);
  // Ends as "sent" or "waiting".
  return () => perform({ _tag: "leaveSortie", token });
}
```

- **The server has to make the same of a change that comes twice**, as its
  answer can get lost. What is new gets its key on the device: a sortie brings
  the end of its own link.
- **What needs an answer does not wait**: a date that may be taken, an
  invitation, a photo. It is greyed, as [above](#what-is-wrong).
- **In order.** One that gets no answer holds up the ones after it. One that is
  refused does not: `SendChanges` tells it over every page, to try again or to
  discard, until someone decides.
- **A page shows a change at once.** The app puts what `useWaiting` gives on top
  of what it read. That must change nothing once the server has it: see
  `src/lib/changes.ts` of Sorties, and its test. `WaitingNote` stands next to it,
  and takes it back.
- **They belong to who made them**, and are only ever sent as that person. One
  made before the page knows who is there waits for that, and is refused when
  it is nobody, so a form keeps what was typed. They stay when a session runs
  out. `SessionMenu` asks before signing out erases them.
- **Files go beside a change**, which holds text only: `release` erases them when
  the change leaves, and `patience` gives it more than 15 seconds. See
  `src/lib/waiting` of Transfert.
- A newer build reads the changes of an older one: only add optional fields to
  the schema of a change.

## One tap

```tsx
<StudioRoot
  catalogs={catalogs}
  oneTap={{ accountsSite: ACCOUNTS_SITE, app: "reiya" }}
  session={session}
/>
```

Shows the prompt of Accounts to who is signed out. After the tap, the app opens
its own session behind the page, then runs its loaders again. What is read
outside of loaders goes in `onSignedIn`. If Accounts has something to ask, the
app goes there as its button does.

## Signing in

The server, in `src/lib/auth.ts`:

```ts
export function createAuth() {
  return betterAuth({
    ...studioAuth({
      db: createD1Database(),
      schema,
      secret: env.BETTER_AUTH_SECRET,
      site: SITE,
      accounts: {
        accountsSite: ACCOUNTS_SITE,
        clientId: "reiya",
        clientSecret: env.ACCOUNTS_CLIENT_SECRET,
      },
    }),
  });
}

export const identity = studioIdentity(createAuth);
```

- `identity.handlers` answers the route `/api/auth/$`.
- `identity.userOf(headers)` says who sent a request, for plain routes.
- `identity.layer` goes with the handlers of the app's calls.
- Signing out of an app signs out of Accounts and every other app, and the other
  way around. It is the plugin `oneSession`, which `studioAuth` adds for an app
  with `accounts`. The app needs the column `accounts_session_id` of
  `./auth/tables`.
- An app gives its Better Auth plugins to `studioAuth`, which puts the ones of
  every app before them. A `plugins` next to it would replace those.
- Every app answers in the reader's language: the one chosen in the
  settings, else the one the browser asks for, else English. It is Better
  Auth's own `i18n` plugin, which `studioAuth` adds.
- An app has the route `/sign-in-failed`, with `SignInFailed` as its page.
  `studioAuth` sends failed sign-ins there: Better Auth's own page is in English.
- Browser tests can make people with an address and a password, in development
  only.
- Secrets and the database stay in the app: only an app knows its own
  `cloudflare:workers` bindings.

An app that uses another one in someone's name says so in `accounts`, with
`uses: { transfert: TRANSFERT_SITE }`. A page then asks for the permission with
`authClient.linkSocial({ provider: accessProviderOf("transfert") })`, and the
server gets a token from Better Auth's `getAccessToken` with that provider. The
app that is asked reads the token with `callersOf`.

`permissionFor` of `./access/permission` asks for it in a window instead, and the
page stays open. `windowOf` opens such a window of another app, for what that app
may do.

The browser, in `src/lib/auth-client.ts`:

```ts
export const authClient = createAuthClient({ baseURL: SITE });
export const session = studioSession(authClient);
```

`StudioRoot` takes that `session`. Any page then has `useStudioUser()`, which is
`undefined` until it is known and always on the server, and `<SignInButton />`,
which says so when signing in fails.

For other calls, `askAuth` turns what Better Auth refuses into an error with a
type, and `useFailure` into words.

## What went wrong

`useFailure` says in the reader's language what went wrong and what helps. The
words for what every call can meet are in here. A feature has its own for the
rest, and does not compile while an error has none:

```tsx
const refusals = Match.typeTags<NameTaken | Full, string>()({
  Full: () => t("project.full"),
  NameTaken: ({ name }) => t("project.nameTaken", { name }),
});

function useRename() {
  const { action, change } = useChange();
  return {
    // For the `state` of a `StudioActionButton`.
    action,
    // In "promiseExit" mode. A toast says what went wrong.
    rename: (name: string) =>
      change(() => rename({ payload: { name } }), refusals),
  };
}
```

Where the words belong on the page and not in a toast, `useTask` gives a `Task`:
`Idle`, `Running`, `Done`, or `Failed` with `why`.

`<FailureText cause={…} own={refusals} />` stands in place of what could not be
read. A feature without errors of its own gives `nothingOwn`.

## Calls that need someone

The contract says who may call, and Effect hands the handler who did:

```ts
export const group = RpcGroup.make(Rpc.make("listSorties", { success }))
  .middleware(SignedIn)
  .add(Rpc.make("getPlan", { success }).middleware(Visited));

export const handlersLayer = group.toLayer({
  listSorties: () => Effect.flatMap(CurrentUser, ({ id }) => sortiesOf(id)),
  getPlan: () => Effect.flatMap(Visitor, (visitor) => planFor(visitor?.id)),
});
```

`SignedIn` refuses with `NotSignedIn`, also when the session can't be read.
`Visited` lets anyone through, with `null` for who is not signed in.

## News

An app tells the people who use it what changed and what is coming, at
`/whats-new`. `AppHeader` leads to it and to the guide, after the pages of an
app. On a phone both are behind the name of the app, as the tabs hold only what
people open often.

```tsx
<WhatsNew changes={changes} plans={plans} />
```

The changes are in `src/i18n/whats-new.ts` of the app, and end with those of
`./whats-new/everywhere`, which every app has. The plans are in
`src/i18n/roadmap.ts`, and end with `./whats-new/plan-everywhere`. `changeFaults`
and `planFaults`, from `./whats-new/faults`, are what the tests beside them ask.
All are part of the build, so a version never tells of what it does not have.
How to write one is in `.agents/skills/whats-new/SKILL.md`.

### Talking with the studio

On the same page, `WhatsNew` links to the studio's server on Discord, and says
where to write in private. The invitation is `studioDiscord` of
`packages/design`.

## The legal pages

The terms, the privacy page and the legal notice are here once for all apps, in
`src/legal/texts`, one file for each language. An app shows them at
`/legal/terms`, `/legal/privacy` and `/legal/notice`, so nobody leaves it to
read them.

```ts
// vite.config.ts
plugins: [studioApp({ app: "fade" }), legalTexts()];

```

```ts
// src/routes/legal/$page.tsx
export const Route = createFileRoute("/legal/$page")({
  loader: ({ params }) => openLegalPage(params.page),
  head: ({ loaderData }) => legalHead(loaderData, "Fade"),
  component: Legal,
});
```

```tsx
<LegalPage {...found} />
```

- `legalTexts` is in `./legal/vite`, `openLegalPage` and `legalHead` in
  `./legal/route`, and `LegalPage` in `./legal/page`.
- `ownLegalPath` of `packages/design` writes the address. An app without these
  pages leads to the studio's site with `legalAddress`.
- Search engines find them on the studio's site alone, which has an address for
  each language.
- Its browser tests are `testLegalPages` of `packages/config`.
- An app shows a changed text once it is published again.

## Limits on the APIs

Nobody can ask an app too often. There are two limits, and an app declares
neither by itself:

- **Signing in** — Better Auth counts what it answers, below `/api/auth`, by
  address, in the table `rate_limits`. `signInLimits` in `src/auth/server.ts` has
  the rules: 100 a minute for each path, and 3 in 10 seconds for signing in
- **All other APIs** — `limitApi` stands in front of each app, in its
  `src/server.ts`, and counts every address with `/api` or `/rpc` in it. So a new
  route has a limit without a line of its own. Someone who is signed in, or an app
  that asks for them, has 600 calls a minute, and anyone else 200 for each
  address

```ts
export default {
  fetch: (request) => limitApi(limit, request, () => start.fetch(request)),
} satisfies ExportedHandler<Env>;
```

`askers` says how an app knows who asks: `bySession` reads the cookie that Better
Auth signed, without the database, and `byToken` the token of another app. What
can't be checked counts by address, or making up a cookie would be a way around.

Whoever asks too often gets a 429. `Retry-After` says in how many seconds to try
again. Cloudflare counts in each of its places apart, and roughly: these limits
stop bursts. What a plan allows is counted in `packages/flags`.

A new app copies `ratelimits` from the `wrangler.jsonc` of another one, with the
same `namespace_id`: each app is counted apart all the same. `vite dev` has no
address, and no limit on signing in, or tests could not make people.

## One header

```tsx
<AppHeader
  accountsSite={ACCOUNTS_SITE}
  app="reiya"
  home={{ href: "/", active: pathname === "/" }}
  links={pages}
/>
```

`AppHeader` puts the bell, the settings and the user in the corner, in the same
place in every app and on every page. They are there for who is not signed in
too: the bell then says what it is for. An app gives only its pages, each with
an icon, and its own keys (`center`, `actions`). A page never draws a header of
its own.

## Telling people something

One bell shows the news of every app. Accounts keeps it. `AppHeader` has the
bell, and `<AppSettings app="fade" accountsSite={ACCOUNTS_SITE} />` a switch for
each app.

An app that has something to tell adds itself to `newsApps` in
`packages/accounts-sdk/src/news.ts`, which gives it a switch in the settings of
every app. Its server then says whom to tell, by their ids in the app:

```ts
const tell = newsTeller({
  accounts: { accountsSite, clientId: "sorties", clientSecret },
  connect: createD1Database,
  table: accounts,
  waitUntil,
});

tell(userIds, {
  words: newsWords((language) => ({
    title: wordIn(language, "news.date"),
    body: title,
  })),
  path: "/sorties/12",
  key: "status/12",
  replaces: true,
});
```

- `newsWords` writes it in every language, as only the reader's page knows
  which one is theirs. It cuts what is too long.
- `key` is what it is about. With `replaces`, news with the same key takes the
  place of the last. Without, it is told once.
- It goes on behind the answer, tries three times and never fails. Don't use it
  for what people can't do without.
- Accounts leaves out who does not use the app, and who turned it off.
- Accounts also shows it on the devices where someone turned that on, with no app
  open, and by email to who asked for that. An app has nothing to do for either.
- The list is kept on the device, so the bell opens without a connection. What is
  read or turned off then is sent later, as other changes are.

## Sending files with a link

An app makes the link in a window of its own, and nobody goes to Transfert. Its
server asks Transfert for the link, in the name of who allowed it. The page puts
the files behind it:

```ts
const link = yield * putFiles({ store }, open, files, read, report);
```

- A file is a name and an Effect that gives its contents. They are asked for one
  at a time, and nothing is asked of Transfert when a link can't hold them.
- `read` keeps the contents between two tries, so that trying again is short.
  What arrived already doesn't go again.
- What goes wrong keeps its type up to the page. `failureWords` has words for
  each error in `./sending/failures`, and one without words does not compile.

Fade does all of it in `apps/fade/src/lib/transfert`.

| Entry                        | Gives                                         |
| ---------------------------- | --------------------------------------------- |
| `./sending/files`            | `putFiles`, and the steps to show             |
| `./sending/store-file`       | how one file gets to Transfert                |
| `./sending/link-fields`      | the name, end, password and message of a link |
| `./sending/link-ready`       | the link that was made, to copy or show       |
| `./sending/recipients-field` | whom it is sent to                            |
| `./sending/failures`         | the errors, and `failureWords`                |

## Planning a sortie

Any app can plan one in a window of its own, without sending anyone to Sorties:

```tsx
<PlanSortie app="Reiya" about={slug} title={name} onPlanned={setPlanned} />
```

- The app `uses` the access `sorties-plan`, answers `/rpc/plans` with
  `answerPlanning`, and has a page `/plan` that shows `Allowed` with
  `planningPermission`.
- The app takes `planningWords`, `accessWords` and `sendingWords` into its own.
- `about` is a thing that the app answers a card for. Sorties takes the days and
  the place from it.
- `SortiePlanned` then shows the link, to copy or share.

| Entry                       | Gives                                          |
| --------------------------- | ---------------------------------------------- |
| `./planning`                | the permission, and what the window asks       |
| `./planning/plan-sortie`    | `PlanSortie`: the form, or what it takes       |
| `./planning/sortie-planned` | `SortiePlanned`: the link at the end           |
| `./planning/server`         | `answerPlanning`: for `/rpc/plans` of the app  |
| `./testings/planning`       | `FakePlanning`: Sorties, for browser tests     |

## Calls from pages and loaders

```ts
const send = createIsomorphicFn()
  .server((): typeof fetch => async (input, init) => {
    const { handleRpc } = await import("./server");
    return handleRpc(new Request(input, init));
  })
  .client((): typeof fetch => (input, init) => fetch(input, init));

export const { Client, run } = studioRpc("reiya/Rpc", group, send);
```

- `Client` makes atoms, and `run((client) => client("getCategories", undefined))`
  is for loaders.
- `send` is written in the app, or its server would end up in the browser.
- On the server a call has no cookies. A loader that needs to know who is
  asking reads the request with `identity.userOf`, as `src/lib/signed-in.ts` of
  Sorties does. Never read the request inside an Effect there: Effect may run
  two requests in one turn, and mix up whose it is.
- An app writes `import.meta.env.VITE_SITE` itself, because Vite replaces it
  where it stands.
