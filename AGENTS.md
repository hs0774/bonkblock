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
- Keep this project independent of the parent application. Never commit or
  publish without explicit approval.
