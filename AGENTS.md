# bonkblock

- Ship a small, usable Manifest V3 extension. Prefer built-in browser APIs and
  the simplest architecture that meets V1.
- Surface consequential tradeoffs before changing behavior or permissions.
  Ask before introducing new data sharing or a backend.
- Keep classification and preferences local. Never log browsing data, upload
  images, add analytics, or load remote code or models.
- Avoid speculative abstractions and unrelated features.
- Test the real classifier, dynamic thumbnails, covers, reveal, settings,
  site exceptions and network behavior in Chromium.
- Keep this project independent of the parent application.

## Git workflow

- The owner has approved routine commits and pushes for bonkblock. After
  verifying completed work, commit related changes together and push to
  the matching branch on `origin` (`hs0774/bonkblock`). Verify the remote
  commit and report it. Respect any request to hold a commit or push.
- Review the staged diff first. Exclude unrelated work, private data, local
  test images, generated builds and ZIP files. Never force-push.
- Keep Chrome Web Store publication and GitHub releases separate from
  routine pushes. Do not publish either without explicit approval.

## Keep the scope small

- Define what “done” looks like for the current goal. Favor finishing and
  testing it before adding another feature or starting another project.
- When either of us suggests expanding scope, push back briefly. Explain
  what it would delay and recommend the smallest useful next step.
- Record deferred ideas in `docs/FUTURE_PLANS.md` (create on first use).
  Merge duplicates, note why each idea matters and when to revisit it,
  and tell the user where you saved it.
- Continue the agreed work, including necessary fixes and tests. Defer new
  features and speculative infrastructure unless the user explicitly changes
  priorities. Preserve existing approval requirements.
