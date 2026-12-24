# BonkBlock: Future Plans

BonkBlock starts as an image blocker, but its AI feature is Stage 1 of a broader idea: **a personal layer for deciding what the web shows you.** The user describes what they want in plain language. AI turns that intent into settings they can inspect, edit, and undo. The browser applies those settings to their view only. Users can change their minds by describing what should change, not by learning a rule syntax.

## Engineering example: thumbnail flash (fixed)

In real use, I saw the preview before BonkBlock hid it. That defeated the purpose even though the model made the right call. I fixed the flash. The lesson: test whether the user ever sees the image, not just whether the extension eventually blocks it.

## Later · Optional local replacement packs

When revisiting [replacement variety](ROADMAP.md#later--more-variety-in-replacement-art),
explore loading user-provided packs, including gore or trypophobia patterns,
for people who want a stronger deterrent or have grown used to the bundled
artwork. Keep the bundled styles non-graphic. Let people opt in to each
pack, choose whether to include it in Shuffle and remove it locally.

## Later · Fewer interruptions on ordinary pages

When filtering work resumes, check both unwanted images that slip through
and harmless images that still get covered. Separate model errors from failed
reads and video rules before changing thresholds.

The [paired benchmark](TESTING.md#paired-benchmark) favors testing one
stronger local model first. Revisit a second opinion for crop-only matches
if it catches enough extra material at the same unwanted-cover rate to
justify its size and delay. Keep originals hidden while deciding.

An unreadable photo or a chart rendered as a looping video can get the same
art as a positive match. Test a quieter, labeled cover for unchecked media
so a failed check is easy to understand. Keep one-item reveal available.
Measure interruptions and flashes on mixed feeds before changing defaults.
Any video change must preserve first-paint protection on hover previews.
Keep network retries opt-in and avoid site-wide exceptions.

Revisit local page context only if [image-only tests](TESTING.md#local-model-comparison)
still show frequent false positives on everyday pages. Test whether context
helps resolve weak, conflicting scores without asking people to maintain
site settings. A familiar publisher can host compromised or user-submitted
content. Keep scanning eligible images and preserve strong matches, observed
site blurs, unreadable-image protection and **Cover all**. Keep browsing
history and search terms out of storage. Verify on fresh mixed pages before
shipping any change.

## Later: personal moderation and page customization

- Let people say things like “Keep blocking explicit images, but stop flagging gym photos.” Preview the proposed rule and let them adjust its scope, pause it, or undo it. Simple word substitutions can run as exact rules; use a model when the request needs context.
- Let users hide, blur, or replace content. A neutral cover and a jarring, user-chosen replacement serve different goals. Preview replacements and make intense modes opt-in. The same engine could support playful page rewrites, but BonkBlock should stay focused on blocking for now.
- Make it possible to broaden what people see, not only filter it out. An opt-in “Show me a counterpoint” on an article or X post could put one well-sourced response next to the original. For video, anchor it to the specific claim and timestamp where available. Keep the original intact, link the evidence, and don't manufacture a “both sides” answer where the evidence is one-sided.

## Longer term · One place to control browser tools

Explore a single extension with optional tools and one place to tell it what to do. Keep ordinary buttons available for frequent actions. Let people enable just the tools they want and ask for access when a tool needs it.

- **One-time actions.** “Read this article aloud” starts narration. “Speed up this video” affects the current player. Both should have visible controls to pause or change the action.
- **Saved preferences.** “Play YouTube videos at 1.5×” or “Block ads on this site” could become a rule. Preview where it applies and let the user choose whether to remember it. Make saved rules easy to find, change and undo.
- **Screen recording.** “Record this tab” opens a capture preview. Start only after the user confirms the source and audio choices. Keep a visible stop button and let the user decide where to save or share the recording.
- **Optional local chat.** Start with questions about selected text and requests to adjust settings. Show what page content the assistant can see. If a request is ambiguous, ask a short follow-up before changing anything.

A useful test for this idea is whether someone can say “Read this article aloud at 1.25×,” then “Use that speed for articles here from now on,” and later undo the site preference without affecting video playback.

## Later · Screenshot Redactor

The goal is to hide private details before sharing a screenshot, with as few taps as possible. Explore Screenshot Redactor as a standalone browser extension and mobile app. On iPhone, the ideal experience is to take a screenshot and land directly in the redaction editor, review the result and share a flattened copy.

First verify which capture flows iOS allows. [Apple’s screenshot guide](https://support.apple.com/en-us/102616) describes sharing from the system preview. If the editor cannot replace that preview, try the share sheet or a dedicated capture shortcut. Test whether someone can share just the redacted copy without accidentally sending the original.

Revisit integration with BonkBlock only if the standalone workflow proves useful and a shared browser action would save a real step. Keep this out of the current blocker release.

## What to build first

Try one plain-language settings edit end to end before broadening the scope. If we explore counterpoints, start with one post and check whether the response addresses what the author actually said. These are future directions, not a commitment to expand V1 all at once.
