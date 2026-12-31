/**
 * What HTML and WAI-ARIA say about elements and roles, as far as the rules for
 * accessibility need it. See https://www.w3.org/TR/wai-aria-1.2/.
 */

const words = (...lists: string[]): ReadonlySet<string> =>
  new Set(lists.join(" ").split(" "));

const cells = "columnheader gridcell rowheader";
const checks = "checkbox menuitemcheckbox menuitemradio radio switch";
const fields = "combobox searchbox slider spinbutton textbox";
const groups = "grid listbox menu menubar radiogroup tablist tree treegrid";
const items = "menuitem option row tab treeitem";
const ranges = "meter progressbar scrollbar separator slider spinbutton";

/** Roles that someone does something with. */
export const interactiveRoles = words(
  ...[cells, checks, fields, groups, items],
  "button link progressbar scrollbar toolbar",
  "doc-backlink doc-biblioref doc-glossref doc-noteref",
);

/** Roles that only say what something is. A toolbar is of both kinds. */
const plainRoles = words(
  "alert alertdialog application article banner blockquote caption cell code",
  "complementary contentinfo definition deletion dialog directory document",
  "emphasis feed figure form generic group heading img insertion list listitem",
  "log main mark marquee math meter navigation none note paragraph",
  "presentation region rowgroup search separator status strong subscript",
  "superscript table tabpanel term time timer toolbar tooltip",
);

/** The roles of books and drawings, which have specifications of their own. */
const furtherRole = /^(?:doc|graphics)-[a-z]+$/;
export const isPlainRole = (role: string) =>
  plainRoles.has(role) ||
  (furtherRole.test(role) && !interactiveRoles.has(role));
export const isRole = (role: string) =>
  interactiveRoles.has(role) || plainRoles.has(role) || furtherRole.test(role);

/** Elements that someone does something with. A link is one with an address. */
export const interactiveElements = words(
  "audio button canvas datalist embed input option select summary td textarea",
  "th tr video",
);

/** Elements that only say what something is. */
export const plainElements = words(
  "abbr address article aside blockquote br caption code dd del details dfn",
  "dialog dl dt em fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6",
  "hr html iframe img ins label legend li main mark menu meter nav ol optgroup",
  "output p pre progress ruby strong sub sup table tbody tfoot thead time ul",
);

/** Elements that say nothing, until they have a role. */
export const silentElements = words(
  "a area b bdi bdo body cite col colgroup data div header hgroup i kbd map",
  "object picture q rp rt s samp section small span u var wbr",
);

/** Elements that nobody meets on the page, so nothing is said about them. */
export const unseenElements = words(
  "base col colgroup head html link meta noscript picture script source style",
  "title track",
);

/** The role that an element has by itself. */
export const ownRoles: Readonly<Record<string, string>> = {
  article: "article",
  aside: "complementary",
  body: "document",
  button: "button",
  datalist: "listbox",
  details: "group",
  dialog: "dialog",
  form: "form",
  ...{ h1: "heading", h2: "heading", h3: "heading" },
  ...{ h4: "heading", h5: "heading", h6: "heading" },
  hr: "separator",
  li: "listitem",
  meter: "progressbar",
  nav: "navigation",
  ol: "list",
  option: "option",
  output: "status",
  progress: "progressbar",
  section: "region",
  select: "listbox",
  ...{ tbody: "rowgroup", tfoot: "rowgroup", thead: "rowgroup" },
  textarea: "textbox",
  ul: "list",
};

/** The role of an `<input>`, by its type. The others are a `textbox`. */
export const inputRoles: Readonly<Record<string, string>> = {
  ...{ button: "button", image: "button", reset: "button", submit: "button" },
  checkbox: "checkbox",
  radio: "radio",
  range: "slider",
};

/** What a role is nothing without. */
export const neededByRole: Readonly<Record<string, readonly string[]>> = {
  checkbox: ["aria-checked"],
  combobox: ["aria-controls", "aria-expanded"],
  heading: ["aria-level"],
  menuitemcheckbox: ["aria-checked"],
  menuitemradio: ["aria-checked"],
  meter: ["aria-valuenow"],
  option: ["aria-selected"],
  radio: ["aria-checked"],
  scrollbar: ["aria-controls", "aria-valuenow"],
  slider: ["aria-valuenow"],
  switch: ["aria-checked"],
  treeitem: ["aria-selected"],
};

