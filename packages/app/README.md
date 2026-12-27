# @shikanime-studio/app

How an app of the studio is wired, once its look comes from
[`design`](../design). For the apps on TanStack Start.

| Entry          | Gives                                                                  |
| -------------- | ---------------------------------------------------------------------- |
| `./site`       | `siteOf`: where an app lives, in development and deployed              |
| `./auth`       | `studioAuth`, `accountsSignIn`, `accountsLinking`, `testSignIn`        |
| `./rpc-server` | `answerRpc`: answers a call with the app's handlers                    |
| `./rpc-client` | `rpcProtocol`: how the app's pages make that call                      |
| `./head`       | `studioHead`: title, description and styles of every page              |
| `./root`       | `StudioDocument` and `StudioRoot`: the page, its look, words and links |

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
    accountsSignIn({
      accountsSite: ACCOUNTS_SITE,
      clientId: "reiya",
      clientSecret: env.ACCOUNTS_CLIENT_SECRET,
    }),
  ],
});
```

- `testSignIn` lets browser tests make people with an address and a password.
  It is empty in every build.
- Secrets and the database stay in the app, which passes them in: only an app
  knows its own `cloudflare:workers` bindings.
- An app writes `import.meta.env.VITE_SITE` itself, because Vite replaces it
  where it stands.
