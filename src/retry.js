import { sample } from "./sample.js";
import { settingsFor } from "./settings.js";

const limit = 5 * 1024 * 1024;
const imageType = /^image\/(jpeg|png|webp|gif|avif|bmp)(?:;|$)/i;

export function eligible(url, page) {
  return (
    url.protocol === "https:" &&
    url.origin !== page.origin &&
    !url.username &&
    !url.password &&
    !url.port &&
    /\.[a-z][a-z0-9-]+$/i.test(url.hostname) &&
    !/\.(localhost|local|internal|lan|home|arpa|onion)$/i.test(url.hostname)
  );
}

// Bound the actual body even when Content-Length is missing or inaccurate.
async function readImage(url) {
  const options = {
    targetAddressSpace: "public",
    signal: AbortSignal.timeout(4000),
  };
  const response = await fetch(url, {
    ...options,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
  });
  const type = response.headers.get("content-type") ?? "";
  if (
    !response.ok ||
    !imageType.test(type) ||
    Number(response.headers.get("content-length")) > limit
  ) {
    await response.body?.cancel();
    throw new Error("Invalid image");
  }
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > limit) {
      await reader.cancel();
      throw new Error("Image too large");
    }
    chunks.push(value);
  }
  return createImageBitmap(new Blob(chunks, { type }));
}

// Ask the originating document for a one-use, still-current image. Never
// accept a URL in a runtime request or return fetched pixels to the page.
export async function retryViews(id, sender) {
  if (sender.frameId !== 0 || !sender.documentId || !sender.tab?.id) return;
  const page = new URL(sender.url);
  if (
    !["https:", "http:"].includes(page.protocol) ||
    sender.origin !== page.origin
  )
    return;
  const source = await chrome.tabs.sendMessage(
    sender.tab.id,
    { imageSource: id },
    { documentId: sender.documentId },
  );
  if (!source?.src || !(source.width > 0 && source.height > 0)) return;
  const url = new URL(source.src);
  if (!eligible(url, page)) return;
  if (!(await chrome.permissions.contains({ origins: [url.origin + "/*"] })))
    return;
  const settings = await settingsFor(page.hostname);
  if (
    settings.enhanced !== true ||
    settings.disabled ||
    settings.coverAll ||
    !(settings.explicit || settings.suggestive)
  )
    return;

  const bitmap = await readImage(url);
  try {
    // Anonymous responses can be placeholders. Allow for density rounding.
    const expected = (source.width * bitmap.height) / source.height;
    if (Math.abs(bitmap.width - expected) > Math.max(2, expected * 0.02))
      return;
    return sample(bitmap);
  } finally {
    bitmap.close();
  }
}
