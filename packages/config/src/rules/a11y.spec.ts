import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { a11y, a11yRules } from "./a11y";

const linter = new Linter();
const refusedBy = (code: string) =>
  linter
    .verify(code, {
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { a11y: { rules: a11yRules } },
      rules: Object.fromEntries(
        Object.keys(a11y).map((name) => [`a11y/${name}`, "error"]),
      ),
    })
    .map(({ ruleId, message }) => ruleId?.replace("a11y/", "") ?? message);

/** What each rule refuses, and what is close to it and stays allowed. */
const cases: Record<keyof typeof a11y, { bad: string[]; good: string[] }> = {
  alt: {
    bad: [
      "<img />",
      "<img alt />",
      "<img alt={undefined} />",
      '<input type="image" />',
      "<object />",
    ],
    good: [
      '<img alt="" />',
      "<img alt={a} />",
      '<img aria-label="A cat" />',
      '<input type="text" />',
      "<object>A cat</object>",
      "<Image />",
    ],
  },
  "alt-words": {
    bad: ['<img alt="Photo of a cat" />'],
    good: ['<img alt="A cat" />', '<img alt="A photographer" />'],
  },
  "link-content": {
    bad: ['<a href="/a" />', '<a href="/a"> <i aria-hidden /> </a>'],
    good: [
      '<a href="/a">A</a>',
      '<a href="/a"><Icon /></a>',
      '<a href="/a" aria-label="A" />',
      "<a {...a} />",
    ],
  },
  "link-address": {
    bad: ["<a>A</a>", '<a href="#">A</a>', '<a href="javascript:a()">A</a>'],
    good: ['<a href="#a">A</a>', "<a href={a}>A</a>", "<a {...a}>A</a>"],
  },
  "heading-content": {
    bad: ["<h1 />", "<h2>{undefined}</h2>"],
    good: ["<h1>{a}</h1>", "<h2>A</h2>"],
  },
  "active-focus": {
    bad: ['<div aria-activedescendant="a" />'],
    good: [
      '<div aria-activedescendant="a" tabIndex={-1} />',
      '<input aria-activedescendant="a" />',
    ],
  },
  "aria-name": {
    bad: ['<div aria-labeledby="a" />', '<Card aria-foo="a" />'],
    good: ['<div aria-labelledby="a" />', '<div data-foo="a" />'],
  },
  "aria-unseen": {
    bad: ['<meta aria-label="a" />', '<title role="none" />'],
    good: ['<meta name="a" />'],
  },
  role: {
    bad: ['<div role="datepicker" />', '<Card role="foo" />'],
    good: ['<div role="note" />', "<div role={a} />", '<b role="doc-tip" />'],
  },
  "role-needs": {
    bad: ['<div role="switch" />', '<div role="heading">A</div>'],
    good: [
      '<div role="switch" aria-checked={a} />',
      '<input type="checkbox" role="switch" />',
      "<div role='switch' {...a} />",
    ],
  },
  "role-takes": {
    bad: ['<div role="note" aria-checked={a} />', "<ul aria-pressed={a} />"],
    good: [
      "<button aria-pressed={a} />",
      '<ul aria-label="A" />',
      '<div role="note" aria-checked={undefined} />',
    ],
  },
  "role-again": {
    bad: ['<button role="button" />', '<ul role="list" />'],
    good: ['<nav role="navigation" />', '<ul role="tablist" />'],
  },
  "role-change": {
    bad: ['<button role="note" />', '<h1 role="button">A</h1>'],
    good: ['<button role="tab" />', '<li role="tab" />', '<b role="tab" />'],
  },
  autocomplete: {
    bad: ['<input autoComplete="mail" />'],
    good: [
      '<input autoComplete="email" />',
      '<input autoComplete="section-a shipping street-address" />',
      "<input autoComplete={a} />",
    ],
  },
  "press-keys": {
    bad: ['<div role="button" tabIndex={0} onClick={a} />'],
    good: [
      "<button onClick={a} />",
      "<div aria-hidden onClick={a} />",
      "<Card onClick={a} />",
    ],
  },
  "press-role": {
    bad: ["<div onKeyDown={a} />", "<span onMouseDown={a} />"],
    good: ["<div role={b} onKeyDown={a} />", "<div onKeyDown={null} />"],
  },
  "press-plain": {
    bad: ["<li onMouseDown={a} />", '<div role="note" onKeyDown={a} />'],
    good: ["<li onMouseEnter={a} />", "<dialog onKeyDown={a} />"],
  },
  "press-focus": {
    bad: ['<div role="button" onKeyDown={a} />'],
    good: [
      '<div role="button" tabIndex={0} onKeyDown={a} />',
      '<div role="toolbar" onKeyDown={a} />',
    ],
  },
  "hover-focus": {
    bad: ["<div onMouseOver={a} />", "<div onMouseOut={a} onFocus={a} />"],
    good: ["<div onMouseOver={a} onFocus={a} />"],
  },
  "plain-tabindex": {
    bad: ["<div tabIndex={0} />", '<li tabIndex="0" />'],
    good: [
      "<div tabIndex={-1} />",
      '<div role="tabpanel" tabIndex={0} />',
      "<button tabIndex={0} />",
      "<div tabIndex={a} />",
    ],
  },
  "tabindex-order": {
    bad: ["<button tabIndex={2} />"],
    good: ["<button tabIndex={0} />", "<button tabIndex={a} />"],
  },
  language: {
    bad: ["<html />", '<html lang="" />'],
    good: ["<html lang={a} />"],
  },
  "frame-title": {
    bad: ["<iframe />"],
    good: ['<iframe title="A" />', "<iframe {...a} />"],
  },
  label: {
    bad: [
      "<label>A</label>",
      '<label htmlFor="a" />',
      "<label><input /></label>",
    ],
    good: [
      '<label htmlFor="a">A</label>',
      "<label>A <input /></label>",
      "<label><span>A</span><i><select /></i></label>",
    ],
  },
  captions: {
    bad: ["<video />", '<audio><track kind="chapters" /></audio>'],
    good: ["<video muted />", '<video><track kind="captions" /></video>'],
  },
  "access-key": { bad: ['<button accessKey="a" />'], good: ["<button />"] },
  autofocus: {
    bad: ["<input autoFocus />"],
    good: ["<input autoFocus={false} />"],
  },
  moving: { bad: ["<marquee />"], good: ["<b />"] },
  scope: {
    bad: ['<td scope="col" />'],
    good: ['<th scope="col" />', '<Search scope="all" />'],
  },
};

describe("the rules for who can't see the page, or has no mouse", () => {
  it.each(Object.entries(cases))("refuses %s", (name, { bad, good }) => {
    for (const code of bad)
      expect([code, refusedBy(code)]).toEqual([code, [name]]);
    for (const code of good)
      expect([code, refusedBy(code)]).toEqual([code, []]);
  });

  it("has nothing against a button, whatever it listens to", async () => {
    const listeners = fc.subarray([
      "onClick",
      "onKeyDown",
      "onKeyUp",
      "onMouseDown",
      "onMouseUp",
      "onFocus",
    ]);
    const words = fc.stringMatching(/^[A-Z][a-z]{1,8}$/);
    await fc.assert(
      fc.property(listeners, words, (all, label) => {
        const props = all.map((name) => `${name}={a}`).join(" ");
        expect(refusedBy(`<button ${props}>${label}</button>`)).toEqual([]);
      }),
    );
  });
});
