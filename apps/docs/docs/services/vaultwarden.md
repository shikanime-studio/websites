---
position: 9
---

# Vaultwarden

[Vaultwarden](https://github.com/dani-garcia/vaultwarden) keeps people's
passwords. It speaks the language of Bitwarden, so the Bitwarden apps and browser
extensions work with it.

## At a glance

| About | In short |
| ----------- | -------------------------------------------------------------------------------------- |
| Used from   | the Bitwarden apps and extensions, or a browser                                        |
| Sign-in     | [Authelia](./foundation.md#sign-in), then the master password that opens the vault     |
| Data        | a PostgreSQL database, and a small volume for attachments                              |
| If it stops | the apps still show the passwords they have, but can't save new ones                   |
| Folder      | `vaultwarden`, `vaultwarden-postgres`                                                  |

## Good to know

- **The server can't read a vault.** The apps encrypt it on the device with the
  master password. If that is lost, nobody can open the vault.
- **Two copies run**, so an update or a stopped machine doesn't lock people out.
- **It's for people.** Services and machines have their
  [secrets](../infrastructure/identity-secrets.md#secrets) in Git, encrypted.
