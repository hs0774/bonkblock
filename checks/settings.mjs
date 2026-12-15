import assert from "node:assert/strict";
import { test } from "node:test";
import { defaults, matches, siteKeys } from "../src/settings.js";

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
    6,
  );
});
