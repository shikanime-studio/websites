---
position: 3
---

# Change a secret

Secrets are in Git, encrypted with sops. Changing one is a commit like any
other.

## Before you begin

You need a key that may open the file. Only who, or what, needs a secret can
open it.

## Edit an encrypted file

1. In the repository, open the file:

   ```sh
   sops <file>
   ```

2. Change the value, and save. sops encrypts the file again.

3. Commit the file, and open a pull request.

> **Caution:** Never commit or print the decrypted text. A secret that was in
> clear somewhere has to be replaced, not only removed.

Where the files are is in
[Identity and secrets](../identity-secrets.md#secrets). The secrets of a web
app aren't in Git: see
[Set a secret](../../contributing/deploy-a-web-app.md#set-a-secret). What an app
needs while it is built can be, in `secrets` of `websites`.
