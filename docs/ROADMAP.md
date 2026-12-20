# bonkblock · Roadmap

**Stay quiet during ordinary browsing. Make a real block unmistakable.**

Count interruptions from unreadable media and video rules alongside
incorrect model decisions. To the person browsing, all three can hide
something they wanted to see. On a site where every thumbnail is a temptation,
**Cover all** already adds a pause. The harder problem is a mixed feed where
someone wants to see most posts.

[Current build and evidence](CURRENT_STATE.md) · [Personal test checklist](TESTING.md)

## Now · Review filtering and optional retries in 0.2.4

- [x] Compare four local classifiers on the same thumbnails and add a
  [threshold preview](TESTING.md#local-model-comparison).
- [x] Replay two rules for center-only matches on 109 educational images.
- [x] Compare SwiftFormer XS alone with a second opinion for disputed
  crops on [1,000 images at two sizes](TESTING.md#paired-benchmark).
- [ ] Check SwiftFormer at 35% and 50% on fresh thumbnails, including
  video titles, group photos and difficult mixed feeds. Test delay on busy
  pages and address the loss of separate category controls before switching.
- [ ] Count unreadable covers and rule-based video covers separately on
  ordinary screens. Changing the model cannot remove those interruptions.

- [x] Test Enhanced against standard retries on [public pages](TESTING.md).
  The extra reach varied by site. Keep Enhanced off by default.
- [ ] Check a familiar mixed feed with a fixed threshold. Compare unreadable
  counts and wait times before judging model accuracy.

- [ ] Try normal filtering at 65% and 21% on the same mixed page. Record
  missed images, harmless covers, unreadable images and noticeable delays
  separately.
- [ ] Decide whether the extra catches justify the extra covers and processing
  time. Keep 65% as the default during the comparison.
- [ ] Try the standalone preference preview. Decide whether typing, buttons
  or a combination feels clearest.

**Decision to make next** — If most unwanted covers come from unreadable
images, investigate image access first. If the model scores swimwear above
nudity, changing the threshold alone cannot solve that problem. If the delay
is the main issue, measure busy feeds before adding another model.

## Next · Separate three visual categories

Start with a small, editable set of choices. For example, someone who wants
to avoid nudity but keep ordinary beach photos could choose the following.

| Category | Example preference |
| --- | --- |
| Nudity | Cover |
| Swimwear, including bikinis | Allow |
| Everyday clothing | Allow |

1. **Check what the model can recognize.** Compare the current model with a
   local alternative on fresh examples across the three categories. Include
   different skin tones, body types, lighting, image sizes and framing.
   Record misses and unwanted covers per category, model size, startup time
   and processing time on a busy page. A percentage of visible skin alone
   cannot distinguish these categories.
2. **Test the hard cases.** Decide how to handle uncertain results,
   unreadable images and photos containing multiple people. The demo gives
   Cover priority when two rules apply. That choice still needs review.
3. **Connect the controls only when the results support them.** Keep direct
   Cover and Allow controls available. Consider keeping the existing slider
   under advanced settings. Avoid promising a swimwear exception until it
   works on images outside the examples used for development.

## Later · Let people describe their preferences

A person could type “Hide nudity, but bikinis are fine,” see the proposed
rules and follow up with “Hide bikinis too.” Ambiguous wording should prompt
a question and leave existing choices intact. Show the final rules before
saving them locally.

The offline demo explores that interaction. If simple phrases prove too
limited, evaluate an optional on-device language model during setup.
Keep the buttons usable without a model download, API key or account.
A language model can help interpret a sentence. Image recognition still
needs its own evaluation.

## Later · More variety in replacement art

- Explore selecting a local folder, previewing the collection and refreshing
  it manually. Include a short setup guide and a way to clear the collection.
- Rotate through the entire collection before repeating. For testing,
  consider about 24 images for a screen and 150–200 for a long gallery.
  Actual needs depend on the layout.
- A manually downloaded pack could be imported the same way. Keep browsing
  independent of file hosts and keep private images out of the public repo.

## Boundaries

Keep the extension small, with on-device classification, local settings and
non-graphic bundled art. More specific personal traits are deferred.
Hosting, automatic pack updates, billing, accounts, analytics and cloud
classification are outside this plan. Revisit any new data sharing explicitly
before implementation.
