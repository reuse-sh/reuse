/** One SVG element: its tag, attributes, and text or children. */
export type Mark = readonly [
  tag: string,
  attributes: Readonly<Record<string, string | number | undefined>>,
  content?: string | readonly Mark[],
];

const SVG = "http://www.w3.org/2000/svg";
const NUMBER = /-?\d*\.?\d+(?:e[-+]?\d+)?/g;
/** Attributes that hold geometry, so a change can travel instead of jump. */
const GEOMETRY = new Set(
  "x y x1 y1 x2 y2 cx cy r width height d opacity stroke-dasharray stroke-dashoffset".split(
    " ",
  ),
);

export const round = (value: number) => Math.round(value * 100) / 100;

/** Text made safe for HTML and SVG source. */
export const safe = (value: string) =>
  value.replace(/[&<>"]/g, (character) => `&#${character.charCodeAt(0)};`);

/** SVG source for marks, with every name and number safed. */
export function markup(marks: readonly Mark[]): string {
  return marks
    .map(([tag, attributes, content]) => {
      let source = `<${tag}`;
      for (const [name, value] of Object.entries(attributes))
        if (value !== undefined)
          source += ` ${name}="${safe(String(typeof value === "number" ? round(value) : value))}"`;
      return `${source}>${typeof content === "string" ? safe(content) : content ? markup(content) : ""}</${tag}>`;
    })
    .join("");
}

/** The attributes last written to an element, so an unchanged one costs no DOM read. */
const written = new WeakMap<Element, Map<string, string>>();

/** Makes the children of parent match the marks, reusing the elements already there. */
export function patch(parent: Element, marks: readonly Mark[]) {
  let index = 0;
  for (const [tag, attributes, content] of marks) {
    let node = parent.children[index];
    if (!node || node.localName !== tag || !written.has(node)) {
      const created = parent.ownerDocument.createElementNS(SVG, tag);
      written.set(created, new Map());
      if (node) node.replaceWith(created);
      else parent.append(created);
      node = created;
    }
    const known = written.get(node) as Map<string, string>;
    for (const name of known.keys())
      if (attributes[name] === undefined) {
        node.removeAttribute(name);
        known.delete(name);
      }
    for (const name in attributes) {
      const value = attributes[name];
      if (value === undefined) continue;
      const next = String(typeof value === "number" ? round(value) : value);
      if (known.get(name) === next) continue;
      node.setAttribute(name, next);
      known.set(name, next);
    }
    if (typeof content === "string") {
      if (node.textContent !== content) node.textContent = content;
    } else patch(node, content ?? []);
    index += 1;
  }
  while (parent.children.length > index) parent.lastElementChild?.remove();
  if (index === 0 && parent.firstChild) parent.textContent = "";
}

function travel(
  from: string | number | undefined,
  to: string | number | undefined,
  progress: number,
) {
  if (from === to || from === undefined || to === undefined) return to;
  if (typeof from === "number" && typeof to === "number")
    return from + (to - from) * progress;
  const start = String(from);
  const end = String(to);
  const values = start.match(NUMBER);
  if (
    !values ||
    start.replace(NUMBER, "") !== end.replace(NUMBER, "") ||
    values.length !== end.match(NUMBER)?.length
  )
    return to;
  let index = 0;
  return end.replace(NUMBER, (value) => {
    const first = Number(values[index++]);
    return String(round(first + (Number(value) - first) * progress));
  });
}

/** The names under the plot, made by axisName. */
const axisNames = (marks: readonly Mark[]) =>
  JSON.stringify(
    marks
      .filter(([, attributes]) => "data-axis" in attributes)
      .map(([, , name]) => name),
  );

/**
 * Marks part of the way between two drawings. A mark whose shape differs is already the new one, and so
 * are the names under the plot once they are other names: a date would pass over the one beside it.
 */
export function between(
  from: readonly Mark[],
  to: readonly Mark[],
  progress: number,
): readonly Mark[] {
  if (from.length !== to.length) return to;
  const isRenamed = axisNames(from) !== axisNames(to);
  return to.map((mark, index) => {
    const [tag, attributes, content] = mark;
    if (isRenamed && "data-axis" in attributes) return mark;
    const [oldTag, oldAttributes, oldContent] = from[index];
    if (tag !== oldTag) return mark;
    const next: Record<string, string | number | undefined> = { ...attributes };
    for (const name in attributes)
      if (GEOMETRY.has(name))
        next[name] = travel(oldAttributes[name], attributes[name], progress);
    return [
      tag,
      next,
      Array.isArray(content) && Array.isArray(oldContent)
        ? between(oldContent, content, progress)
        : content,
    ];
  });
}
