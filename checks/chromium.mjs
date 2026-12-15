import { chromium } from "playwright";
import { resolve } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

test("unpacked bonkblock", { timeout: 60000 }, async (t) => {
  const path = resolve("dist");
  const browser = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`],
  });
  t.after(() => browser.close());
  browser.setDefaultTimeout(5000);
  const worker =
    browser.serviceWorkers()[0] ||
    (await browser.waitForEvent("serviceworker"));
  const popup = await browser.newPage();
  await popup.goto(new URL("popup.html", worker.url()).href);

  await t.test("real MobileNetV2 scores under extension CSP", async (t) => {
    const results = await popup.evaluate(async () => {
      const results = [];
      const pixels = new ImageData(224, 224);
      for (let i = 0; i < 12; i++) {
        pixels.data.fill(i * 20);
        const start = performance.now();
        const scores = await chrome.runtime.sendMessage({ pixels });
        results.push({ scores, ms: performance.now() - start });
      }
      return results;
    });
    for (const { scores } of results) {
      assert.ok(scores && scores.explicit >= 0 && scores.suggestive >= 0);
      assert.ok(scores.explicit + scores.suggestive <= 1);
    }
    assert.notEqual(results[0].scores.explicit, results[1].scores.explicit);
    const warm = results
      .slice(1)
      .map((r) => r.ms)
      .sort((a, b) => a - b);
    t.diagnostic(
      `First request ${results[0].ms.toFixed(1)} ms, warm median ${warm[5].toFixed(1)} ms`,
    );
  });

  // Intercept every fixture URL. Plain black pixels score below 65% but above 1%.
  const png = await popup.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    canvas.getContext("2d").fillRect(0, 0, 320, 200);
    return canvas.toDataURL().split(",")[1];
  });
  const target = await browser.newPage();
  const requests = [];
  await browser.route(/^https?:/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push({ url, headers: await request.allHeaders() });
    if (url.pathname.endsWith(".png")) {
      await route.fulfill({
        contentType: "image/png",
        body: Buffer.from(png, "base64"),
        headers: {
          "access-control-allow-origin":
            url.pathname === "/denied.png" ? "https://elsewhere.test" : "*",
        },
      });
    } else {
      await route.fulfill({
        contentType: "text/html",
        body: `
      <!doctype html><style>body { margin: 20px } img {border-radius: 12px} a {display:inline-block}</style>
      <meta http-equiv="Content-Security-Policy" content="script-src 'none'; style-src 'none'; require-trusted-types-for 'script'">
      <a href="#opened"><picture><img id="first" src="/one.png"></picture></a>
      <img id="small" width="86" height="72" src="/two.png">
      <img id="tiny" width="24" height="24" src="/icon.png">
      <img id="foreign" width="168" height="96" src="https://cdn.test/cross.png">`,
      });
    }
  });

  async function openPopup() {
    await target.bringToFront();
    await popup.reload();
    await popup.waitForFunction(() => document.querySelector("output").value);
  }

  const first = target.locator("picture + [data-bonkblock-cover]");
  const small = target.locator("#small + [data-bonkblock-cover]");
  const foreign = target.locator("#foreign + [data-bonkblock-cover]");
  const covers = target.locator("[data-bonkblock-cover]");
  const threshold = popup.locator("#threshold");
  const enabled = popup.locator("#enabled");
  const retry = popup.locator("#retry");
  const cdnRequests = () =>
    requests.filter((r) => r.url.hostname === "cdn.test");

  await target.goto("https://photos.test/");
  await target.bringToFront();
  async function waitForSkip() {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const skipped = await popup.evaluate(async () => {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        const site = await chrome.tabs.sendMessage(tab.id, "site");
        return site.skipped;
      });
      if (skipped === 1) return;
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    assert.fail("No skipped image reported");
  }
  await waitForSkip();
  await openPopup();

  await t.test(
    "initial thumbnails, categories and threshold, no default refetch",
    async () => {
      assert.equal(await popup.locator("#host").textContent(), "photos.test");
      assert.equal(await threshold.inputValue(), "65");
      assert.equal(await retry.isChecked(), false);
      assert.equal(await covers.count(), 0);
      assert.equal(requests.length, 5);
      await threshold.press("Home");
      await first.waitFor();
      await small.waitFor();
      assert.equal(await covers.count(), 2);
      assert.deepEqual(
        await first.boundingBox(),
        await target.locator("#first").boundingBox(),
      );
      assert.equal(await first.getAttribute("data-bonkblock-cover"), "spider");
      await popup.locator("#explicit").uncheck();
      await first.waitFor({ state: "detached" });
      await popup.locator("#suggestive").uncheck();
      assert.equal(
        await popup.locator("#status").textContent(),
        "No categories selected",
      );
      assert.equal(await retry.isDisabled(), true);
      await popup.locator("#suggestive").check();
      await first.waitFor({ state: "detached" });
      await popup.locator("#explicit").check();
      await first.waitFor();
      await threshold.press("End");
      await first.waitFor({ state: "detached" });
      await threshold.press("Home");
      await small.waitFor();
      assert.equal(cdnRequests().length, 1);
    },
  );

  await t.test(
    "branded covers, keyboard and mouse reveal without following links",
    async () => {
      await first.hover();
      assert.equal(
        await target
          .getByRole("button", { name: "bonkblock — Reveal original image" })
          .count(),
        2,
      );
      assert.equal(
        await first.getByText("bonkblock", { exact: true }).isVisible(),
        true,
      );
      assert.equal(await first.getByText("Click to reveal").isVisible(), true);
      await first.click();
      assert.equal(new URL(target.url()).hash, "");
      assert.equal(await first.count(), 0);
      assert.equal(await small.count(), 1);
      await popup.locator('[value="grid"]').check();
      await target.locator('[data-bonkblock-cover="grid"]').waitFor();
      await popup.locator('[value="eyes"]').check();
      await target.locator('[data-bonkblock-cover="eyes"]').waitFor();
      assert.equal(await first.count(), 0);
      await target
        .locator("#first")
        .evaluate((image) => image.setAttribute("srcset", "/new.png 1x"));
      await first.waitFor();
      await target.locator("a").focus();
      await target.keyboard.press("Tab");
      await target.keyboard.press("Enter");
      await first.waitFor({ state: "detached" });
      assert.equal(new URL(target.url()).hash, "");
    },
  );

  await t.test(
    "infinite scroll, recycled thumbnails, resizing and cleanup",
    async () => {
      await target.locator("#tiny").evaluate((img) => {
        img.setAttribute("width", "100");
        img.setAttribute("height", "72");
      });
      await target.locator("#tiny + [data-bonkblock-cover]").waitFor();
      await target.evaluate(() => {
        const feed = document.createElement("div");
        feed.style.marginTop = "3000px";
        const image = new Image();
        image.id = "lazy";
        image.loading = "lazy";
        image.src = "/lazy.png";
        feed.append(image);
        document.body.append(feed);
      });
      const lazy = target.locator("#lazy");
      await lazy.scrollIntoViewIfNeeded();
      const replacement = target.locator("#lazy + [data-bonkblock-cover]");
      await replacement.waitFor();
      await replacement.click();
      await lazy.evaluate((img) => img.setAttribute("src", "/recycled.png"));
      await replacement.waitFor();
      await lazy.evaluate((img) => img.remove());
      await replacement.waitFor({ state: "detached" });
      await target.evaluate(() => window.scrollTo(0, 0));
    },
  );

  await t.test(
    "local preferences and pause survive reload and stay scoped to the site",
    async () => {
      await enabled.uncheck();
      await covers.first().waitFor({ state: "detached" });
      assert.equal(await target.locator("[data-bonkblock]").count(), 0);
      await target.reload();
      await openPopup();
      assert.equal(await enabled.isChecked(), false);
      assert.equal(await threshold.inputValue(), "1");
      assert.equal(await popup.locator('[value="eyes"]').isChecked(), true);
      await target.goto("https://other.test/");
      await first.waitFor();
      await openPopup();
      assert.equal(await enabled.isChecked(), true);
      await target.goto("https://photos.test/");
      await openPopup();
      await enabled.check();
      await first.waitFor();
    },
  );

  await t.test("only opt-in permits an anonymous CORS retry", async () => {
    const before = cdnRequests().length;
    assert.equal(await foreign.count(), 0);
    await retry.check();
    await foreign.waitFor();
    assert.equal(cdnRequests().length, before + 1);
    const { headers } = cdnRequests().at(-1);
    assert.equal(headers.referer, undefined);
    assert.equal(headers.cookie, undefined);
    assert.equal(headers.origin, "https://photos.test");
    await target.evaluate(() => {
      const image = new Image();
      image.id = "denied";
      image.src = "https://cdn.test/denied.png";
      document.body.append(image);
    });
    await target.bringToFront();
    await waitForSkip();
    assert.equal(
      cdnRequests().filter((r) => r.url.pathname === "/denied.png").length,
      2,
    );
    assert.equal(
      await target.locator("#denied").getAttribute("data-bonkblock"),
      null,
    );
    await retry.uncheck();
    await foreign.waitFor({ state: "detached" });
    const stored = await popup.evaluate(() => chrome.storage.local.get(null));
    assert.deepEqual(stored, {
      explicit: true,
      suggestive: true,
      style: "eyes",
      threshold: 1,
    });
    assert.ok(
      requests.every((r) =>
        ["photos.test", "other.test", "cdn.test"].includes(r.url.hostname),
      ),
    );
  });
});
