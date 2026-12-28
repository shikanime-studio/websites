---
sidebar_position: 4
---

# Manage roles

A role says what someone may do in Accounts. It gives no rights in the other
apps.

| Role        | May                                                                     |
| ----------- | ----------------------------------------------------------------------- |
| `user`      | look after their own account. Everyone starts here                      |
| `developer` | also register apps, and give a new secret to or switch off their own    |
| `admin`     | also do that for the studio's apps, switch off any app, and give roles  |

## Give someone a role

You need to be an admin. If you aren't, ask one.

1. Open [`/settings/people`](https://accounts.shikanime.studio/settings/people).
2. Find the person, and choose a role.

It works at once. You can't change your own role.

## Make the first admin

The page is closed until there's an admin, so the first one is made with a
script. The person signs in once, then you run this in `apps/accounts`:

```sh
node scripts/give-role.mjs --email someone@example.com --role admin --local
```

> **Caution:** Without `--local`, the script changes the live database.