const everyRole = words(
  "aria-atomic aria-braillelabel aria-brailleroledescription aria-busy",
  "aria-controls aria-current aria-describedby aria-description aria-details",
  "aria-dropeffect aria-flowto aria-grabbed aria-hidden aria-keyshortcuts",
  "aria-label aria-labelledby aria-live aria-owns aria-relevant",
  "aria-roledescription",
);

const known = `${checks} ${cells}`;
const edited = "combobox searchbox spinbutton textbox";

/** What only some roles have, and which. */
const byRole: Readonly<Record<string, ReadonlySet<string>>> = {
  "aria-activedescendant": words(
    groups,
    edited,
    "application group toolbar row",
  ),
  "aria-autocomplete": words("combobox searchbox textbox"),
  "aria-checked": words(checks, "option treeitem"),
  "aria-colcount": words("grid table treegrid"),
  "aria-colindex": words(cells, "cell row"),
  "aria-colspan": words(cells, "cell"),
  "aria-disabled": words(
    ...[known, fields, groups, items],
    "application button group link scrollbar separator toolbar",
  ),
  "aria-errormessage": words(
    ...[known, fields],
    "application listbox radiogroup tree treegrid",
  ),
  "aria-expanded": words(
    ...[cells, items],
    "application button checkbox combobox link listbox menuitemcheckbox",
    "menuitemradio switch",
  ),
  "aria-haspopup": words(
    cells,
    "application button combobox link menuitem menuitemcheckbox menuitemradio",
    "searchbox slider tab textbox treeitem",
  ),
  "aria-invalid": words(
    ...[known, fields],
    "application listbox radiogroup tree treegrid",
  ),
  "aria-level": words("heading listitem row tablist treeitem"),
  "aria-modal": words("alertdialog dialog"),
  "aria-multiline": words("searchbox textbox"),
  "aria-multiselectable": words("grid listbox tablist tree treegrid"),
  "aria-orientation": words(
    "listbox menu menubar radiogroup scrollbar separator slider tablist",
    "toolbar tree treegrid",
  ),
  "aria-placeholder": words("searchbox textbox"),
  "aria-posinset": words(
    items,
    "article listitem menuitemcheckbox menuitemradio radio",
  ),
  "aria-pressed": words("button"),
  "aria-readonly": words(
    ...[known, fields],
    "grid listbox radiogroup treegrid",
  ),
  "aria-required": words(
    ...[known, edited],
    "listbox radiogroup tree treegrid",
  ),
  "aria-rowcount": words("grid table treegrid"),
  "aria-rowindex": words(cells, "cell row"),
  "aria-rowspan": words(cells, "cell"),
  "aria-selected": words(cells, "option row tab treeitem"),
  "aria-setsize": words(
    items,
    "article listitem menuitemcheckbox menuitemradio radio",
  ),
  "aria-sort": words("columnheader rowheader"),
  "aria-valuemax": words(ranges),
  "aria-valuemin": words(ranges),
  "aria-valuenow": words(ranges),
  "aria-valuetext": words(ranges),
};

export const isAria = (name: string) => everyRole.has(name) || name in byRole;

/** Whether a role has it. What we have no list for has all. */
export function isAriaOf(name: string, role: string): boolean {
  if (role === "none") return name === "aria-hidden";
  return furtherRole.test(role) || (byRole[name]?.has(role) ?? true);
}

/** What a browser fills in, by the name that a field gives. */
export const filled = words(
  "additional-name address-level1 address-level2 address-level3",
  "address-level4 address-line1 address-line2 address-line3 bday bday-day",
  "bday-month bday-year cc-additional-name cc-csc cc-exp cc-exp-month",
  "cc-exp-year cc-family-name cc-given-name cc-name cc-number cc-type country",
  "country-name current-password email family-name given-name",
  "honorific-prefix honorific-suffix impp language name new-password nickname",
  "off on one-time-code organization organization-title photo postal-code sex",
  "street-address tel tel-area-code tel-country-code tel-extension tel-local",
  "tel-local-prefix tel-local-suffix tel-national transaction-amount",
  "transaction-currency url username webauthn",
);
