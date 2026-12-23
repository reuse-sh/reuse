import { placeLanes } from "./lanes.js";
import { observeLayout } from "./observe.js";
import { claim, unclaim } from "./owners.js";
import { resolveTolerance } from "./tolerance.js";

export interface Masonry {
  /** Whether the browser lays the items out itself with `display: grid-lanes`. */
  readonly native: boolean;
  /** Measure the items again and place them. Does nothing when native. */
  refresh(): void;
  destroy(): void;
}

const STATE = "data-re-masonry";

/** What an item held before the fallback wrote to it, and what it wrote last. */
interface Owned {
  style: boolean;
  column: string;
  margin: string;
  wroteColumn?: string;
  wroteMargin?: string;
}

// Equal lanes, and so their items, still differ by a rounding step.
const ROUNDING = 1 / 32;
// The noise of the same size read twice.
const EXACT = 1 / 1024;

/** What the last placement found, to tell whether anything changed since. */
interface Found {
  above: string;
  /** The container's content box, as tall as the lanes make it. */
  width: number;
  height: number;
  /** Whether the items were read in their own lanes, not the measuring ones. */
  settled: boolean;
  items: Map<HTMLElement, { box: DOMRect; below: string; attributes: string }>;
}

function attributesOf(element: Element): string {
  return Array.from(
    element.attributes,
    ({ name, value }) => `${name}=${value}`,
  ).join("|");
}

/** The attributes of an element and everything it is inside of. */
function attributesAbove(element: Element | null): string {
  return element
    ? `${attributesOf(element)}/${attributesAbove(element.parentElement)}`
    : "";
}

function spanOf(value: string): number {
  const match = /span\s+(\d+)/.exec(value);
  return match ? Number(match[1]) : 1;
}

/** Track sizes of a resolved grid-template-columns, without its line names. */
function tracksOf(value: string): number[] {
  return value
    .replace(/\[[^\]]*\]/g, " ")
    .trim()
    .split(/\s+/)
    .map(Number.parseFloat)
    .filter(Number.isFinite);
}

