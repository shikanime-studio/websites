import { Linter } from "eslint";
import { describe, expect, it } from "vitest";
import { react, reactRules } from "./react";

const linter = new Linter();
const refusedBy = (code: string) =>
  linter
    .verify(code, {
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { react: { rules: reactRules } },
      rules: Object.fromEntries(
        Object.keys(react).map((name) => [`react/${name}`, "error"]),
      ),
    })
    .map(({ ruleId, message }) => ruleId ?? message);

const inEffect = (body: string) => `useEffect(() => { ${body} })`;

/** What each rule refuses, and what is close to it and stays allowed. */
const cases: Record<keyof typeof react, { bad: string[]; good: string[] }> = {
  class: {
    bad: ["class A extends Component {}", "class A extends React.Component {}"],
    good: ["class A extends Error {}"],
  },
  key: {
    bad: [
      "a.map((b) => <b />)",
      "a.map((b) => { return <b /> })",
      "a.map((b) => b ? <b /> : null)",
      "a.map((b) => <>{b}</>)",
      "Array.from(a, (b) => <b />)",
      "[<b />]",
    ],
    good: [
      "a.map((b) => <b key={b} />)",
      "a.map((b) => <Fragment key={b}><i /></Fragment>)",
      "const A = () => <b />",
      "a.map((b) => ({ icon: <b /> }))",
    ],
  },
  "index-key": {
    bad: [
      "a.map((b, at) => <b key={at} />)",
      "a.map((b, at) => <b key={at.toString()} />)",
      "a.map((b, at) => <b key={'b' + String(at)} />)",
      "a.map((b, at) => c.map((d) => <b key={at + d} />))",
    ],
    good: [
      "a.map((b, at) => <b key={b.id} />)",
      "a.map((b, at) => <b key={names[at]} />)",
      "a.map((b, at) => <b key={nameOf(at)} />)",
    ],
  },
  "key-first": {
    bad: ["<b {...a} key={c} />"],
    good: ["<b key={c} {...a} />"],
  },
  "component-inside": {
    bad: [
      "function A() { const B = () => <b />; return <B /> }",
      "function useA() { useB(); function B() { return <b /> } }",
    ],
    good: [
      "const B = () => <b />; function A() { return <B /> }",
      "function A() { const draw = () => <b />; return draw() }",
    ],
  },
  "lazy-inside": {
    bad: ["function f() { return lazy(g) }"],
    good: ["const A = lazy(() => g())"],
  },
  "comment-text": {
    bad: ["<b>// Why.</b>", "<b>/* Why. */</b>"],
    good: ["<b>{/* Why. */}</b>", "<b>https://a.b</b>"],
  },
  older: {
    bad: [
      "import { forwardRef } from 'react'",
      "import { flushSync } from 'react-dom'",
      "React.useContext(a)",
    ],
    good: ["import { use } from 'react'", "import { render } from 'vitest'"],
  },
  provider: {
    bad: ["<AContext.Provider value={a} />"],
    good: ["<AContext value={a} />", "<Hotkeys.Provider />"],
  },
  "default-props": { bad: ["A.defaultProps = {}"], good: ["a.propTypes = {}"] },
  "text-ref": { bad: ['<b ref="a" />'], good: ["<b ref={a} />"] },
  "import-all": {
    bad: ["import React from 'react'"],
    good: ["import * as React from 'react'", "import a from 'react-a'"],
  },
  "hook-name": {
    bad: ["function useA() { return 1 }", "const useA = () => b()"],
    good: ["function useA() { return useB() }", "const useA = () => use(b)"],
  },
  "lazy-state": {
    bad: [
      "const [a, setA] = useState(b())",
      "const [a, setA] = useState(new Map())",
    ],
    good: [
      "const [a, setA] = useState(() => b())",
      "const [a, setA] = useState(useB())",
    ],
  },
  "setter-name": {
    bad: ["const [a, putA] = useState(1)"],
    good: ["const [a, setA] = useState(1)", "const [a] = useState(1)"],
  },
  "context-name": {
    bad: ["const A = createContext(null)"],
    good: ["const AContext = createContext(null)"],
  },
  "ref-name": {
    bad: ["const box = useRef(null)"],
    good: ["const boxRef = useRef(null)", "const ref = useRef(null)"],
  },
  html: {
    bad: ["<b dangerouslySetInnerHTML={a} />"],
    good: ["<b>{a}</b>"],
  },
  "script-address": {
    bad: ['<a href="javascript:a()" />'],
    good: ['<a href="/javascript" />'],
  },
  sandbox: {
    bad: ['<iframe sandbox="allow-scripts allow-same-origin" />'],
    good: ['<iframe sandbox="allow-scripts" />'],
  },
  "empty-element": { bad: ["<br>a</br>"], good: ["<br />", "<b>a</b>"] },
  "left-listener": {
    bad: [inEffect("a.addEventListener('b', c)")],
    good: [
      inEffect(
        "a.addEventListener('b', c); return () => a.removeEventListener('b', c)",
      ),
      inEffect("a.addEventListener('b', c, { signal })"),
      "a.addEventListener('b', c)",
    ],
  },
  "left-interval": {
    bad: [inEffect("setInterval(a, 1)")],
    good: [
      inEffect("const b = setInterval(a, 1); return () => clearInterval(b)"),
    ],
  },
  "left-timeout": {
    bad: [inEffect("setTimeout(a, 1)")],
    good: [
      inEffect("const b = setTimeout(a, 1); return () => clearTimeout(b)"),
    ],
  },
  "left-observer": {
    bad: [inEffect("new ResizeObserver(a).observe(b)")],
    good: [
      inEffect("const b = new ResizeObserver(a); return () => b.disconnect()"),
    ],
  },
};

describe("the rules for React", () => {
  it.each(Object.entries(cases))("refuses %s", (name, { bad, good }) => {
    for (const code of bad)
      expect([code, refusedBy(code)]).toEqual([code, [`react/${name}`]]);
    for (const code of good)
      expect([code, refusedBy(code)]).toEqual([code, []]);
  });
});
