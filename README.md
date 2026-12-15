# bonkblock

A small Manifest V3 extension for Chrome 148+. Cover explicit or suggestive
images with a spider, a pair of glaring eyes, or a grid. Each cover carries a
**bonkblock** badge. Hover or focus it for the reveal hint. Click, press Enter,
or press Space to uncover that image. A different image in the same slot gets
a new check.

## Load locally

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the **dist** folder beside this file.
   If you have the ZIP, extract it first and select the folder containing
   `manifest.json`. Keep that folder in place.
3. Reload any tabs already open. Pin bonkblock from the Extensions menu for
   quick access to the popup.

Both categories start on at 65%. Lower the threshold to cover more. The top
switch pauses filtering for the exact hostname, including across reloads.
The two category switches, threshold and artwork apply across sites.

## Privacy and limits

The content script runs on ordinary HTTP and HTTPS pages so it can inspect and
cover images automatically. The only named permission is `storage`. Settings
and the hostnames you explicitly pause or grant retries live in
`chrome.storage.local`. Samples and scores stay in memory. There is no account,
backend, analytics, remote model, screenshot capture, or image history.

**By default the extension makes no additional requests to image hosts.**
Chrome [blocks canvas reads of many third-party images](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image).
Unreadable or failed images stay visible. The popup reports skipped images
on the current page. Optional **Retry third-party images on this site** can
request the same HTTPS image again, including its query string, using normal
[CORS rules](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests).
The host can see your IP and the site's origin. The request omits credentials
and the Referer header, refuses redirects, and still needs the host's
permission to read pixels. No image is sent to a classification service.

V1 checks ordinary top-level `<img>` elements at least 64 × 48 pixels in
both source and rendered size. This includes `<picture>` thumbnails. CSS
backgrounds, shadow trees, frames, video and continuous animation scanning
are outside scope. Busy feeds can take time, originals can flash, and unusual
layouts or page event handlers can interfere. Expect both missed matches and
false positives. The original stays in the page and the page can observe DOM
changes. This is a personal browsing aid.

## Architecture and decisions

- **Classifier.** [NSFWJS](https://github.com/infinitered/nsfwjs) MobileNetV2
  supplies five scores. Explicit combines Porn and Hentai. Suggestive uses
  Sexy. The sum for enabled categories must meet the selected threshold.
  This score is a heuristic. The small bundled model is about 3.6 MB, and
  the whole unpacked build is about 5.8 MB. Larger models would need to
  demonstrate better results on representative thumbnails to justify more
  memory and startup time.
- **Worker.** `src/worker.js` lazy-loads one model per worker lifetime.
  Chrome 148's [structured cloning](https://developer.chrome.com/blog/structured-clone-messaging)
  carries 224 × 224 ImageData without URL forwarding or base64 conversion.
  A single-threaded [TensorFlow.js WASM backend](https://github.com/tensorflow/tfjs/tree/master/tfjs-backend-wasm)
  works in the service worker. The threaded backend tried to create blob
  workers here and failed. This avoids per-tab models, UI-thread inference
  and a separate offscreen page. The [extension CSP](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)
  permits local WASM and confines extension-page connections to self.
  [Worker suspension](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
  means occasional cold starts.
- **Page.** `src/content.js` tracks DOM changes, load events, size changes and
  proximity to the viewport. One scan runs at a time per page. A source or
  element change invalidates pending results. `src/cover.js` anchors a button
  over the original. `src/art.js` supplies the same local SVG drawings to
  covers and previews. `src/popup.js` and `src/settings.js` manage preferences.
- **Build.** `build.mjs` bundles the selected model, scripts, WASM and notices
  alongside the manifest, icons and popup files in `static/`. Only `dist/`
  is loaded into Chrome. The parent application is independent.

## Build and verify

Run from this directory under Node 22.23.2. NSFWJS 4.4.0 declares exactly
Node 22.13.0, so npm may issue an engine warning. Build and tests passed on
22.23.2.

```sh
npm ci
npm run build
npx playwright install chromium --no-shell
npm run typecheck
npm run lint
npm test
```

V1 acceptance follows the implementation order.

1. Run the real model under extension CSP. The browser check reports first
   request time and the median of 11 warm messages. On this Mac with headless
   Chromium 160, typical results were 0.3–0.6 seconds first and 35–41 ms warm.
   These include message handling and exclude image loading and queue time.
2. Check category selection, threshold boundaries, loading, resizing,
   infinite scroll, source reuse, and cleanup.
3. Check all three styles, visible attribution, per-image mouse and keyboard
   reveal without link navigation, and exact-host pause across reloads.
4. Verify local preferences, no default refetch, and both permitted and
   refused third-party reads after opting in.

`checks/` uses Node tests and a disposable Chromium profile with intercepted
fixture requests. Black test images cross a deliberately low threshold with
the real model. This exercises the whole path without explicit material.
Real-world precision and recall remain unmeasured.
