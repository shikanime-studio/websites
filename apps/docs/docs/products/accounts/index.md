---
sidebar_position: 15
sidebar_label: Accounts
---

# Accounts

Accounts is the one sign-in of the studio's apps. Each app asks it who you are,
so no app keeps your password or talks to Google to sign you in. Hikari still
offers Google as well.

Open it at [accounts.shikanime.studio](https://accounts.shikanime.studio).

## Sign in

Press the Google button on `/login`. When you come from another app, you are
sent back to it. The first time, Accounts asks whether that app may use your
account, and shows what it will read: your name, your picture, your email.

### With one tap

When you are signed out of an app, it shows a small prompt over its page. If you
are signed in to Accounts, tap "Continue as ..." and you are in, on the same
page. If not, Google offers the account of your browser, in Chrome and the like.
In Firefox and Safari, use the "Sign in" button the first time. The prompt says
what the app will read. Close it, and no app shows it for a week.

## Look after your account

| Page                 | What you can do                                           |
| -------------------- | --------------------------------------------------------- |
| `/settings`          | see your profile, and open the studio's other apps        |
| `/preferences`       | choose the language and the theme, signed in or not       |
| `/settings/profile`  | change your name                                          |
| `/settings/security` | see where you are signed in, and sign out everywhere else |
| `/settings/security` | see which apps use your account, and remove one           |

Two more pages are there for people with a role in the studio:

| Page               | Who          | What they can do                                     |
| ------------------ | ------------ | ---------------------------------------------------- |
| `/settings/apps`   | Developers   | register apps, and look after their own              |
| `/settings/apps`   | Admins       | look after the studio's apps, and switch off any app |
| `/settings/people` | Admins       | choose who is a user, a developer or an admin        |

To get a role, ask an admin.

**Profile** and **Security** are in the header, and at the foot of the screen on
a phone. The line under the header leads back from a page below them. In every
app, your name in the header opens your profile here.

Removing an app deletes its permission and its keys to your account. You may
stay signed in to that app until its own session ends.

## Language and theme

Accounts is in English, French and Japanese. It starts in the language your browser
asks for. Change it in
**Settings**, the key with the two sliders in the header, where the theme is
too: the other apps follow.

## Good to know

- Signing out of one app does not sign you out of the others.
- There is no password to choose. Google is the only way in.

Next: [how it is built](./architecture) and [how to work on it](./technical).
