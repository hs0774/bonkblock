import { sample } from "./sample.js";
import { cover } from "./cover.js";
import { matches, settingsFor, siteKeys } from "./settings.js";

const host = location.hostname;
const leetCode =
  location.origin === "https://leetcode.com" ||
  location.origin === "https://www.leetcode.com";
const searchPage =
  /(^|\.)(?:(?:google|yandex)\.[a-z]+(?:\.[a-z]{2})?|ya\.ru)$/.test(host);
const siteBlurred = new WeakSet();
/** @type {Awaited<ReturnType<typeof settingsFor>>} */
let settings;
/**
 * @typedef {HTMLImageElement | HTMLVideoElement} Media
 * @typedef {{near?: boolean, large?: boolean, src: string, scores?: {explicit: number, suggestive: number}[],
 *   pending?: boolean, skipped?: boolean, revealed?: boolean, diagram?: boolean, shuffled?: string, remove?: () => void}} Entry
 */
/** @type {Map<Media, Entry>} */
const media = new Map();
/** @type {Set<HTMLImageElement>} */
const queue = new Set();
// Only a pending, unreadable image can supply a URL to the worker.
const retries = new Map();
let retryId = 0;
let running = 0;

async function pixelsFor(image) {
  try {
    return sample(image);
  } catch (error) {
    if (error.name !== "SecurityError") throw error;
    if (settings.enhanced) return null;
    if (!(settings.retry || settings.retryAll)) throw error;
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

// A search engine's own reveal must not count as a bonkblock reveal.
function rememberBlur(image) {
  if (siteBlurred.has(image)) return;
  let node = image;
  for (let depth = 0; node && depth < 4; depth++, node = node.parentElement) {
    if (/blur\((?!0(?:px)?\))/.test(getComputedStyle(node).filter)) {
      siteBlurred.add(image);
      break;
    }
  }
}

const unusedStyles = [];
let lastStyle;
function styleFor(entry) {
  if (settings.style !== "shuffle") return settings.style;
  if (!entry.shuffled) {
    if (!unusedStyles.length)
      unusedStyles.push("spider", "eyes", "gross", "grid", "bonk");
    const choices = unusedStyles.filter((style) => style !== lastStyle);
    lastStyle = choices[Math.floor(Math.random() * choices.length)];
    unusedStyles.splice(unusedStyles.indexOf(lastStyle), 1);
    entry.shuffled = lastStyle;
  }
  return entry.shuffled;
}

function paint(item, entry) {
  entry.remove?.();
  entry.remove = undefined;
  delete item.dataset.bonkblock;
  if (entry.large === undefined) return;
  const video = item instanceof HTMLVideoElement;
  const preview =
    video &&
    (!item.controls ||
      item.autoplay ||
      item.loop ||
      item.muted ||
      item.defaultMuted);
  if (
    entry.revealed ||
    entry.diagram ||
    (!video && !entry.large) ||
    (video && !preview)
  ) {
    item.dataset.bonkblock = "show";
    return;
  }

  let reason = "";
  if (preview) reason = "Video preview";
  else if (settings.coverAll) reason = "All thumbnails covered on this site";
  else if (siteBlurred.has(item)) reason = "Blurred by this site";
  else if (entry.skipped) reason = "Couldn’t check this image";
  else if (!entry.scores) return;
  else if (!entry.scores.some((scores) => matches(scores, settings))) {
    item.dataset.bonkblock = "show";
    return;
  }

  if (!video && !entry.near) return;
  entry.remove = cover(
    item,
    styleFor(entry),
    () => {
      entry.revealed = true;
      paint(item, entry);
    },
    reason,
    settings.coverAll,
  );
}

function current(image, entry) {
  return (
    image.isConnected &&
    media.get(image) === entry &&
    image.currentSrc === entry.src
  );
}

async function scan(image, entry) {
  const views = await pixelsFor(image);
  if (!views) {
    const id = ++retryId;
    retries.set(id, { image, entry });
    try {
      const scores = await chrome.runtime.sendMessage({ retryImage: id });
      if (
        !Array.isArray(scores) ||
        !scores.length ||
        !scores.every(validScores)
      )
        throw new Error("Image unavailable");
      return scores;
    } finally {
      retries.delete(id);
    }
  }
  const results = [];
  for (const pixels of views) {
    if (!current(image, entry) || !entry.pending) return;
    const scores = await chrome.runtime.sendMessage({ pixels });
    if (!validScores(scores)) throw new Error("Classifier unavailable");
    results.push(scores);
  }
  return results;
}

function validScores(scores) {
  return (
    Number.isFinite(scores?.explicit) && Number.isFinite(scores?.suggestive)
  );
}

async function check(image, entry) {
  entry.pending = true;
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(reject, 8000);
    });
    const scores = await Promise.race([scan(image, entry), timeout]);
    if (current(image, entry)) entry.scores = scores;
  } catch {
    if (current(image, entry)) entry.skipped = true;
  } finally {
    clearTimeout(timer);
    entry.pending = false;
    if (current(image, entry)) paint(image, entry);
  }
}

