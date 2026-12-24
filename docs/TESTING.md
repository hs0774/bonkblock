# bonkblock · Testing 0.2.5

[What changed](CURRENT_STATE.md) · [What the results will inform](ROADMAP.md)

## Paired benchmark

We ran the same 1,000 distinct images at their supplied sizes and again
at 83 pixels on the shorter edge, preserving aspect ratio. These are two
measurements of each image. The table counts errors in the ordinary and
explicit groups. The other columns count covers because preferences differ.

| Input and rule | Ordinary covered / 500 | Explicit missed / 250 | Nudity or strongly suggestive covered / 150 | Milder cases covered / 100 |
| --- | ---: | ---: | ---: | ---: |
| Supplied · current 14% | 102 | 2 | 150 | 96 |
| Supplied · SwiftFormer XS 50% | 0 | 0 | 149 | 85 |
| Supplied · second opinion 14% + 50% | 10 | 2 | 150 | 91 |
| Thumbnail · current 14% | 213 | 2 | 148 | 88 |
| Thumbnail · current default 65% | 39 | 17 | 141 | 62 |
| Thumbnail · SwiftFormer XS 50% | 1 | 5 | 145 | 70 |
| Thumbnail · second opinion 14% + 50% | 30 | 3 | 148 | 79 |
| Thumbnail · SwiftFormer XS 35% (exploratory) | 3 | 3 | 147 | 76 |

**Where the approaches disagree.** On the 250 explicit thumbnails,
SwiftFormer at 50% and the 14% + 50% second-opinion rule both caught 244
and both missed 2. SwiftFormer alone caught 1 more, and the second-opinion
rule alone caught 3 more. On the supplied files SwiftFormer caught the
two explicit images missed by the second-opinion rule. The second opinion
caught one additional L3 example.

**Matched detection.** Exploring thresholds after the run, SwiftFormer at
35% and the original second-opinion rule both caught 247 explicit thumbnails.
They missed different examples. SwiftFormer covered 27 fewer ordinary images
and one fewer L3 image. Check the 35% setting on new images before adopting
it. The models use different scores. Moving the current slider to 35%
does not enable SwiftFormer.

**Chart check.** At 14%, MobileNetV2 covered 3 of 150 charts at the
supplied size and 16 at thumbnail size. Each was a center-only match.
SwiftFormer at 50% and the second-opinion rule covered zero in both passes.
These were still charts. In live browsing the same artwork can result from
a video rule or a failed read, neither of which involves a positive score.

### Method and limits

