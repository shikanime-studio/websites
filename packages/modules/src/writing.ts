/**
 * How to write a module, for a model that never saw one. The example is code
 * that runs: the specs start it.
 */

export const Example = `define({
  id: "warmcool",
  label: "Warm and cool",
  hint: "Two buttons for the color of the light",
  guide: "Set how much with the slider, then press a button.",
  needs: ["edit"],
  async start(fade) {
    const { amount = 0.3 } = await fade.kept();
    let now = amount;
    const set = (temperature) => fade.edit({ color: { temperature } });
    await fade.show([
      { text: "Sets the color of the light" },
      {
        slider: "Amount", min: 0, max: 1, value: now,
        move: (value) => { now = value; return fade.keep({ amount: now }); },
      },
      { button: "Warmer", needs: "edit", press: () => set(now) },
      { button: "Cooler", needs: "edit", press: () => set(-now) },
    ]);
  },
});`;

export const ModuleWriting = `A module is a panel beside the photo, with texts, buttons and sliders. It is
plain JavaScript: no TypeScript, no import, no page, no storage and no fetch. All
of its code is one call of \`define\`:

\`\`\`js
${Example}
\`\`\`

- \`id\`: letters and digits only. Send a module of yours again under the same id
  to change it.
- \`label\`: at most 40 signs. \`hint\`: what it is for, if the label doesn't say.
- \`guide\`: how to use it, in a few short paragraphs of plain text, one a line. The
  person reads it behind the question mark of the module. Always write one.
- \`needs\`: each thing that it may ask for. The person is asked the first time
  that it is used, so use it when they press a button, and not at the start.

What \`start\` is given. Each of these is a promise, which fails when the person
says no:

- \`show(parts)\`: what the panel has, from top to bottom. Call it again with all
  parts to change it. At most 60 parts: \`{ text }\`, \`{ button, press, needs }\`
  and \`{ slider, min, max, value, move }\`. \`needs\` of a button greys it out
  after a no.
- \`kept()\` and \`keep(object)\`: its own settings, for the next time. Needs
  nothing.
- \`look()\`, needs "look": the photo on screen as \`{ width, height, data }\`, with
  red, green, blue and alpha from 0 to 255 for each pixel. It is made smaller.
- \`know()\`, needs "know": \`{ name, takenAt, stars }\` of the photo on screen.
- \`edit(settings)\`, needs "edit": sets sliders of the photo on screen, such as
  \`{ light: { exposure: 0.5 } }\`. Use only tools and sliders that there are.

Call \`show\` as the first thing, before anything that takes time. Ask for as
little as it takes. It can't use the internet. Words in the panel are in the
language of the person.`;
