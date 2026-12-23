export type AvatarCorner = "top-right" | "bottom-right";
export type AvatarBadge =
  | { type: "dot"; label: string; corner?: AvatarCorner }
  | { type: "count"; count: number; label: string; corner?: AvatarCorner }
  | { type: "icon"; icon: string | Node; label: string; corner?: AvatarCorner };

export interface AvatarOptions {
  name: string;
  src?: string;
  size?: number;
  badge?: AvatarBadge;
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  if (!words.length) return "?";
  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const graphemes = (word: string) =>
    Array.from(segmenter.segment(word), (segment) => segment.segment);
  if (words.length === 1)
    return graphemes(words[0]).slice(0, 2).join("").toLocaleUpperCase();
  return [graphemes(words[0])[0], graphemes(words[words.length - 1])[0]]
    .join("")
    .toLocaleUpperCase();
}

export interface Cutout {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
}

export function getCutoutMask(
  width: number,
  height: number,
  cutouts: readonly Cutout[],
): string {
  if (![width, height].every((value) => Number.isFinite(value) && value > 0))
    return "none";
  const holes = cutouts
    .map((cutout) => {
      if (
        ![
          cutout.x,
          cutout.y,
          cutout.width,
          cutout.height,
          cutout.radius ?? 0,
        ].every(Number.isFinite) ||
        cutout.width <= 0 ||
        cutout.height <= 0
      )
        throw new RangeError("Cutout geometry must be finite and positive.");
      return `<rect x="${cutout.x}" y="${cutout.y}" width="${cutout.width}" height="${cutout.height}" rx="${cutout.radius ?? cutout.height / 2}" fill="black"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><mask id="cutout"><rect width="100%" height="100%" fill="white"/>${holes}</mask><rect width="100%" height="100%" fill="white" mask="url(#cutout)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

// A vector clip stays sharp at every zoom level, where WebKit rasterizes mask images.
function cutoutClip(cutout: Cutout): string {
  const { x, y, width, height } = cutout;
  if (![x, y, width, height, cutout.radius ?? 0].every(Number.isFinite))
    throw new RangeError("Cutout geometry must be finite and positive.");
  if (width <= 0 || height <= 0)
    throw new RangeError("Cutout geometry must be finite and positive.");
  const r = round(Math.min(cutout.radius ?? height / 2, width / 2, height / 2));
  const [left, top, right, bottom] = [x, y, x + width, y + height].map(round);
  const arc = `A${r} ${r} 0 0 1`;
  const hole = `M${round(left + r)} ${top}H${round(right - r)}${arc} ${right} ${round(top + r)}V${round(bottom - r)}${arc} ${round(right - r)} ${bottom}H${round(left + r)}${arc} ${left} ${round(bottom - r)}V${round(top + r)}${arc} ${round(left + r)} ${top}Z`;
  return `path(evenodd, "M-10000 -10000H10000V10000H-10000Z${hole}")`;
}

interface Original {
  value: string;
  priority: string;
  style: string | null;
  cssText: string;
  slots: Set<object>;
}

const originals = new WeakMap<HTMLElement, Original>();

// An avatar that moves between groups is in both until the old one looks
// again, so they share its original clip and the last to leave puts it back.
function createClipSlot(element: HTMLElement) {
  const original = originals.get(element) ?? {
    value: element.style.getPropertyValue("clip-path"),
    priority: element.style.getPropertyPriority("clip-path"),
    style: element.getAttribute("style"),
    cssText: element.style.cssText,
    slots: new Set(),
  };
  originals.set(element, original);
  const slot = {
    set(clip: string) {
      element.style.setProperty("clip-path", clip);
    },
    restore() {
      original.slots.delete(slot);
      if (original.slots.size > 0) return;
      originals.delete(element);
      const { value, priority, style, cssText } = original;
      if (value) element.style.setProperty("clip-path", value, priority);
      else element.style.removeProperty("clip-path");
      if (style !== null && element.style.cssText === cssText)
        element.setAttribute("style", style);
      else if (!element.style.length) element.removeAttribute("style");
    },
  };
  original.slots.add(slot);
  return slot;
}

function layoutPosition(element: HTMLElement) {
  let x = element.offsetLeft;
  let y = element.offsetTop;
  for (
    let parent = element.offsetParent as HTMLElement | null;
    parent;
    parent = parent.offsetParent as HTMLElement | null
  ) {
    x += parent.offsetLeft + parent.clientLeft;
    y += parent.offsetTop + parent.clientTop;
  }
  return { x, y };
}

function insetFraction(offset: number, inset: string, margin: string) {
  const position = Number.parseFloat(inset) + Number.parseFloat(margin);
  return inset.endsWith("px") && Math.round(position) === offset
    ? position - offset
    : 0;
}

function layoutBox(element: HTMLElement, style: CSSStyleDeclaration) {
  const position = layoutPosition(element);
  if (style.position === "absolute") {
    position.x += insetFraction(
      element.offsetLeft,
      style.left,
      style.marginLeft,
    );
    position.y += insetFraction(element.offsetTop, style.top, style.marginTop);
  }
  return {
    ...position,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

function splitLengths(value: string) {
  const lengths: string[] = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < value.length; index++) {
    if (value[index] === "(") depth++;
    if (value[index] === ")") depth--;
    if (value[index] === " " && depth === 0) {
      lengths.push(value.slice(start, index));
      start = index + 1;
    }
  }
  return [...lengths, value.slice(start)];
}

function resolvePercentage(value: string, size: number) {
  return value.replace(
    /([+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?)%/gi,
    (_, percent) => `${(Number(percent) * size) / 100}px`,
  );
}

function cssTransform(
  element: HTMLElement,
  style: CSSStyleDeclaration,
  view: Window & typeof globalThis,
) {
  const transforms: string[] = [];
  const { translate, rotate, scale, transform } = style;
  if (translate && translate !== "none") {
    const [x, y = "0px", z = "0px"] = splitLengths(translate);
    const left = resolvePercentage(x, element.offsetWidth);
    const top = resolvePercentage(y, element.offsetHeight);
    transforms.push(`translate3d(${left}, ${top}, ${z})`);
  }
  if (rotate && rotate !== "none") {
    const parts = rotate.split(" ");
    if (parts.length === 1) transforms.push(`rotate(${rotate})`);
    else if (parts.length === 2)
      transforms.push(`rotate${parts[0].toUpperCase()}(${parts[1]})`);
    else transforms.push(`rotate3d(${parts.join(", ")})`);
  }
  if (scale && scale !== "none") {
    const [x, y = x, z = "1"] = scale.split(" ");
    transforms.push(`scale3d(${x}, ${y}, ${z})`);
  }
  if (transform && transform !== "none") transforms.push(transform);
  return transforms.length
    ? new view.DOMMatrixReadOnly(transforms.join(" "))
    : undefined;
}

function measureInAncestor(
  element: HTMLElement,
  ancestor: HTMLElement,
  view: Window & typeof globalThis,
) {
  const style = view.getComputedStyle(element);
  const box = layoutBox(element, style);
  let transform: DOMMatrixReadOnly | undefined;
  for (
    let node: HTMLElement | null = element;
    node && node !== ancestor;
    node = node.parentElement
  ) {
    const own = node === element ? style : view.getComputedStyle(node);
    const matrix = cssTransform(node, own, view);
    if (!matrix) continue;
    const position = node === element ? box : layoutBox(node, own);
    const [originX, originY, originZ = 0] = own.transformOrigin
      .split(" ")
      .map(Number.parseFloat);
    const x = position.x + originX;
    const y = position.y + originY;
    const local = new view.DOMMatrixReadOnly()
      .translate(x, y, originZ)
      .multiply(matrix)
      .translate(-x, -y, -originZ);
    transform = transform ? local.multiply(transform) : local;
  }
  return { ...box, transform };
}

function boxRelativeTo(
  target: HTMLElement,
  reference: HTMLElement,
  ancestor: HTMLElement,
  view: Window & typeof globalThis,
): Cutout | null {
  const box = measureInAncestor(target, ancestor, view);
  const origin = measureInAncestor(reference, ancestor, view);
  if (!box.width || !box.height) return null;
  if (!box.transform && !origin.transform) {
    return {
      x: box.x - origin.x,
      y: box.y - origin.y,
      width: box.width,
      height: box.height,
    };
  }

  const identity = new view.DOMMatrixReadOnly();
  const toReference = (origin.transform ?? identity)
    .translate(origin.x, origin.y)
    .inverse();
  const fromTarget = (box.transform ?? identity).translate(box.x, box.y);
  const relative = toReference.multiply(fromTarget);
  const corners = [
    { x: 0, y: 0 },
    { x: box.width, y: 0 },
    { x: box.width, y: box.height },
    { x: 0, y: box.height },
  ].map((corner) => relative.transformPoint(corner));
  const xs = corners.map((point) => point.x / point.w);
  const ys = corners.map((point) => point.y / point.w);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const width = Math.max(...xs) - x;
  const height = Math.max(...ys) - y;
  return [x, y, width, height].every(Number.isFinite) && width > 0 && height > 0
    ? { x, y, width, height }
    : null;
}

/** Measures one cutout and returns the write that applies it. */
type Cut = () => (() => void) | undefined;

// Every measurement comes before the first write: a write between two of them
// lays the page out again for each.
function cutTogether(cuts: Iterable<Cut>) {
  const writes = Array.from(cuts, (cut) => cut());
  for (const write of writes) write?.();
}

let created: Cut[] = [];

// Cuts everything created in one task together, before anything paints.
function cutSoon(cut: Cut) {
  created.push(cut);
  if (created.length > 1) return;
  queueMicrotask(() => {
    const cuts = created;
    created = [];
    cutTogether(cuts);
  });
}

interface Watcher {
  observe(element: Element, cut: Cut): void;
  unobserve(element: Element, cut: Cut): void;
}

const watchers = new WeakMap<Document, Watcher>();

// One resize observer and one resize listener per document, so a list that is
// shown or resized at once is measured together. The last element to leave
// takes both down. A frame keeps its window object when it navigates, so the
// window cannot be the key.
function watcherOf(view: Window & typeof globalThis): Watcher {
  const { document } = view;
  const existing = watchers.get(document);
  if (existing) return existing;
  const watched = new Map<Element, Set<Cut>>();
  const cutAround = (elements: Iterable<Element>) =>
    cutTogether(
      new Set(
        Array.from(elements).flatMap((element) => [
          ...(watched.get(element) ?? []),
        ]),
      ),
    );
  const observer =
    typeof view.ResizeObserver === "function"
      ? new view.ResizeObserver((entries) =>
          cutAround(entries.map((entry) => entry.target)),
        )
      : null;
  const resize = () => cutAround(watched.keys());
  const watcher: Watcher = {
    observe(element, cut) {
      const cuts = watched.get(element) ?? new Set();
      watched.set(element, cuts.add(cut));
      // Only a new observation reports, and a cut that joins needs a report to
      // see what the page changed after it, before the frame paints.
      observer?.unobserve(element);
      observer?.observe(element);
      // Last in line, so the page's own listeners move badges before the cut.
      view.removeEventListener("resize", resize);
      view.addEventListener("resize", resize);
    },
    unobserve(element, cut) {
      const cuts = watched.get(element);
      if (!cuts?.delete(cut) || cuts.size > 0) return;
      watched.delete(element);
      observer?.unobserve(element);
      if (watched.size > 0) return;
      observer?.disconnect();
      view.removeEventListener("resize", resize);
      watchers.delete(document);
    },
  };
  watchers.set(document, watcher);
  return watcher;
}

export function enhanceAvatar(root: HTMLElement) {
  const view = root.ownerDocument.defaultView;
  if (!view) throw new Error("The avatar must belong to a window.");
  const face = root.querySelector<HTMLElement>("[data-re-avatar-face]");
  const badge = root.querySelector<HTMLElement>("[data-re-avatar-badge]");
  const image = root.querySelector<HTMLImageElement>("img");
  const badgeMask = face ? createClipSlot(face) : null;
  const originalImageStyle = image?.getAttribute("style") ?? null;
  let destroyed = false;
  const write = (clip: string) => () => {
    if (!destroyed) badgeMask?.set(clip);
  };
  const cut: Cut = () => {
    if (destroyed || !face || !badge) return;
    const box = boxRelativeTo(badge, face, root, view);
    if (!box) return write("");
    const clearance = Number.parseFloat(
      view.getComputedStyle(root).getPropertyValue("--re-avatar-clearance"),
    );
    const gap = Number.isFinite(clearance) && clearance >= 0 ? clearance : 2;
    return write(
      cutoutClip({
        x: box.x - gap,
        y: box.y - gap,
        width: box.width + gap * 2,
        height: box.height + gap * 2,
        radius: box.height / 2 + gap,
      }),
    );
  };
  const refresh = () => cut()?.();
  const load = () => {
    if (image)
      image.style.visibility = image.naturalWidth > 0 ? "visible" : "hidden";
  };
  const error = () => {
    if (image) image.style.visibility = "hidden";
  };
  if (image) {
    image.addEventListener("load", load);
    image.addEventListener("error", error);
    if (image.complete) load();
  }
  const watched = face && badge ? [root, badge] : [];
  const watcher = watched.length > 0 ? watcherOf(view) : null;
  for (const element of watched) watcher?.observe(element, cut);
  cutSoon(cut);
  return {
    refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const element of watched) watcher?.unobserve(element, cut);
      image?.removeEventListener("load", load);
      image?.removeEventListener("error", error);
      badgeMask?.restore();
      if (image) {
        if (originalImageStyle === null) image.removeAttribute("style");
        else image.setAttribute("style", originalImageStyle);
      }
    },
  };
}

export function createAvatar(root: HTMLElement, options: AvatarOptions) {
  const { name, src, size = 40, badge } = options;
  if (!Number.isFinite(size) || size <= 0)
    throw new RangeError("Avatar size must be positive.");
  if (
    badge?.type === "count" &&
    (!Number.isSafeInteger(badge.count) || badge.count < 0)
  )
    throw new RangeError("Badge count must be a nonnegative safe integer.");
  const previous = {
    style: root.getAttribute("style"),
    class: root.getAttribute("class"),
    label: root.getAttribute("aria-label"),
    role: root.getAttribute("role"),
    slot: root.getAttribute("data-re-avatar"),
  };
  const children = Array.from(root.childNodes);
  root.replaceChildren();
  root.classList.add("re-avatar");
  root.setAttribute("data-re-avatar", "");
  root.setAttribute("role", "img");
  root.setAttribute(
    "aria-label",
    [name || "Unknown person", badge?.label].filter(Boolean).join(", "),
  );
  root.style.setProperty("--re-avatar-size", `${size}px`);
  const face = root.ownerDocument.createElement("span");
  face.className = "re-avatar-face";
  face.setAttribute("data-re-avatar-face", "");
  face.setAttribute("aria-hidden", "true");
  face.textContent = getInitials(name);
  if (src) {
    const image = root.ownerDocument.createElement("img");
    image.src = src;
    image.alt = "";
    image.decoding = "async";
    image.className = "re-avatar-image";
    face.append(image);
  }
  root.append(face);
  if (badge) {
    const indicator = root.ownerDocument.createElement("span");
    indicator.className = "re-avatar-badge";
    indicator.setAttribute("data-re-avatar-badge", badge.type);
    indicator.setAttribute("data-corner", badge.corner ?? "bottom-right");
    indicator.setAttribute("aria-hidden", "true");
    if (badge.type === "count") indicator.textContent = String(badge.count);
    if (badge.type === "icon") {
      if (typeof badge.icon === "string") indicator.textContent = badge.icon;
      else indicator.append(badge.icon);
    }
    root.append(indicator);
  }
  const controller = enhanceAvatar(root);
  let destroyed = false;
  return {
    refresh: controller.refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      controller.destroy();
      root.replaceChildren(...children);
      for (const [attribute, value] of [
        ["style", previous.style],
        ["class", previous.class],
        ["aria-label", previous.label],
        ["role", previous.role],
        ["data-re-avatar", previous.slot],
      ] as const) {
        if (value === null) root.removeAttribute(attribute);
        else root.setAttribute(attribute, value);
      }
    },
  };
}

export interface AvatarGroupOptions {
  overlap?: number;
  clearance?: number;
}

export function createAvatarGroup(
  root: HTMLElement,
  options: AvatarGroupOptions = {},
) {
  const view = root.ownerDocument.defaultView;
  if (!view) throw new Error("The group must belong to a window.");
  const overlap = options.overlap ?? 12;
  const clearance = options.clearance ?? 2;
  if (
    ![overlap, clearance].every((value) => Number.isFinite(value) && value >= 0)
  )
    throw new RangeError("Group spacing must be nonnegative.");
  const previousStyle = root.getAttribute("style");
  const hadClass = root.classList.contains("re-avatar-group");
  const clips = new Map<HTMLElement, ReturnType<typeof createClipSlot>>();
  root.classList.add("re-avatar-group");
  root.style.setProperty("--re-avatar-overlap", `${overlap}px`);
  let destroyed = false;
  const faceOf = (avatar: HTMLElement) =>
    avatar.querySelector<HTMLElement>("[data-re-avatar-face]") ?? avatar;
  const cut: Cut = () => {
    if (destroyed) return;
    const avatars = Array.from(root.children).filter(
      (child): child is HTMLElement =>
        child instanceof view.HTMLElement &&
        child.hasAttribute("data-re-avatar"),
    );
    const faces = avatars.map(faceOf);
    const boxes = avatars.map((avatar, index) => {
      const next = faces[index + 1];
      return next && boxRelativeTo(next, avatar, root, view);
    });
    return () => {
      if (destroyed) return;
      const present = new Set(avatars);
      for (const [avatar, clip] of clips)
        if (!present.has(avatar)) {
          clip.restore();
          clips.delete(avatar);
        }
      avatars.forEach((avatar, index) => {
        let slot = clips.get(avatar);
        if (!slot) {
          slot = createClipSlot(avatar);
          clips.set(avatar, slot);
        }
        const box = boxes[index];
        if (!box) {
          slot.set("");
          return;
        }
        slot.set(
          cutoutClip({
            x: box.x - clearance,
            y: box.y - clearance,
            width: box.width + 2 * clearance,
            height: box.height + 2 * clearance,
            radius: Math.min(box.width, box.height) / 2 + clearance,
          }),
        );
      });
      for (const avatar of observed)
        if (!present.has(avatar)) {
          watcher.unobserve(avatar, cut);
          observed.delete(avatar);
        }
      for (const avatar of avatars)
        if (!observed.has(avatar)) {
          watcher.observe(avatar, cut);
          observed.add(avatar);
        }
    };
  };
  const refresh = () => cut()?.();
  const observed = new Set<HTMLElement>();
  const watcher = watcherOf(view);
  watcher.observe(root, cut);
  const mutations = new view.MutationObserver(refresh);
  mutations.observe(root, { childList: true });
  cutSoon(cut);
  return {
    refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const avatar of observed) watcher.unobserve(avatar, cut);
      watcher.unobserve(root, cut);
      mutations.disconnect();
      for (const clip of clips.values()) clip.restore();
      if (!hadClass) root.classList.remove("re-avatar-group");
      if (previousStyle === null) root.removeAttribute("style");
      else root.setAttribute("style", previousStyle);
    },
  };
}
