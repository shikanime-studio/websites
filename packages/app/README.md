# @shikanime-studio/app

How an app of the studio is wired, once its look comes from
[`design`](../design). For the apps on TanStack Start.

| Entry              | Gives                                                                        |
| ------------------ | ---------------------------------------------------------------------------- |
| `./site`           | `siteOf`: where an app lives, in development and deployed                    |
| `./auth`           | `studioAuth`, `authWords`, `accountsSignIn`, `accountsLinking`, `testSignIn` |
| `./auth-words`     | `refusalOf`: what to tell someone whose request was refused                  |
| `./sign-in-failed` | `SignInFailed`: the page of a sign-in that failed or was called off          |
| `./rpc-server`     | `answerRpc`: answers a call with the app's handlers                          |
| `./rpc-client`     | `rpcProtocol`: how the app's pages make that call                            |
| `./head`           | `studioHead`: title, description and styles of every page                    |
| `./root`           | `StudioDocument` and `StudioRoot`: the page, its look, words and links       |
| `./styles.css`     | lets Tailwind find the class names of this package                           |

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
    <StudioRoot catalogs={catalogs}>
      <Outlet />
    </StudioRoot>
  ),
  shellComponent: StudioDocument,
});
```

An app that opens from the home screen of a phone gives `StudioDocument` its
`installAs`, and brings the files that `StudioHead` of the design package names.

## Signing in

```ts
betterAuth({
  ...studioAuth({ db, schema, secret: env.BETTER_AUTH_SECRET, site: SITE }),
  account: { accountLinking: accountsLinking },
  plugins: [
    authWords(),
    accountsSignIn({
      accountsSite: ACCOUNTS_SITE,
      clientId: "reiya",
      clientSecret: env.ACCOUNTS_CLIENT_SECRET,
    }),
  ],
});
```

- `authWords` is Better Auth's own `i18n` plugin, for the languages of
  [`design`](../design). It answers in the language chosen with the switch of
  the header, else in the one the browser asks for, else in English.
- Better Auth's client never throws: look at the `error` it gives back, and show
  `refusalOf(error, "the app's own words")`. A message that the plugin did not
  translate is in English, so the app's own words take its place.
- An app has the route `/sign-in-failed`, with `SignInFailed` as its page.
  `studioAuth` sends failed sign-ins there: Better Auth's own page is in English.
- `testSignIn` lets browser tests make people with an address and a password.
  It is empty in every build.
- Secrets and the database stay in the app, which passes them in: only an app
  knows its own `cloudflare:workers` bindings.
- An app writes `import.meta.env.VITE_SITE` itself, because Vite replaces it
  where it stands.
