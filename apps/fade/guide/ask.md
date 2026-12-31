---
position: 13
group: Make a photo better
---

# Ask for an edit

Say what you want, such as "warmer, with softer shadows", and Fade moves the
sliders for you. This is the assistant of Fade. It needs a model, and there are
two ways to have one:

- **The model of your browser** runs on your own device, so your words and
  photos are not sent anywhere. Chrome has one, on a computer that is powerful
  enough.
- **An account at OpenRouter or Hugging Face** lets you choose among many
  models, some of them free, in any browser where Fade [can edit
  photos](./index.md#supported-browsers). You sign in, and there is nothing to
  copy.

You can have both, and choose which model answers from one list. Without any,
the field is gray and says why.

## Get the model of the browser

The first time, Chrome has to download the model. It takes several gigabytes,
and Chrome wants 22 GB of free space for it. All websites share it, so other
sites may have had it downloaded already.

1. Open a photo and open the tab **Ask** beside
   **Versions**. On a phone, **Ask for an edit** is in the bar at the top.
2. Press **Download the model**, and wait until the field appears.

## Sign in at a provider

A provider passes what you ask on to a model. These two are companies of their
own, not a part of us:

- [OpenRouter](https://openrouter.ai) has hundreds of models of many companies.
- [Hugging Face](https://huggingface.co) has open models. You pay for them, and only its
  paid plan comes with a small credit each month.

1. Open a photo and open the tab **Ask** beside
   **Versions**. On a phone, **Ask for an edit** is in the bar at the top.
2. Press **Sign in with OpenRouter** or **Sign in with Hugging Face**. A small
   window opens, or a new tab on a phone. Your photos stay open.
3. Sign in there, or make an account, and allow the access. At OpenRouter you
   can set a limit to what may be spent.
4. The window closes by itself, and you can ask right away. If it stays open, it
   says what to do.

With OpenRouter, Fade starts with the **Free Models Router**, which uses models
that cost nothing. OpenRouter lets you ask it 50 times a day without credit, and
one edit can take up to six of those.

What you write and where the sliders are goes to the provider, and from there to
the company that runs the model. The photo and its name are not sent. If a free
model of OpenRouter does not answer, look at the [privacy
settings](https://openrouter.ai/settings/privacy) there: some free models want
to learn from what you write, and are left out unless you allow it.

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

Press **Use another model** below the field, or open **Settings** and go to
**Assistant**. The list under **Model** has the model of your browser, and those
of each provider that you are signed in at. The one that you choose answers from
then on.

Fade gets the list from the provider, so a new model is there as soon as the
provider has it. Models that can't move sliders are left out. The small ones
cost the least. Choose a larger one if it misunderstands you.

## Ask

1. Type what you want in the field, and press Enter.
2. Look at what was changed next to the answer, such as **Light: Exposure
   0.30**. Press one to go to that slider and change it further.
3. Press **Undo** to take back all of it at once.

Go on from there with "a bit less" or "but keep the colors": the model remembers
what you asked of this photo just before.

Press the square to stop it. If you move a slider yourself while it works, it
stops too, and your change stays.

Each step is also a version in **Versions**, named after **Assistant**.

## What it can't do

- It can't see the photo. It only knows where the sliders are, so it can't judge
  whether a photo is too dark.
- It edits the whole photo, not a part of it. For that, [add a
  step](./edit-photos.md) yourself.
- It leaves out tools with many sliders, such as curves and color wheels.
- It can misunderstand you, the small model of the browser above all.
  That is what **Undo** is for.

## What's next

- [Connect Claude or another app](./assistant.md) that can see your photos.
- [How asking
  works](https://docs.shikanime.studio/products/fade/architecture/#asking-for-an-edit),
  for developers
