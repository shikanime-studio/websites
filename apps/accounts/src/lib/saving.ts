/** How far saving something typed has come. */
export type Saving =
  | { readonly _tag: "idle" }
  | { readonly _tag: "saving" }
  | { readonly _tag: "saved" }
  | { readonly _tag: "failed"; readonly why: string };