export function createMasonry(container: HTMLElement): Masonry {
  const view = container.ownerDocument.defaultView;
  if (!view) throw new Error("Masonry requires a browser document.");
  const hadClass = container.classList.contains("re-masonry");
  const hadClassAttribute = container.hasAttribute("class");
  if (!hadClass) container.classList.add("re-masonry");
  const native = view.CSS?.supports?.("display", "grid-lanes") === true;

  const restoreClass = () => {
    if (!hadClass) container.classList.remove("re-masonry");
    if (!hadClassAttribute && !container.getAttribute("class")) {
      container.removeAttribute("class");
    }
  };

  if (native) {
    let destroyed = false;
    return {
      native,
      refresh() {},
      destroy() {
        if (destroyed) return;
        destroyed = true;
        restoreClass();
      },
    };
  }

  const previousState = container.getAttribute(STATE);
  const previousTemplate = container.style.gridTemplateColumns;
  // The tracks written onto the container to keep the empty lanes of
  // auto-fit, while fewer items than lanes would let a plain grid drop them.
  let heldTemplate: string | undefined;
  const releaseTemplate = () => {
    if (
      heldTemplate !== undefined &&
      container.style.gridTemplateColumns === heldTemplate
    ) {
      container.style.gridTemplateColumns = previousTemplate;
    }
    heldTemplate = undefined;
  };
  const owned = new Map<HTMLElement, Owned>();
  const observed = new Set<HTMLElement>();
  // Unset when lanes of different widths gave an item more than one size.
  let found: Found | undefined;
  let frame = 0;
  let resized = false;
  let destroyed = false;

  const own = (item: HTMLElement) => {
    let entry = owned.get(item);
    if (!entry) {
      claim(item, release);
      entry = {
        style: item.hasAttribute("style"),
        column: item.style.gridColumn,
        margin: item.style.marginTop,
      };
      owned.set(item, entry);
    }
    // A value the page set since the last placement is the page's now.
    if (
      entry.wroteColumn !== undefined &&
      item.style.gridColumn !== entry.wroteColumn
    ) {
      entry.column = item.style.gridColumn;
    }
    if (
      entry.wroteMargin !== undefined &&
      item.style.marginTop !== entry.wroteMargin
    ) {
      entry.margin = item.style.marginTop;
    }
    return entry;
  };

  function release(item: HTMLElement) {
    const entry = owned.get(item);
    if (!entry) return;
    owned.delete(item);
    unclaim(item, release);
    if (item.style.gridColumn === (entry.wroteColumn ?? entry.column)) {
      item.style.gridColumn = entry.column;
    }
    if (item.style.marginTop === (entry.wroteMargin ?? entry.margin)) {
      item.style.marginTop = entry.margin;
    }
    if (!entry.style && !item.getAttribute("style")) {
      item.removeAttribute("style");
    }
  }

  // The fallback's own styles hide a new span or margin from the computed
  // ones, so any attribute that changed counts as one.
  const look = (item: HTMLElement, box = item.getBoundingClientRect()) => ({
    box,
    below: view.getComputedStyle(item).marginBottom,
    attributes: attributesOf(item),
  });

  /** What the items look like now, unless something changed. */
  const lookAgain = (within: number) => {
    if (!found || found.above !== attributesAbove(container)) return;
    const items: Found["items"] = new Map();
    for (const [item, before] of found.items) {
      const now = look(item);
      if (
        Math.abs(now.box.width - before.box.width) > within ||
        Math.abs(now.box.height - before.box.height) > within ||
        now.below !== before.below ||
        now.attributes !== before.attributes
      )
        return;
      items.set(item, now);
    }
    return items;
  };

  // A placement resizes the container and the items it starts to observe or
  // gives a new width, and the observer then reports the sizes it just set.
  const isOwnResize = (entries: ResizeObserverEntry[]) => {
    if (!found || entries.length === 0) return false;
    for (const { target, contentRect } of entries) {
      if (target !== container) {
        if (!found.items.has(target as HTMLElement)) return false;
      } else if (
        Math.abs(contentRect.width - found.width) >= 1 ||
        Math.abs(contentRect.height - found.height) > ROUNDING
      )
        return false;
    }
    const items = lookAgain(found.settled ? EXACT : ROUNDING);
    if (!items) return false;
    found.items = items;
    found.settled = true;
    return true;
  };

  const place = () => {
    if (destroyed) return;
    found = undefined;
    for (const item of [...owned.keys()]) {
      if (item.parentElement !== container) release(item);
    }
    for (const item of [...observed]) {
      if (item.parentElement !== container) {
        resize?.unobserve(item);
        observed.delete(item);
      }
    }
    const styles = view.getComputedStyle(container);
    const contentWidth =
      container.clientWidth -
      (Number.parseFloat(styles.paddingLeft) || 0) -
      (Number.parseFloat(styles.paddingRight) || 0);
    if (contentWidth <= 0) {
      mutation?.takeRecords();
      return;
    }
    // Measuring takes the items out of their lanes, which leaves the container
    // as tall as its tallest item. Held at its height, the page cannot shrink
    // under the reader and clamp the scroll position on the way. The height is
    // read before the state attribute goes on, which already stacks the items
    // of a container placed for the first time.
    // Written as the attribute, not through container.style: Chrome would put
    // an empty style attribute back on a later read after it is removed.
    const heldStyle = container.getAttribute("style");
    const heldHeight = container.style.minHeight;
    const heldColumns = container.style.gridTemplateColumns;
    container.setAttribute(
      "style",
      `${heldStyle ?? ""};min-height:${container.getBoundingClientRect().height}px`,
    );
    container.setAttribute(STATE, "");
    // A child out of the flow (a spinner, an overlay) takes no place in a lane.
    const children = Array.from(container.children).filter(
      (child): child is HTMLElement =>
        child instanceof view.HTMLElement &&
        !/^(absolute|fixed)$/.test(view.getComputedStyle(child).position),
    );
    // Hidden items stay observed: showing one changes its size.
    for (const item of children) {
      if (!observed.has(item)) {
        observed.add(item);
        resize?.observe(item);
      }
      const entry = own(item);
      item.style.gridColumn = entry.column;
      item.style.marginTop = entry.margin;
    }
    const items = children.filter(
      (item) => view.getComputedStyle(item).display !== "none",
    );
    // The page's own spans and margins, read with the fallback's taken off.
    // Every item then starts in the first lane, so a span adds no tracks.
    const authored = items.map((item) => {
      const own = view.getComputedStyle(item);
      return {
        span: Math.max(
          spanOf(own.gridColumnStart),
          spanOf(own.gridColumnEnd),
          spanOf(item.style.gridColumn),
        ),
        margin: Number.parseFloat(own.marginTop) || 0,
      };
    });
    releaseTemplate();
    for (const item of items) item.style.gridColumn = "1";
    const lanes = Math.max(
      1,
      tracksOf(view.getComputedStyle(container).gridTemplateColumns).length,
    );
    // Read the widths with every lane holding an item: a plain grid collapses
    // the empty tracks of `auto-fit`, where grid lanes keep them.
    items.forEach((item, index) => {
      item.style.gridColumn = `${(index % lanes) + 1} / span 1`;
    });
    let tracks = tracksOf(view.getComputedStyle(container).gridTemplateColumns);
    if (items.length < lanes && tracks.some((track) => track === 0)) {
      // Fewer items than lanes: hold the empty lanes with placeholders to
      // read their widths, and keep those widths on the container.
      const placeholders = Array.from(
        { length: lanes - items.length },
        (_, index) => {
          const placeholder = container.ownerDocument.createElement("div");
          placeholder.style.cssText = `grid-column:${items.length + index + 1};grid-row:1;visibility:hidden;height:0;margin:0;padding:0;border:0`;
          container.append(placeholder);
          return placeholder;
        },
      );
      tracks = tracksOf(view.getComputedStyle(container).gridTemplateColumns);
      for (const placeholder of placeholders) placeholder.remove();
      container.style.gridTemplateColumns = tracks
        .map((track) => `${track}px`)
        .join(" ");
      heldTemplate = container.style.gridTemplateColumns;
    }
    const spans = authored.map((item) => Math.min(lanes, item.span));
    const even = tracks.every(
      (track) => Math.abs(track - tracks[0]) <= ROUNDING,
    );
    const sizes = items.map(() => [] as number[]);
    const measured = new Map<HTMLElement, DOMRect>();
    const outer = (item: HTMLElement, index: number) => {
      const box = item.getBoundingClientRect();
      measured.set(item, box);
      return (
        box.height +
        authored[index].margin +
        (Number.parseFloat(view.getComputedStyle(item).marginBottom) || 0)
      );
    };
    // Measured with every lane holding an item, as the widths were read:
    // equal lanes once, in place; lanes of different widths once per lane,
    // each pass turning every item one lane further round, so each item is
    // measured at every start it could take.
    for (let turn = 0; turn < (even ? 1 : lanes); turn++) {
      const starts = items.map((_, index) =>
        Math.min((index + turn) % lanes, lanes - spans[index]),
      );
      items.forEach((item, index) => {
        if (turn > 0 || spans[index] > 1)
          item.style.gridColumn = `${starts[index] + 1} / span ${spans[index]}`;
      });
      items.forEach((item, index) => {
        sizes[index][even ? 0 : starts[index]] = outer(item, index);
      });
    }
    const { placements, size } = placeLanes(
      items.map((_, index) => ({
        size: even ? sizes[index][0] : sizes[index],
        span: spans[index],
      })),
      lanes,
      // A percentage resolves against the lanes' height, which is not known
      // while they are laid out, so grid lanes take it as no gap at all.
      styles.rowGap.trim().endsWith("%")
        ? 0
        : Number.parseFloat(styles.rowGap) || 0,
      // The stylesheet registers the property, so it computes to a keyword,
      // pixels, a percentage, or a math function of them. WebKit, the one
      // engine shipping grid lanes, resolves a percentage here against zero;
      // the WebKit parity test fails when that changes.
      resolveTolerance(
        styles.getPropertyValue("--re-masonry-tolerance"),
        0,
        Number.parseFloat(styles.fontSize) || 16,
      ),
    );
    placements.forEach((placement, index) => {
      const item = items[index];
      const entry = owned.get(item) as Owned;
      item.style.gridColumn = `${placement.lane + 1} / span ${placement.span}`;
      item.style.marginTop = `${placement.offset + authored[index].margin}px`;
      entry.wroteColumn = item.style.gridColumn;
      entry.wroteMargin = item.style.marginTop;
    });
    // The page's own style text goes back as written, unless the lanes changed it.
    if (container.style.gridTemplateColumns !== heldColumns) {
      container.style.minHeight = heldHeight;
    } else if (heldStyle === null) {
      container.removeAttribute("style");
    } else {
      container.setAttribute("style", heldStyle);
    }
    if (even) {
      found = {
        above: attributesAbove(container),
        width: contentWidth,
        height: size,
        settled: false,
        items: new Map(
          children.map((child) => [child, look(child, measured.get(child))]),
        ),
      };
    }
    mutation?.takeRecords();
  };

  // A width change places in its own frame; an item that changes size places
  // on the next frame, where items that change in one frame share one
  // placement. A picture's load schedules from its own task, so the placement
  // lands before the frame that would show the taller item paints. A picture
  // that loads into the room its size attributes keep changes nothing
  // around it, so its load places nothing.
  const schedule = () => {
    if (frame) return;
    frame = view.requestAnimationFrame(() => {
      frame = 0;
      if (resized || !lookAgain(ROUNDING)) place();
      resized = false;
    });
  };
  const resize = observeLayout(
    view,
    container,
    () => container.clientWidth,
    place,
    (entries) => {
      if (isOwnResize(entries)) return;
      resized = true;
      schedule();
    },
  );
  // Hiding, showing or re-spanning an item changes its size, which the resize
  // observer reports; only items coming and going need watching here.
  const mutation = view.MutationObserver
    ? new view.MutationObserver(() => place())
    : undefined;

  const onLoad = (event: Event) => {
    if (event.target !== container) schedule();
  };

  place();
  mutation?.observe(container, { childList: true });
  container.addEventListener("load", onLoad, true);
  container.addEventListener("loadedmetadata", onLoad, true);

  return {
    native,
    refresh() {
      place();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      view.cancelAnimationFrame(frame);
      resize?.disconnect();
      mutation?.disconnect();
      container.removeEventListener("load", onLoad, true);
      container.removeEventListener("loadedmetadata", onLoad, true);
      for (const item of [...owned.keys()]) release(item);
      observed.clear();
      releaseTemplate();
      if (previousState === null) container.removeAttribute(STATE);
      else container.setAttribute(STATE, previousState);
      restoreClass();
    },
  };
}
