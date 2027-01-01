---
position: 6
---

# Identity and secrets

People, machines, services and agents each prove who they are in their own way,
and each secret opens only where it's needed.

## Who is asking

| Who                           | Is known by                                                    |
| ----------------------------- | -------------------------------------------------------------- |
| a person on a public app      | [Accounts](../products/identity-mesh.md)                       |
| a person on a private service | Authelia, after Tailscale let their device in                  |
| a machine or a service        | its Tailscale tag                                              |
| an agent                      | its own token, and its Tailscale tag                           |
| a GitHub Action               | a short-lived proof from GitHub, where the other side takes it |
| the author of a commit        | their signing key                                              |

```mermaid
flowchart LR
  D[Device] -->|1: may it connect?| TS[Tailscale]
  TS --> G[App's gateway]
  G -->|2: who is it?| AU[Authelia]
  AU --> LD[(lldap: people and groups)]
  G -->|3| APP[App]
```

**lldap** holds the people and groups. **Authelia** signs them in over OpenID
Connect, for the apps that support it and, at the gateway, for some that don't.

This is not the sign-in of the public apps. The two share nothing.

## Secrets

Secrets are in Git, encrypted with sops. Only the machine or cluster that needs
one can open it.

| Where             | Files                            | Opened by                       |
| ----------------- | -------------------------------- | ------------------------------- |
| a machine         | `secrets/*.enc.yaml`             | the machine, when it activates  |
| a cluster         | `*.enc.*` next to the app        | Flux, when it applies           |
| a web app         | not in Git                       | set at Cloudflare with `wrangler secret put` |
| the build of a web app | `secrets/<app>.enc.yaml` in `websites` | who deploys, when they [set it up](./guides/change-cloud-resources.md#change-the-builds-of-the-web-apps) |
| a person          | not in Git                       | Vaultwarden, the password manager |

To change one, see [Change a secret](./guides/change-a-secret.md).

## Signed commits

`main` takes only signed commits. The
[identities](https://github.com/shikanime-labs/machines/blob/main/docs/identities.md)
modules in machines give Git the right name and signing key for each repository.