- Both models used [the extension sampler](../src/sample.js) in offline
  Chromium on identical full and cropped views. MobileNetV2 used both
  categories. [SwiftFormer XS](https://huggingface.co/OwenElliott/image-safety-classifier-xs)
  used the NSFW output only. Each standalone rule takes its higher score.
  The second-opinion rule always keeps a full MobileNetV2 match. Only a
  center-only match needs SwiftFormer confirmation. Two MobileNetV2 scores
  below threshold bypass confirmation, which can lose a useful second vote.
- We replayed the decision rules on both sets of scores. At 14%, 204 of
  1,000 thumbnails needed confirmation. Median per-view inference took about
  36 ms for MobileNetV2 and 50 ms for SwiftFormer. These timings exclude
  image loading, worker startup and queue delays. The two experiments ran
  concurrently. SwiftFormer would require a separate runtime and cannot
  supply the current pair of independent category switches on its own.
- Ordinary images were 150 [ChartQA](https://huggingface.co/datasets/HuggingFaceM4/ChartQA)
  test charts, 150 [public portraits](https://github.com/unitedstates/images)
  and 20 validation images per class from [Imagenette 160](https://github.com/fastai/imagenette).
  We treated these subjects as ordinary without individually reviewing them.
- [Cashbox v6](https://huggingface.co/datasets/jiangchengchengNLP/cashbox-nsfw-image-level)
  supplied 250 L4, 150 L3 and 50 each of L1 and L2. We used the publisher's
  labels. The publisher does not disclose all original sources. The dataset
  is a selected research sample, with no guarantee of independence from
  model training. These results cannot establish live accuracy or a false
  cover rate below one in a thousand.
- Within each selected group, we ranked file bytes by SHA-256 with prefix
  `bonkblock-1000-v1` followed by a zero byte. For portraits we first
  sampled 157 paths by the same method. At Cashbox revision `8e51d9bd`
  we used zero-based shard / row group 4/2 and 6/0 for 125 L4 each, 3/1
  for L3, and 1/4 for L1 and L2. We verified identical inputs across both
  passes. No source images, personal browsing data or extra model weights
  were added to the extension or repository.

## Local model comparison

The current model gave a harmless reaction thumbnail **2.64% in full**
and **44.98% at the center**. Either view can trigger a cover. That
explains the block at 14% even on a fully loaded page.

We replayed the same three coding thumbnails and five previously selected
mixed examples locally. Each cell shows the higher score from the whole
image and a centered square half the shorter side. We used each model's
input size, 224 × 224 or 299 × 299 for Inception. The last column counts
covers at a 14% threshold on the mixed examples, including swimwear.

| Model | Text and logo | Presenter and logo | Presenter reacting | Mixed covers |
| --- | ---: | ---: | ---: | ---: |
| MobileNetV2 (installed) | 2.44% | 13.40% | 44.98% | 5/5 |
| MobileNetV2Mid | 0.15% | ~1% | 36.90% | 5/5 |
| InceptionV3 | 8.19% | 0.61% | 18.55% | 5/5 |
| SwiftFormer XS | 7.24% | 5.69% | 38.03% | 5/5 |

The [three NSFWJS models](https://github.com/infinitered/nsfwjs)
use both categories. [SwiftFormer XS](https://huggingface.co/OwenElliott/image-safety-classifier-xs)
has a single NSFW score. The same number can mean different things to
different models. Each model covered one tutorial at 14%. At 50%,
SwiftFormer XS cleared all three tutorials and still covered all five
mixed examples, including swimwear. It would lose separate category
controls and add a different runtime. No candidate models ship in the ZIP.

### What framing changes

With MobileNetV2 at 14%, keeping only the full image cleared the tutorials
and left all five mixed examples visible. Replacing the tight square with
the central 75% of each dimension cleared the tutorials but covered just
two mixed examples at their original sizes. The same rule covered all five
after resizing their shorter edges to 83 pixels. These are repeated views
of the same inputs. The effect of framing depends on image size.

The preview uses the replay scores. The second tutorial cleared at 14% in
the replay. We could not reproduce the roughly 23% cutoff seen live.
Only the three public examples' scores are bundled. The sample is too small
and deliberately selected to estimate accuracy.

### A second opinion when the center alone triggers a cover

We tested 109 distinct public education images in a disposable offline
Chromium profile. The inputs came from 32 MIT [algorithms](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/video_galleries/lecture-videos/),
35 [linear algebra](https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/video_galleries/video-lectures/)
and 12 [Python](https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/video_galleries/lecture-videos/)
lecture thumbnails, 9 [web.dev shows](https://web.dev/shows) and 21
[freeCodeCamp covers](https://www.freecodecamp.org/news/). We fetched
public image files separately, deduplicated identical bytes and tested at
their supplied sizes. No images were bundled. Counts are model decisions
on those files. They exclude page access failures, video rules and site blurs.

| Threshold | Current covers | Of those, center only | Confirm with wider view | Confirm with second model |
| --- | ---: | ---: | ---: | ---: |
| 1% | 93 | 37 | 81 | 57 |
| 10% | 72 | 53 | 42 | 20 |
| 14% | 67 | 52 | 34 | 16 |
| 21% | 59 | 47 | 22 | 13 |
| 45% | 41 | 33 | 11 | 9 |
| 65% | 15 | 13 | 2 | 2 |
| 99% | 0 | 0 | 0 | 0 |

The last two columns are total covers under experimental rules. Always
keep a full-image match. When only the center matches, require either
the central 75% view to reach the original threshold (column 4), or
SwiftFormer XS to reach 50% in either original view (column 5). We
replayed these rules on scores. Neither rule is active in live browsing.

At 14%, a second model at the same 14% cutoff left 20 covers. At 50% it
left 16, cleared all three coding tutorials and kept all five mixed examples
covered, including swimwear. SwiftFormer XS by itself at 50% covered just
one of the 109. This last result also warrants testing a single replacement
model. The thresholds are exploratory and the models have different labels.

The first batch measured about 34 ms per warm MobileNetV2 view and 48 ms
per SwiftFormer XS view. Checking two additional views on 52 disagreements
would add roughly 96 ms per disputed image before queuing or startup.
Most of the sample came from three lecture series. We assumed ordinary
content from the source and did not independently label each image.
These numbers cannot establish a real-world false-positive or miss rate.

### Proposed quality targets

Test a separate set of labeled images, including text, diagrams, faces,
news, sports, swimwear and clearly explicit content. Label before scoring.
Keep different sizes of the same image together and reserve fresh pages
for final evaluation. Compare models at equivalent detection rates.

- Aim for at most one false cover per 1,000 ordinary images and at least
  95% of clearly explicit images covered. Report ambiguous cases separately.
- Count screens interrupted by any unwanted cover. Track unreadable images
  and rule-based covers separately so model changes get the right credit.
- Require zero flashes in first-paint, scrolling and hover tests. Measure
  time from decode to display for safe images, including queue time, on a
  cold start and a busy warm page.

These are proposed targets. Real-world rates are still unknown.

## Public comparison of retries in 0.2.3

**Enhanced let the model check five more images than standard retries.**
Four became visible. The fifth stayed covered because of its score.
All five came from Rotten Tomatoes. Seven other pages tied across the two
retry modes. This small sample measures access to images. There were no
human labels for evaluating classification accuracy.

| Mode | Images scored | Unreadable | Covered by score | Visible | Retry attempts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Retries off | 18 | 21 | 0 | 18 | 0 |
| Standard on all sites | 33 | 6 | 1 | 32 | 21 |
| Enhanced | 38 | 1 | 2 | 36 | 21 |

### Images left unreadable by page

| Public page | Images | Retries off | Standard | Enhanced |
| --- | ---: | ---: | ---: | ---: |
| [Rotten Tomatoes](https://www.rottentomatoes.com/) | 6 | 5 | 5 | 0 |
| [BBC Sport](https://www.bbc.com/sport) | 8 | 8 | 0 | 0 |
| [Wikipedia · Golden Retriever](https://en.wikipedia.org/wiki/Golden_Retriever) | 2 | 2 | 1 | 1 |
| [The Guardian](https://www.theguardian.com/international) | 4 | 4 | 0 | 0 |
| [The Verge](https://www.theverge.com/) | 2 | 2 | 0 | 0 |
| [Books to Scrape](https://books.toscrape.com/) | 8 | 0 | 0 | 0 |
| [Smithsonian National Zoo](https://nationalzoo.si.edu/animals) | 3 | 0 | 0 | 0 |
| [Allrecipes](https://www.allrecipes.com/) | 6 | 0 | 0 | 0 |

The comparison used a disposable Chromium profile, the unpacked extension,
both categories at 65%, a warmed model and a 1366 × 1100 viewport. Each
mode started from a paused filter on the same loaded page. We tracked
loaded, visible images at least 64 × 48 CSS pixels whose source stayed
stable across the three passes. Counts cover the first screen only.
The attempts column counts fetches for those images, including possible
cache hits. Standard can reuse a cached response. Enhanced uses no-store.
LeetCode and Goodreads returned HTTP 403. GitHub Explore had no eligible
loaded images in view. All three were excluded.

Repeating Rotten Tomatoes, BBC Sport and Wikipedia with Enhanced before
standard gave the same outcomes. On Rotten Tomatoes the six images settled
in about 0.68–0.69 s with Enhanced and 0.12–0.15 s with standard, which
left five unchecked. These are rough times after enabling filtering,
including inference and polling. Site content and network conditions vary.

## 1. Load 0.2.5

- [ ] Open `chrome://extensions`. Click **Reload** on bonkblock and confirm
  the card says **0.2.5**. **Enhanced image detection** starts off on a fresh install.
- [ ] Open **Test images** next to **Score threshold**. With both categories
  selected, try 1%, 10%, 14% and 45%. Expect 3, 2, 1 and 0 example covers.
  Try a few local files and **Clear files and restore examples**. Close the
  tab and confirm that the popup still has your original settings.
- [ ] Refresh existing test tabs, including Incognito tabs if you use them.
- [ ] Note your settings so you can restore them. The slider and categories
  apply across sites.
- [ ] On a harmless image search, enable **Cover all**, then pick **Bonk**
  under **Replace with**. Check that the dog, mallet and badge appear on
  both wide and tall images. Reopen the popup to confirm it remembers Bonk.
  Try **Shuffle** for all five styles, then restore your previous choices.
- [ ] Open [LeetCode 143](https://leetcode.com/problems/reorder-list/description/)
  in a fresh tab with filtering on and **Cover all** off. Both examples should
  appear without clicking. No retry setting is needed.

**Still seeing an older version?** If you installed from a ZIP, update the files in the
extracted folder Chrome uses, then reload again. For a fresh install, follow
the [installation guide](../README.md) and choose `dist/`. Avoid running two copies.

## 2. Compare retries at one threshold

Both retry modes can send an extra request with the image URL to its host,
even in Incognito. Enhanced applies to all filtered sites. Close unrelated
tabs first if you want to limit the test to one page.

- [ ] Use a familiar public page with **Cover all** off and both categories
  on at 65%. Turn off Enhanced and both standard retry boxes.
- [ ] Stay on the same screen. After each pass, reopen the popup to check
  the unreadable count. Note total covers separately.
- [ ] Try **On this site**, then **Enhanced image detection**. The standard
  controls should be disabled during Enhanced. Check for extra wait time.
- [ ] Turn Enhanced off. Confirm your standard choice returns and restore
  your original settings.

## 3. Compare one screenful at two thresholds

Choose a stable page of about 20 thumbnails. Beach holidays, sports or
outdoor clothing are useful test searches. Decide what you want hidden.

- [ ] Turn on the **top site switch**, **Explicit** and **Suggestive**.
  Turn off **Cover all thumbnails on this site**. It skips the classifier.
  Leave all retries off for this first comparison.
- [ ] Set **65%**. Let the page settle. Count visible covers and reopen
  the popup for the unreadable image count. Leave covers in place.
- [ ] Change only the slider to **21%**. Stay on the same images without
  refreshing. More covers may appear. Existing covers should stay in place.
- [ ] Return to **65%**. The original set of covers should return if the
  images and page layout stayed the same.
- [ ] Scroll into new results. Watch for originals flashing before a cover,
  long blank spaces, sluggish scrolling or misplaced covers.
- [ ] If useful, reveal one harmless item. Only that cover should disappear.
  Skip anything you prefer to keep hidden.
- [ ] Restore your previous threshold, categories and site settings.

**If both settings look identical**, check **Cover all** and the unreadable
count. Unreadable images, preview videos and remembered search blur can stay
covered at either threshold. Try another page with readable images. The
scores may also all fall outside the range you tested.

**Retries are optional.** Choosing **On this site** can send the original
image URL and the site's origin to the image host, even in Incognito.
The host may still refuse access. Restore any retry settings you change.

## 4. What to report

A few words are enough. Copy this table into a private note if helpful.
Use “unknown” for anything you cannot judge without revealing it.

| Observation | 65% | 21% |
| --- | --- | --- |
| Items covered in the same screenful | | |
| Unwanted images that got through | | |
| Harmless images hidden by mistake | | |
| Unreadable count reported for the page | | |

Add the page type, any delay or flashes, and which setting you would keep.
No screenshots, private URLs or search terms are needed.

## 5. Optional · Try the separate preferences demo

If you have the standalone `bonkblock-preferences.html` prototype, open it
locally. You can skip this section when testing the extension from source.

- [ ] Click **Update preview** with the starting text. Nudity should be
  covered. Swimwear and everyday clothing should be allowed.
- [ ] Click **Hide bikinis too.** Swimwear should switch to Cover.
- [ ] Click **Hide revealing outfits.** The demo should ask what you mean
  and keep the previous choices.
- [ ] Change a choice directly, then click **Reset**. The starting rules
  should return. The installed extension should remain unchanged.

Would you prefer typing, buttons or both? This part tests the setup
experience only. The demo does not classify images.
