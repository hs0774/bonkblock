# bonkblock

A small Manifest V3 extension for Chrome 148+. Cover explicit or suggestive
images and video previews with branded, non-graphic illustrations. Detection
runs on your device.

## Project notes

- [Testing 0.2.5](docs/TESTING.md) — try the Bonk cover, preview scores and compare four models.
- [Current state](docs/CURRENT_STATE.md) — what changed, what passed and what still needs review.
- [Roadmap](docs/ROADMAP.md) — the next decisions about filtering, preferences and replacement art.
- [Future plans](docs/FUTURE_PLANS.md) — the longer-term vision for user control, page customization and optional counterpoints.

## Load locally

If you cloned this repository or downloaded the GitHub source ZIP, run
`npm ci` and `npm run build` from the project folder with Node 22.23.2.
This creates `dist/`. See [Build and verify](#build-and-verify) for tests.

1. Open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select the **dist** folder beside this file.
   If you have a packaged extension ZIP, extract it and select the folder containing
   `manifest.json`. Keep that folder in place.
3. Reload any tabs already open. Pin bonkblock from the Extensions menu for
   quick access to the popup.
4. For Incognito, open bonkblock’s **Details** and turn on **Allow in Incognito**.
   Settings are shared with your regular profile. Leave the switch off if you
   only want regular windows filtered.

To update an unpacked copy, replace the files in the folder Chrome uses,
click **Reload** on the bonkblock card at `chrome://extensions`, then refresh
your open pages. Check that the card shows version 0.2.5.

## Preview a threshold

Open **Test images** beside the slider. Try 1%, 10%, 14% and 45% with
both categories on. The three example rows use recorded scores. Select
or drop several local images to run the packaged model on them instead.
Compare the full frame and center, then try other settings without
changing live filtering. **Visible from** is the first whole threshold
above both scores. Some images stay covered even at 99%.

The preview shows filenames and scores only. It uploads nothing and
saves no results. Clear the files or close the tab when done. Site rules,
unreadable web images and video covers are separate from this preview.

## Try it on a harmless image search

1. Search for landscapes. Open bonkblock and check the hostname at the top.
   **Explicit** and **Suggestive** start on at 65%. Lower the threshold to
   cover more. Changes to categories, threshold and artwork apply across sites.
2. Turn on **Cover all thumbnails on this site**. This covers even harmless
   thumbnails on that exact hostname, including non-search pages. It skips
   classification and retries, regardless of categories or the site’s own blur
   setting. The top switch still pauses bonkblock for the whole hostname.
3. Pick **Spider**, **Glare**, **Gross** (a cartoon pile with flies),
   **Grid** or **Bonk** (the Shiba and mallet logo).
   **Shuffle** uses each style once per round, avoids repeating the
   last style across rounds and keeps the art stable during a scan. Scroll for
   more results and look for the **bonkblock** badge.
4. To view one item, click its cover, wait one second, then click **Reveal now?**
   Enter and Space also work. Escape cancels, and the prompt expires after
   six seconds. A rapid double-click keeps the item covered. Any blur the
   site applies is still up to the site.
5. Turn off **Cover all** to return to normal filtering with single-click
   reveal. New sources in a reused slot get a new check. Set **Cover all**
   separately on each hostname where you want that extra step.

On a mixed feed, leave **Cover all** off. Lower the threshold to catch
more images and raise it if too many harmless images are covered. A 21%
threshold means either view needs a score of 21% or higher. It does not
measure the percentage of inappropriate images that will be caught.
On sites where you want a pause before every thumbnail, keep **Cover all**
on. It skips all retry modes. You can always pause or remove the extension.

## Privacy and limits

The content script runs on ordinary HTTP and HTTPS pages so it can inspect and
cover images automatically. The only named permission is `storage`. Settings
and hostnames you explicitly configure, including in Incognito, live in
`chrome.storage.local`. Samples and scores stay in memory. There is no account,
backend, analytics, remote model, screenshot capture, or image history.

**By default the extension makes no additional requests to image hosts.**
Chrome [blocks canvas reads of many third-party images](https://developer.mozilla.org/en-US/docs/Web/HTML/How_to/CORS_enabled_image).
Unreadable images and failed classifications stay covered. This includes many
harmless images. Reopen the popup to see the count on this page.

Under **Retry third-party images**, both options can send another request
to the original image host. The host can see your IP and the image URL,
including any query parameters. The requests omit cookies and referrers,
refuse redirects and run in Incognito if you enabled the extension there.

- **On this site** and **On all sites** use standard page requests. The
  host can see the page's origin and must allow the page to read the image.
- **Enhanced image detection** is a separate opt-in for all filtered sites.
  It replaces standard retries while enabled. The extension's background
  worker retries eligible images without sending the page's origin. This
  can work when [Chrome blocks a page request](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests).
  Turning it off restores your standard retry choices. To stop all extra
  requests, turn off every retry option for that site.

Enhanced accepts public HTTPS image hosts on the default port. It requests
only a pending image from the current document and returns local scores.
It limits downloads to 5 MiB and four seconds. A failed read, unsupported
format or inconsistent aspect ratio leaves the image covered. A host may
still serve different content of the same shape to a signed-out request.
No images are uploaded to a classifier.

V1 checks top-level `<img>` elements rendered at least 64 × 48 CSS pixels,
including `<picture>` thumbnails. On Google and Yandex, an observed CSS blur
on an image or a nearby ancestor is another reason to keep that image covered.
Server-blurred pixels and separate overlays can lack that signal.

On LeetCode problem pages, normal filtering shows images from
`https://assets.leetcode.com/uploads/` inside the problem description
without scanning or retrying them. Images in comments still follow normal
filtering. **Cover all** also covers the diagrams.

Video previews are hidden by rule. This includes muted, looping and autoplay
videos and players without native controls, so some regular players also get
a cover. Ordinary unmuted players with controls and no autoplay or loop are
left alone. The extension does not analyze video frames or stop playback or
audio. CSS backgrounds, canvases, shadow trees, embedded frames and continuous
animation scanning are outside scope. Busy feeds can take time. Expect missed
matches, false positives and interference from unusual layouts or page scripts.
The original stays in the page and the page can observe DOM changes.

## Future replacement packs

The current build only uses bundled art. A possible next step is an opt-in
folder import with a setup guide and rotation through the collection before
repeating. Users could refresh their own files or manually download a pack
from a link such as MEGA and import it. Keep private files out of the public
repository and browsing activity independent of pack downloads. Automatic
updates, hosted collections and billing are outside V1.

## Architecture and decisions

- **Classifier.** [NSFWJS](https://github.com/infinitered/nsfwjs) MobileNetV2
  supplies five scores. Explicit combines Porn and Hentai. Suggestive uses
  Sexy. The content script samples the full image and a square centered on
  the same decoded pixels, half the shorter side. It skips crops smaller
  than 32 pixels. The full frame preserves context, and the crop can catch
  detail lost when fitting a wide or tall thumbnail into a square. The sum
  for enabled categories must reach the threshold in at least one view.
  Scores from different views are never added. Both results stay in memory
  for threshold and category changes. The second view adds processing time
  and can increase false positives. It requires no additional network request.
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
  permits local WASM and allows HTTPS connections for Enhanced. Only
  bundled scripts and models run. [The retry handler](src/retry.js) checks
  the sender, document, existing host access and settings before fetching.
  Both paths use [the same sampling code](src/sample.js).
  [Worker suspension](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
  means occasional cold starts.
- **Page.** `static/page.css` hides originals at document start while
  `src/content.js` tracks DOM changes, loads, sizes and proximity to the
  viewport. Up to three checks run per page so a slow optional retry can
  overlap with local work. A source or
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
   These are per-view timings including message handling. A two-view image
   uses two inferences. Image loading and queue time are separate.
2. Check category selection, threshold boundaries, loading, resizing,
   infinite scroll, source reuse, and cleanup.
3. Check the art, shuffle, visible attribution, mouse and keyboard reveal,
   double-click protection and exact-host pause across reloads.
4. Verify local preferences, no default refetch, and permitted and refused
   third-party reads after site or global opt-in.
5. Check first-paint masking, translated gallery cards, removal of a search
   page’s blur, playing hover previews and per-site **Cover all**.
6. Check that a center-only match on a synthetic gradient is covered while
   a low-scoring neighbor stays visible, with one opt-in retry at most.
7. Verify Enhanced can read an image denied to a standard retry, keeps failed
   checks covered and never adds a second retry for the same check.
8. Verify preview presets, local files, drag and drop, invalid files and
   clearing. Check that previewing changes neither storage nor network traffic.

`checks/` uses Node tests and a disposable Chromium profile with intercepted
fixture requests. Black test images cross a deliberately low threshold with
the real model. This exercises the whole path without explicit material.
Real-world precision and recall remain unmeasured.
