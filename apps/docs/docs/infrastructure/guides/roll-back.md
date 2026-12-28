---
sidebar_position: 6
---

# Roll back a change

Revert the commit, and merge. What runs follows Git, so it goes back too.

1. On the merged pull request, press **Revert**, or run:

   ```sh
   git revert <commit>
   ```

2. Open a pull request, and merge it.

3. See that the old version is back, once it had
   [time to arrive](../delivery.md).

| What             | Know that                                                                                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| a web app        | you can also choose an earlier version of the Worker at Cloudflare. Going back doesn't undo a [migration](../../contributing/deploy-a-web-app.md#change-a-database). Sorties and Transfert are [deployed by hand](../../contributing/deploy-a-web-app.md#deploy-by-hand) |
| a cluster        | data stays as it is. To get it back too, see [Restore data](./restore-data.md)                                                                                                                                                                                           |
| a machine        | one whose build failed is still on its last good version                                                                                                                                                                                                                 |
| a cloud resource | the revert has to be [applied by hand](./change-cloud-resources.md)                                                                                                                                                                                                      |