// Bound work on infinite feeds without letting one slow retry stop the queue.
function drain() {
  while (running < 3 && queue.size) {
    const image = queue.values().next().value;
    queue.delete(image);
    const entry = media.get(image);
    if (!entry || !current(image, entry)) continue;
    running++;
    void check(image, entry).finally(() => {
      running--;
      drain();
    });
  }
}

function update(item) {
  const entry = media.get(item);
  if (!entry) return;
  // LeetCode serves problem diagrams from a separate origin. The same
  // asset host can also serve user posts, so require the description pane.
  if (leetCode && item instanceof HTMLImageElement) {
    entry.diagram =
      !settings.coverAll &&
      location.pathname.startsWith("/problems/") &&
      item.complete &&
      item.currentSrc.startsWith("https://assets.leetcode.com/uploads/") &&
      Boolean(item.closest('[data-track-load="description_content"]'));
  }
  if (
    item instanceof HTMLImageElement &&
    searchPage &&
    !settings.coverAll &&
    entry.large &&
    entry.near
  )
    rememberBlur(item);
  paint(item, entry);
  if (
    !(item instanceof HTMLImageElement) ||
    !entry.large ||
    !entry.near ||
    entry.pending ||
    entry.scores ||
    entry.skipped ||
    entry.revealed ||
    entry.diagram ||
    settings.coverAll ||
    siteBlurred.has(item)
  ) {
    queue.delete(item);
    return;
  }
  if (!item.complete || !item.currentSrc || !item.naturalWidth) return;
  entry.src = item.currentSrc;
  queue.add(item);
  drain();
}

const sizes = new ResizeObserver((changes) => {
  for (const { target, contentRect } of changes) {
    if (!(
      target instanceof HTMLImageElement || target instanceof HTMLVideoElement
    ))
      continue;
    const entry = media.get(target);
    const { width, height } = contentRect;
    const large = width && height ? width >= 64 && height >= 48 : undefined;
    if (!entry || large === entry.large) continue;
    entry.large = large;
    update(target);
  }
});

const view = new IntersectionObserver(
  (changes) => {
    for (const { target, isIntersecting } of changes) {
      if (!(target instanceof HTMLImageElement)) continue;
      const entry = media.get(target);
      if (!entry) continue;
      entry.near = isIntersecting;
      if (!isIntersecting) queue.delete(target);
      else update(target);
    }
  },
  { rootMargin: "240px" },
);

function forget(item) {
  view.unobserve(item);
  sizes.unobserve(item);
  queue.delete(item);
  media.get(item)?.remove?.();
  delete item.dataset.bonkblock;
  media.delete(item);
}

function watch(item) {
  forget(item);
  if (!item.isConnected) return;
  media.set(item, { src: item.currentSrc });
  sizes.observe(item);
  if (item instanceof HTMLImageElement) view.observe(item);
}

