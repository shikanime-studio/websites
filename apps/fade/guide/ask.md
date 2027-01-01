---
position: 13
group: Make a photo better
---

# Ask for an edit

Say what you want, such as "warmer, with softer shadows", and Fade does it for
you. This is the assistant of Fade, and you talk with it in a chat. It needs a
model, and there are three ways to have one:

- **The model of your browser** runs on your own device, so your words and
  photos are not sent anywhere. Chrome has one, on a computer that is powerful
  enough.
- **An account at OpenRouter or Hugging Face** lets you choose among many
  models, some of them free, in any browser where Fade [can edit
  photos](./index.md#supported-browsers). You sign in, and there is nothing to
  copy.
- **Codex or Claude on your computer** can answer here too, if you have one of
  them. They use the account that you have there.

You can have all of them, and choose which model answers from one list. Without
any, the field is gray and says **Not set up**. Press that to see why, or **Set
up in the settings** to get a model.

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

## Use Codex or Claude on your computer

If you have [Codex](https://openai.com/codex/) or
[Claude Code](https://claude.com/claude-code) on your computer, they can edit
your photos from this chat. This doesn't work on a phone or a tablet.

1. Sign in to your account at the top right of Fade.
2. Open **Ask**, and copy the command under **Use Codex or Claude**. If you have
   a model already, press that name first.
3. Run the command in a terminal. It needs [Nix](https://nixos.org/download/).
   Leave the terminal open. The first time, a page opens: sign in, and press
   **Allow**.
4. Press **Connect**. The browser may ask whether Fade can reach other apps on
   this computer: allow it.

Without another model, the first of them that is installed answers. Otherwise
press **Use Codex** or **Use Claude**, or choose one later under **Model** in the
settings. To stop, press **Disconnect** there, beside **Assistants on this
computer**.

Codex uses your ChatGPT account, with the limits of your plan. The first time,
it opens a page to sign in. Claude needs an [API
key](https://platform.claude.com/settings/keys), which you pay for by use, as
Anthropic doesn't let other apps use a Claude plan. Set it as `ANTHROPIC_API_KEY`
in the terminal before you start the command. Fade never sees it. To use your
Claude plan, [ask in Claude's own app](./assistant.md) instead.

In Fade, they can't read your files or run anything on your computer. They only
have the tools of Fade. What you write goes to OpenAI or Anthropic, and your
photos only [once you allow it](#let-it-see-your-photos).

When you close the terminal, the chat turns gray and shows the command again. It
goes on when you run it. You can also choose another model in the meantime.

## Choose the model

Press **Use another model** at the top of the chat, or open **Settings** and go
to **Assistant**. The list under **Model** has the model of your browser, those
of each provider that you are signed in at, and Codex and Claude. The one that
you choose answers from then on.

To be sure that one never answers, turn it off in
[Modules](./modules.md#turn-modules-off), under the tag **Assistant**. When all
of them are off, the field is gray.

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
was said. Your edits stay. The chat is not kept when you close Fade.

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

The model of the browser has too little room for skills. A new skill is known
from the next chat on.

## Have it make what is missing

When no tool of Fade does what you ask, the assistant can make an effect for it.
Ask for the look, such as "give it wavy edges like an old mirror". It writes the
effect, tries it, and shows it in the chat on your photo:

1. Drag the line on the picture to compare the photo without it and with it.
2. Press **Keep** to have it on your photo and in your modules, or **Undo** to
   leave it.

Nothing is added before you press **Keep**. The effect runs sealed off, so it
can't reach your files, your accounts or the internet. In **Modules** it says
that the assistant made it, and there you can switch it off or delete it.

For something that you do often, ask for a panel: "make me two buttons that turn
the light warmer and cooler". The chat says what the panel may want to do. Once
you press **Keep**, it stands beside your photo. It
[waits for your yes](./modules.md#add-a-panel-of-your-own) before it sees or
changes one.

It can also make a tool for itself: "make a tool that makes every photo equally
bright". Press **Keep**, and the chat begins anew with it. From then on the
assistant uses it when you ask for that, and **Modules** has a switch for it.

The assistant can write a skill for you as well. Ask for it once a photo looks
right: "remember how we did this as a skill". You see what it wrote, and keep it
or not.

The model of the browser can't make anything new.

## Let it see your photos

The model of your browser can look at the photo on screen, if it knows how to
look at images. Nothing leaves your device for that.

A model at a provider asks you first, in the chat. So do Codex and Claude. Press
**Allow**, and previews and names of the photos that it looks at go to that
provider, now and later. Press **Not now**, and it goes on without seeing them.
To take it back, open **Settings**, go to **Assistant**, and switch off
**OpenRouter may see your photos**, or the same for Hugging Face, Codex or
Claude.

## What it can do

It depends on the model:

- **The model of your browser** moves the sliders of the photo on screen. It
  leaves out tools with many sliders, such as curves and color wheels.
- **A model at a provider, Codex or Claude** can do what [other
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
