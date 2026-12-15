import { cover } from "./cover.js";
import { matches, settingsFor, siteKeys } from "./settings.js";

const host = location.hostname;
/** @type {Awaited<ReturnType<typeof settingsFor>>} */
let settings;
/**
 * @typedef {{near?: boolean, large: boolean, src: string, scores?: {explicit: number, suggestive: number},
 *   pending?: boolean, skipped?: boolean, revealed?: boolean, remove?: () => void}} Entry
 */
/** @type {Map<HTMLImageElement, Entry>} */
const images = new Map();
/** @type {Set<HTMLImageElement>} */
const queue = new Set();
let busy = false;

function sample(image) {
  const canvas = new OffscreenCanvas(224, 224);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.drawImage(image, 0, 0, 224, 224);
  return ctx.getImageData(0, 0, 224, 224);
}

async function pixelsFor(image) {
  try {
    return sample(image);
  } catch (error) {
    // Only an explicit opt-in on this site allows a second image request.
    if (error.name !== "SecurityError" || !settings.retry) throw error;
    const url = new URL(image.currentSrc);
    if (url.protocol !== "https:" || url.origin === location.origin)
      throw error;
    const response = await fetch(url, {
      mode: "cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "force-cache",
      signal: AbortSignal.timeout(4000),
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("image/")
    )
      throw error;
    const bitmap = await createImageBitmap(await response.blob());
    try {
      return sample(bitmap);
    } finally {
      bitmap.close();
    }
  }
}

function paint(image, entry) {
  entry.remove?.();
  entry.remove = undefined;
  if (
    !entry.large ||
    !entry.scores ||
    entry.revealed ||
    !matches(entry.scores, settings)
  )
    return;
  entry.remove = cover(image, settings.style, () => {
    entry.revealed = true;
    paint(image, entry);
  });
}

function current(image, entry) {
  return (
    image.isConnected &&
    images.get(image) === entry &&
    image.currentSrc === entry.src
  );
}

async function scan(image, entry) {
  const pixels = await pixelsFor(image);
  if (!current(image, entry)) return;
  const scores = await chrome.runtime.sendMessage({ pixels });
  if (!scores) throw new Error("Classifier unavailable");
  return scores;
}

// Keep at most one sample per page in flight, even on infinite feeds.
async function drain() {
  if (busy) return;
  busy = true;
  try {
    for (const image of queue) {
      queue.delete(image);
      const entry = images.get(image);
      if (!entry) continue;
      let timer;
      try {
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(reject, 8000);
        });
        const scores = await Promise.race([scan(image, entry), timeout]);
        if (current(image, entry)) entry.scores = scores;
      } catch {
        entry.skipped = true;
      } finally {
        clearTimeout(timer);
        entry.pending = false;
        if (images.get(image) === entry) {
          delete image.dataset.bonkblock;
          paint(image, entry);
        }
      }
    }
  } finally {
    busy = false;
  }
}

function schedule(image) {
  const entry = images.get(image);
  if (
    !entry?.large ||
    entry.near === false ||
    entry.pending ||
    entry.scores ||
    entry.skipped
  )
    return;
  if (
    !image.complete ||
    !image.currentSrc ||
    image.naturalWidth < 64 ||
    image.naturalHeight < 48
  )
    return;
  // Resize can run before the first paint, intersection after it. Mask the gap.
  image.dataset.bonkblock = "pending";
  if (entry.near === undefined) return;
  entry.src = image.currentSrc;
  entry.pending = true;
  queue.add(image);
  void drain();
}

const sizes = new ResizeObserver((changes) => {
  for (const { target, contentRect } of changes) {
    if (!(target instanceof HTMLImageElement)) continue;
    const entry = images.get(target);
    const large = contentRect.width >= 64 && contentRect.height >= 48;
    if (!entry || large === entry.large) continue;
    entry.large = large;
    if (entry.scores) paint(target, entry);
    else if (large) schedule(target);
    else delete target.dataset.bonkblock;
  }
});

const view = new IntersectionObserver(
  (changes) => {
    for (const { target, isIntersecting } of changes) {
      if (!(target instanceof HTMLImageElement)) continue;
      const entry = images.get(target);
      if (!entry) continue;
      entry.near = isIntersecting;
      if (!entry.near) {
        if (queue.delete(target)) entry.pending = false;
        if (!entry.pending && !entry.remove) delete target.dataset.bonkblock;
      }
      if (entry.near) schedule(target);
    }
  },
  { rootMargin: "240px" },
);

function forget(image) {
  view.unobserve(image);
  sizes.unobserve(image);
  queue.delete(image);
  const entry = images.get(image);
  entry?.remove?.();
  if (entry) delete image.dataset.bonkblock;
  images.delete(image);
}

function watch(image) {
  const previous = images.get(image);
  forget(image);
  if (!image.isConnected) return;
  images.set(image, {
    near: previous?.near,
    large: previous?.large ?? false,
    src: "",
  });
  sizes.observe(image);
  view.observe(image);
  schedule(image);
}

function onLoad(event) {
  const image = event.target;
  if (
    image instanceof HTMLImageElement &&
    images.get(image)?.src !== image.currentSrc
  )
    watch(image);
}

function visit(node, callback) {
  if (!(node instanceof Element)) return;
  if (node instanceof HTMLImageElement) callback(node);
  else node.querySelectorAll("img").forEach(callback);
}

const changes = new MutationObserver((records) => {
  for (const record of records) {
    if (
      record.type === "attributes" &&
      record.target instanceof HTMLImageElement
    ) {
      watch(record.target);
    }
    record.removedNodes.forEach((node) => visit(node, forget));
    record.addedNodes.forEach((node) => visit(node, watch));
  }
});

async function configure() {
  const previous = settings;
  settings = await settingsFor(host);
  const active =
    !settings.disabled && (settings.explicit || settings.suggestive);
  if (!active || settings.retry !== previous?.retry) {
    changes.disconnect();
    document.removeEventListener("load", onLoad, true);
    images.forEach((_, image) => forget(image));
    if (!active) return;
  }
  if (images.size) {
    images.forEach((entry, image) => paint(image, entry));
    return;
  }
  changes.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["src", "srcset", "sizes"],
  });
  document.addEventListener("load", onLoad, true);
  for (const image of document.images) watch(image);
}

chrome.runtime.onMessage.addListener((message, _, respond) => {
  if (message === "site") {
    const skipped = [...images.values()].filter(
      (entry) => entry.skipped,
    ).length;
    respond({ host, skipped });
  }
});

chrome.storage.local.onChanged.addListener((updates) => {
  const keys = Object.values(siteKeys(host));
  if (
    Object.keys(updates).some((key) => !key.includes(":") || keys.includes(key))
  )
    void configure();
});
void configure();