function onLoad(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  const entry = media.get(image);
  if (!entry || entry.src !== image.currentSrc) watch(image);
  else update(image);
}

function onVideoChange(event) {
  if (event.target instanceof HTMLVideoElement) update(event.target);
}

function visit(node, callback) {
  if (!(node instanceof Element)) return;
  if (node.matches("img,video")) callback(node);
  else node.querySelectorAll("img,video").forEach(callback);
}

const changes = new MutationObserver((records) => {
  for (const record of records) {
    const node = record.target;
    if (record.type === "childList") {
      record.removedNodes.forEach((child) => visit(child, forget));
      record.addedNodes.forEach((child) => visit(child, watch));
    }
    if (!(node instanceof Element)) continue;
    if (record.attributeName === "data-track-load") {
      visit(node, watch);
    } else if (
      record.attributeName === "style" ||
      record.attributeName === "class"
    ) {
      // Only search pages observe these attributes. Ignore our own anchor writes.
      for (const image of node instanceof HTMLImageElement
        ? [node]
        : node.querySelectorAll("img")) {
        const entry = media.get(image);
        if (!entry?.large || !entry.near || siteBlurred.has(image)) continue;
        rememberBlur(image);
        if (siteBlurred.has(image)) update(image);
      }
    } else if (
      node instanceof HTMLImageElement &&
      record.type === "attributes"
    ) {
      watch(node);
    } else if (
      node instanceof HTMLVideoElement &&
      record.type === "attributes"
    ) {
      if (record.attributeName === "poster" || record.attributeName === "src")
        watch(node);
      else update(node);
    } else if (
      node instanceof HTMLSourceElement ||
      node.matches("picture,video")
    ) {
      const parent =
        node instanceof HTMLSourceElement ? node.parentElement : node;
      const item =
        parent instanceof HTMLVideoElement
          ? parent
          : parent?.querySelector("img");
      if (item) watch(item);
    }
  }
});

async function configure() {
  const previous = settings;
  settings = await settingsFor(host);
  const active =
    !settings.disabled &&
    (settings.coverAll || settings.explicit || settings.suggestive);
  document.documentElement.toggleAttribute("data-bonkblock-paused", !active);
  if (
    !active ||
    settings.coverAll !== previous?.coverAll ||
    settings.enhanced !== previous?.enhanced ||
    (!settings.enhanced &&
      (settings.retry || settings.retryAll) !==
        (previous?.retry || previous?.retryAll))
  ) {
    changes.disconnect();
    document.removeEventListener("load", onLoad, true);
    document.removeEventListener("volumechange", onVideoChange, true);
    media.forEach((_, item) => forget(item));
    if (!active) return;
  }
  if (media.size) {
    media.forEach((entry, item) => paint(item, entry));
    return;
  }
  changes.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      "src",
      "srcset",
      "sizes",
      "media",
      "poster",
      "muted",
      "loop",
      "autoplay",
      "controls",
      ...(leetCode ? ["data-track-load"] : []),
      ...(searchPage && !settings.coverAll ? ["class", "style"] : []),
    ],
  });
  document.addEventListener("load", onLoad, true);
  document.addEventListener("volumechange", onVideoChange, true);
  visit(document.documentElement, watch);
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id === chrome.runtime.id && retries.has(message?.imageSource)) {
    const { image, entry } = retries.get(message.imageSource);
    retries.delete(message.imageSource);
    if (
      settings.enhanced &&
      entry.pending &&
      entry.near &&
      !entry.revealed &&
      current(image, entry) &&
      image.complete &&
      image.naturalWidth
    ) {
      respond({
        src: image.currentSrc,
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    } else respond(null);
    return;
  }
  if (message === "site") {
    const skipped = [...media.values()].filter(
      (entry) => entry.skipped && entry.remove,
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
if (document.documentElement) void configure();
else {
  const root = new MutationObserver(() => {
    if (!document.documentElement) return;
    root.disconnect();
    void configure();
  });
  root.observe(document, { childList: true });
}
