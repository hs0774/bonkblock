import assert from "node:assert/strict";
import { test } from "node:test";
import { defaults, matches, siteKeys } from "../src/settings.js";
import { eligible } from "../src/retry.js";

test("enhanced image access is opt-in and limited to other HTTPS hosts", () => {
  const page = new URL("https://site.test/");
  assert.equal(defaults.enhanced, false);
  assert.equal(
    eligible(new URL("https://cdn.test/thumb.png?size=120"), page),
    true,
  );
  for (const src of [
    "http://cdn.test/image",
    "https://site.test/img",
    "https://user@cdn.test/img",
    "https://cdn.test:4444/img",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://localhost/",
    "https://intranet/",
    "https://router.local/",
    "https://a.localhost/",
    "https://cdn.test./",
    "data:image/png;base64,abc",
  ])
    assert.equal(eligible(new URL(src), page), false, src);
});

test("only selected model classes count toward the inclusive threshold", () => {
  const scores = { explicit: 0.4, suggestive: 0.25 };
  assert.equal(matches(scores, defaults), true);
  assert.equal(matches(scores, { ...defaults, threshold: 66 }), false);
  assert.equal(matches(scores, { ...defaults, explicit: false }), false);
  assert.equal(
    matches(scores, { ...defaults, suggestive: false, threshold: 40 }),
    true,
  );
  assert.equal(
    matches(scores, { ...defaults, explicit: false, suggestive: false }),
    false,
  );
});

test("site exceptions and retry grants use independent, exact hostname keys", () => {
  assert.equal(
    new Set(
      ["site.test", "cdn.site.test", "other.test"].flatMap((host) =>
        Object.values(siteKeys(host)),
      ),
    ).size,
    9,
  );
});
