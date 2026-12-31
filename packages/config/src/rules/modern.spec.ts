import { Linter } from "eslint";
import { describe, expect, it } from "vitest";
import { modern, modernRules } from "./modern";

const linter = new Linter();
const refusedBy = (code: string) =>
  linter
    .verify(code, {
      plugins: { modern: { rules: modernRules } },
      rules: Object.fromEntries(
        Object.keys(modern).map((name) => [`modern/${name}`, "error"]),
      ),
    })
    .map(({ ruleId, message }) => ruleId ?? message);

/** What each rule refuses, and what is close to it and stays allowed. */
const cases: Record<keyof typeof modern, { bad: string[]; good: string[] }> = {
  at: {
    bad: ["a[a.length - 1]", "a.b[a.b.length - 1]", "x = a[a.length - 1]"],
    good: ["a[b.length - 1]", "a[a.length - 2]", "a[a.length - 1] = x"],
  },
  "from-map": {
    bad: ["[...a].map(f)"],
    good: ["[...a, b].map(f)", "[a].map(f)", "[...a].filter(f)"],
  },
  some: {
    bad: [
      "if (a.find(f)) b()",
      "!a.find(f)",
      "a.find(f) ? b : c",
      "a.find(f) !== undefined",
      "a.filter(f).length > 0",
    ],
    good: ["const b = a.find(f)", "a.some(f)", "a.filter(f).length > 1"],
  },
  "date-now": {
    bad: ["new Date().getTime()", "+new Date()", "Number(new Date())"],
    good: ["new Date(a).getTime()", "new Date()", "Date.now()"],
  },
  includes: {
    bad: ["a.indexOf(b) !== -1", "a.indexOf(b) >= 0", "a.indexOf(b) < 0"],
    good: ["a.indexOf(b)", "a.indexOf(b) === 0", "a.indexOf(b) > 0"],
  },
  nullish: {
    bad: ["a != null ? a : b", "a.b == null ? c : a.b"],
    good: ["a != null ? b : a", "a !== null ? a : b", "a ?? b"],
  },
  "nullish-assignment": {
    bad: ["if (a == null) a = b", "if (a.b == null) { a.b = c }"],
    good: ["if (a == null) b = c", "if (a == null) a = b; else c()", "a ??= b"],
  },
  "regex-test": {
    bad: ["if (r.exec(a)) b()", "!a.match(/b/)"],
    good: ["const m = r.exec(a)", "r.test(a)", "!cache.match(request)"],
  },
  "static-regex": {
    bad: ["function f() { return /a+/ }", "() => new RegExp('a+')"],
    good: ["const r = /a+/", "(a) => new RegExp(a)"],
  },
  "timer-args": {
    bad: ["setTimeout(() => f(), 1)", "setTimeout(f.bind(null), 1)"],
    good: ["setTimeout(f, 1)", "setTimeout(() => a.f(), 1)"],
  },
  "can-parse": {
    bad: ["try { new URL(a) } catch { b() }"],
    good: ["try { b(new URL(a)) } catch { c() }", "URL.canParse(a)"],
  },
  "said-error": {
    bad: ["new Error()", "throw new TypeError()"],
    good: ["new Error('No room is left')", "new Failure()"],
  },
  "with-new": {
    bad: ["Array(3)", "Date()"],
    good: ["new Date()", "String(a)"],
  },
  "new-list": { bad: ["new Array(3)"], good: ["Array.from({ length: 3 })"] },
  "new-buffer": { bad: ["new Buffer(3)"], good: ["Buffer.alloc(3)"] },
  "own-kind": {
    bad: ["a instanceof Array", "a instanceof String"],
    good: ["a instanceof Error", "Array.isArray(a)"],
  },
  "text-content": { bad: ["a.innerText"], good: ["a.textContent"] },
  "node-module": {
    bad: ["import a from 'fs'", "import { b } from 'path/posix'"],
    good: ["import a from 'node:fs'", "import a from 'effect'"],
  },
  "number-functions": {
    bad: ["parseInt(a, 10)", "isNaN(a)", "a = NaN"],
    good: ["Number.parseInt(a, 10)", "Number.NaN", "({ NaN: 1 })"],
  },
  "starts-ends": {
    bad: ["/^a/.test(b)", "/a$/.test(b)", "/^@@/.test(b)"],
    good: ["/^a$/.test(b)", "/^a/i.test(b)", "/^a|b/.test(c)"],
  },
};

describe("the rules for older ways to write something", () => {
  it.each(Object.entries(cases))("refuses %s", (name, { bad, good }) => {
    for (const code of bad)
      expect([code, refusedBy(code)]).toEqual([code, [`modern/${name}`]]);
    for (const code of good)
      expect([code, refusedBy(code)]).toEqual([code, []]);
  });
});
