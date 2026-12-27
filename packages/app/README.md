# @shikanime-studio/app

The foundation of every app on TanStack Start. An app declares what is its own,
and this package puts the rest around it:

- the look comes from Astryx, through [`design`](../design);
- the words come from Astryx's translations, through `design/i18n`;
- people come from Better Auth and the Accounts Center, through `./auth`;
- Effect holds it together: services say who is asking, atoms what is shown.

| Entry              | Gives                                                                           |
| ------------------ | ------------------------------------------------------------------------------- |
| `./site`           | `siteOf`: where an app lives, in development and deployed                       |
| `./auth/server`    | `studioAuth`: what Better Auth is told. `studioIdentity`: who is asking         |
| `./auth/session`   | `SignedIn`, `Visited`: what a call needs. `CurrentUser`, `Visitor`: who made it |
| `./auth-words`     | `refusalOf`: what to tell someone whose request was refused                     |
| `./sign-in-failed` | `SignInFailed`: the page of a sign-in that failed or was called off             |
| `./styles.css`     | lets Tailwind find the class names of this package                              |
| `./auth/client`    | `studioSession`, `useStudioUser`, `useSignOut`, `SessionMenu`, `SignInButton`   |
| `./one-tap`        | What the one-tap prompt of Accounts and an app tell each other                  |
| `./one-tap-prompt` | `OneTapPrompt`: signs in with one tap. `StudioRoot` shows it                    |
| `./rpc-server`     | `answerRpc`: answers a call with the app's handlers                             |
| `./rpc-client`     | `studioRpc`: how the app's pages and loaders make that call                     |
| `./head`           | `studioHead`: title, description and styles of every page                       |
| `./root`           | `StudioDocument`, `StudioRoot`: the page, its look, words, links and session    |
| `./kept`           | `copies`, `deviceFirst`, `isAway`: what was read stays on the device            |
| `./use-keep`       | `useKeep`: keeps what a loader read on the server                               |
| `./shell`          | `answerShell`: the page that opens at any address without a connection          |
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

## The device first

What an app reads from its server stays on the device. The next time it shows
that copy at once and asks the server behind it, so an app opens as fast without
a connection as with one. What the server says always wins:

| The server                 | The copy                       |
| -------------------------- | ------------------------------ |
| answers                    | is replaced                    |
| refuses (signed out, gone) | is erased, and the page says so |
| does not answer            | stays, and is what is shown    |

```ts
export const { Client, kept, runKept } = studioRpc("sorties/Rpc", group, send);

// A copy is read with the schema of the call, never trusted.
const sortieCopy = (token: string) =>
  copies.of(["getSortie", token], Sortie);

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
- Only reading works like this so far. A change still needs the server.
- `StudioRoot` says in a toast that the connection is gone.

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

The browser, in `src/lib/auth-client.ts`:

```ts
export const authClient = createAuthClient({ baseURL: SITE });
export const session = studioSession(authClient);
```

`StudioRoot` takes that `session`. Any page then has `useStudioUser()`, which is
`undefined` until it is known and always on the server, `<SessionMenu />` for
the header and `<SignInButton />`. They say so when signing in or out fails.

For other calls, Better Auth's client never throws when it is refused: look at
the `error` it gives back, and show `refusalOf(error, "the app's own words")`. A
message without a translation is in English, so the app's own words replace it.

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
