---
position: 13
group: Make a photo better
---

# Ask for an edit

Say what you want, such as "warmer, with softer shadows", and Fade does it for
you. This is the assistant of Fade, and you talk with it in a chat. It needs a
model, and there are two ways to have one:

- **The model of your browser** runs on your own device, so your words and
  photos are not sent anywhere. Chrome has one, on a computer that is powerful
  enough.
- **An account at OpenRouter or Hugging Face** lets you choose among many
  models, some of them free, in any browser where Fade [can edit
  photos](./index.md#supported-browsers). You sign in, and there is nothing to
  copy.

You can have both, and choose which model answers from one list. Without any,
the field is gray and says **Not set up**. Press that to see why, or **Set up in
the settings** to get a model.

## Get the model of the browser

The first time, Chrome has to download the model. It takes several gigabytes,
and Chrome wants 22 GB of free space for it. All websites share it, so other
sites may have had it downloaded already.

1. Open **Settings**, and go to **Assistant**.
2. Press **Download the model**, and wait until it is there.

## Sign in at a provider

A provider passes what you ask on to a model. These two are companies of their
own, not a part of us:

- [OpenRouter](https://openrouter.ai) has hundreds of models of many companies.
- [Hugging Face](https://huggingface.co) has open models. You pay for them, and only its
  paid plan comes with a small credit each month.

1. Open **Settings**, and go to **Assistant**.
2. Press **Sign in** beside **OpenRouter** or **Hugging Face**. A small window
   opens, or a new tab on a phone.
3. Sign in there, or make an account, and allow the access. At OpenRouter you
   can set a limit to what may be spent.
4. The window closes by itself. If it stays open, it says what to do.
5. Go back to your photo, and open the tab **Ask** beside **Versions**. On a
   phone, **Ask for an edit** is in the bar at the top.

With OpenRouter, Fade starts with the **Free Models Router**, which uses models
that cost nothing. OpenRouter lets you ask it 50 times a day without credit, and
one edit can take up to twelve of those.

What you write, the images that you add, and your edits go to the provider, and
from there to the company that runs the model. Your photos and their names go
there only [once you allow it](#let-it-see-your-photos). If a free model of
OpenRouter does not answer, look at the [privacy
settings](https://openrouter.ai/settings/privacy) there: some free models want
to learn from what they are sent, and are left out unless you allow it.

To make this browser forget the access, open **Settings**, go to **Assistant**,
and press **Sign out**. To end it everywhere, remove it at the provider too,
with the link below the button.

### How safe it is

What the provider gives Fade stays on this device. It is not synced, and not
sent to us. Fade keeps it encrypted, and opens it only to ask the provider.

Someone who uses this browser with your login can still ask with your account.
So can harmful software on the computer. That is why a spending limit at the
provider is a good idea, and **Sign out** on a computer that you share.

An earlier Fade took keys for Claude and Gemini that you pasted. It no longer
does, and erased them from this browser. They still work at
[Anthropic](https://platform.claude.com/settings/keys) and
[Google](https://aistudio.google.com/apikey): delete them there if you use them
nowhere else.

## Choose the model

Press **Use another model** at the top of the chat, or open **Settings** and go
to **Assistant**. The list under **Model** has the model of your browser, and those
of each provider that you are signed in at. The one that you choose answers from
then on.

Fade gets the list from the provider, so a new model is there as soon as the
provider has it. Models that can't move sliders are left out. The small ones
cost the least. Choose a larger one if it misunderstands you.

## Ask

1. Type what you want in the field, and press Enter.
2. Look at what the assistant says and does, such as **Light: Exposure 0.30**.
   Press that to go to the slider and change it further.
3. Press **Undo** below an answer to take back all that it changed.

Go on with "a bit less" or "but keep the colors": the assistant remembers the
chat, also when you open another photo. Press **New chat** to begin without what
was said. Your edits stay. When a chat gets long, a model at a provider sums it
up for itself, so that you don't pay for all of it each time. The chat is not
kept when you close Fade.

Press the square to stop it. If you move a slider yourself while it works on that
photo, it stops too, and your change stays.

Each of its edits is also a version in **Versions**, named after **Assistant**.
**Undo** is gray once you have edited the photo further. Go back to an earlier
version in **Versions** instead.

## Add images

Show what you mean with up to four images, such as a photo whose colors you like.
Press **Add images**, paste them in the field, or drop them on the chat. The
assistant gets small copies, without the place and the camera that your files may
name.

The button is gray when the model can't look at images. [Choose another
one](#choose-the-model) then.

## Let it remember something

Write what it should know every time, such as "remember that I like warm skin".
It answers with **Noted**, and knows it in each new chat.

Open **Settings** and go to **Assistant** to read what it remembers, and to delete
what is wrong. The notes stay in this browser. Whichever model answers is told
them, so with an account at a provider they go there too. Write nothing that it
should not know.

## Give it skills

A skill is a set of instructions that the assistant reads when it fits what you
ask. Fade comes with four: retouching a portrait, matching several photos, the
look of film, and black and white. Just ask, such as "make this look like film",
and the chat shows **Skill** when it reads one.

To add your own, open **Settings**, go to **Assistant**, and press **Write a
skill**:

1. Give it a name.
2. Say when to use it, such as "For photos of cosplayers at a convention". This
   is how the assistant finds it.
3. Say what to do, step by step, in any language.

Press **Add a file** for a skill that someone else wrote, as a file `SKILL.md`.
Other assistants use the [same kind of file](https://agentskills.io). Fade takes
the text, and no scripts. Only add files from people whom you trust, as the
assistant does what they say.

The model of the browser has too little room for skills. New notes and skills are
known from the next chat on.

## Let it see your photos

The model of your browser can look at the photo on screen, if it knows how to
look at images. Nothing leaves your device for that.

A model at a provider asks you first, in the chat. Press **Allow**, and previews
and names of the photos that it looks at go to that provider, now and later.
Press **Not now**, and it goes on without seeing them. To take it back, open
**Settings**, go to **Assistant**, and switch off **OpenRouter may see your
photos** or that of Hugging Face.

## What it can do

It depends on the model:

- **The model of your browser** moves the sliders of the photo on screen. It
  leaves out tools with many sliders, such as curves and color wheels.
- **A model at a provider** can do what [other
  assistants](./assistant.md) can do in Fade: edit a part of a photo with a
  mask, copy edits to more photos, go back to a version, and export. Before it
  saves a file, Fade asks you.

It can misunderstand you, the small model of the browser above all. That is what
**Undo** is for.

## What's next

- [Connect Claude or another app](./assistant.md) to Fade.
- [How asking
  works](https://docs.shikanime.studio/products/fade/architecture/#asking-for-an-edit),
  for developers
