# bonkblock · Current state

**0.2.5 adds the Bonk replacement.** See the
[model comparison, eight-site retry test and checklist](TESTING.md).
The [roadmap](ROADMAP.md) covers the decisions that depend on that review.

| Item | Status | What changed |
| --- | --- | --- |
| 0.2.0 | Reviewed | Immediate masking, preview covers, site controls and replacement styles |
| 0.2.1 | Built and tested locally, personal review pending | A second look at the center of a thumbnail before showing it |
| 0.2.2 | Confirmed on LeetCode 143 at 1% and 99% | Show LeetCode problem diagrams automatically |
| 0.2.3 | Tested in isolated Chromium, personal review pending | Optional background retry for unreadable images |
| 0.2.4 | Tested in isolated Chromium, personal review pending | Test images and thresholds without changing live settings |
| 0.2.5 | Tested in isolated Chromium, personal review pending | Choose the Shiba and mallet logo or see it in Shuffle |
| Preferences demo | Standalone prototype, personal review pending | Try a sentence, correct it and preview three rules |

The repository contains the source for 0.2.5. [Build it locally](../README.md#build-and-verify)
to generate the unpacked extension. The preferences prototype and packaged
ZIP are separate. There is no Chrome Web Store release.

## What changed after 0.2.0

In 0.2.5 **Bonk** reuses the bundled logo in the popup and on covers.
Shuffle cycles through five styles. Spider remains the default and
existing style selections stay in place. Detection and retries are unchanged.

In 0.2.4 the popup opens **Test images**. Three recorded examples explain
the threshold. Selected files use the same sampling code, worker and score
calculation as live filtering. The preview changes no settings, stores no
files and needs no new permission. A small comparison found that all four
models covered one harmless tutorial at 14%. On 109 public educational
images, a [second opinion for center-only matches](TESTING.md#a-second-opinion-when-the-center-alone-triggers-a-cover)
reduced covers from 67 to 16 at 14%. A [1,000-image comparison](TESTING.md#paired-benchmark)
found that thumbnail size changed the outcome. At the same observed
explicit detection rate, SwiftFormer XS alone at an exploratory 35%
covered 3 of 500 ordinary thumbnails, versus 30 using a second opinion.
Test on fresh images before changing live filtering. Neither approach
addresses unreadable photos or rule-based video covers. The packaged
model, defaults and permissions are unchanged.

In 0.2.3 Enhanced replaces standard retries across filtered sites only when
selected. Existing settings stay intact. It uses the existing site access
and permits the extension worker to make HTTPS requests. The model and
threshold are unchanged. See [privacy and limits](../README.md#privacy-and-limits).
In a small public sample, unreadable covers fell from 21 to 6 with standard
retries and to 1 with Enhanced. All five additional checks came from one site.

On LeetCode 143, both examples showed “Couldn’t check this image” on a fresh
page. LeetCode serves diagrams from a separate origin. In 0.2.2 normal
filtering skips images from `https://assets.leetcode.com/uploads/` inside the
problem description. Comments still get checked and **Cover all** takes
priority. If LeetCode changes its description marker, normal filtering resumes.

A wide or tall thumbnail can lose important detail when the extension fits it
into a 224 × 224 square. On mixed pages that left some images visible even with
a low threshold. [The content script](../src/content.js) now checks two views.

1. The whole thumbnail keeps the surrounding context.
2. A centered square, half the shorter side of the source image, gives the
   model a closer look. The extension skips this step for crops under 32 pixels.

Either view can trigger a cover. Each view gets its own score. With a 21%
threshold, two scores of 12% each leave the image visible. One score of 22%
covers it. The extension reuses the same decoded image and keeps scores in
memory so slider changes need no new image request.

The model, default threshold (65%), toggle meanings and permissions stayed
the same. Two views take roughly twice the inference work and can increase
false positives. The center crop can still miss something near an edge.

## What the slider measures

The bundled [NSFWJS MobileNetV2 worker](../src/worker.js) produces five
scores. **Explicit** counts Porn and Hentai. **Suggestive** counts Sexy.
Neutral and Drawing contribute nothing. For each view, bonkblock adds the
enabled scores and [compares the result](../src/settings.js) with the slider.
Lower values cover more. A setting of 21% says nothing about the percentage
of unwanted images the extension will catch.

## What the checks showed

Both categories were on for this comparison of five distinct, deliberately
selected examples. The counts describe which images got covers.

| Threshold | 0.2.0 full image | 0.2.1 full image and center |
| --- | ---: | ---: |
| 21% | 0 of 5 | 5 of 5 |
| 65% | 0 of 5 | 1 of 5 |

One swimwear example scored 47.13% in 0.2.1, higher than an explicit example
at 34.22%. A single cutoff cannot hide the latter while allowing the former.
These examples helped choose the crop. A separate set of ordinary and
sensitive images is still needed to estimate how often it gets things wrong.
The private examples stayed out of the repository and ZIP.

- All 23 automated checks passed along with type checking, lint and ZIP
  verification. The [browser tests](../checks/chromium.mjs) use synthetic
  images and intercepted requests. They cover cropping, retries, scrolling,
  source changes, video previews, reveal, LeetCode diagrams and settings.
- A local Chromium run on 0.2.1 measured about 431 ms for the first request
  and 39 ms for a typical warm request per view. Image loading and waiting
  behind other thumbnails add time.
- The settings demo passed desktop and narrow-screen interaction checks
  offline. It only recognizes a small set of English phrases. It cannot
  scan pictures or change the installed extension.

## 0.2.0 reference

- **Mixed pages** use normal filtering. Images stay hidden while waiting for
  a decision. Unreadable images and failed checks keep a branded cover.
  Click or use the keyboard to reveal one item.
- **Cover all thumbnails on this site** skips scoring and retries for that
  hostname. Reveal requires a click, a one-second pause and confirmation.
  The top site switch pauses either mode. The site's own blur is independent.
- **Appearance** includes Spider, Glare, Gross, Grid and Shuffle. Shuffle
  uses all four illustrations before repeating.
- **Scope** includes ordinary top-level images rendered at least 64 × 48 CSS
  pixels and common hover videos. Video covers follow playback and control
  settings. Video frames, CSS backgrounds, embedded frames, canvases and
  shadow trees can escape detection.
- **Privacy** stays local. Retry is optional and off by default. An enabled
  retry can send the original HTTPS image URL and the site's origin to the
  image host, even in Incognito. See the [installation and privacy guide](../README.md).
