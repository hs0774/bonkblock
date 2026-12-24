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
  let readbackWarnings = 0;
  browser.on("console", (message) => {
    if (message.text().includes("willReadFrequently")) readbackWarnings++;
  });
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
    requests.push({
      url,
      headers: await request.allHeaders(),
      worker: Boolean(request.serviceWorker()),
    });
    if (url.pathname.endsWith(".png") || url.pathname.endsWith(".jpg")) {
      if (request.serviceWorker()) {
        if (url.pathname === "/redirect.png")
          return route.fulfill({
            status: 302,
            headers: { location: "https://cdn.test/never.png" },
          });
        if (url.pathname === "/invalid.png")
          return route.fulfill({
            contentType: "text/plain",
            body: Buffer.from(png, "base64"),
          });
        if (url.pathname === "/large.png")
          return route.fulfill({
            contentType: "image/png",
            body: Buffer.alloc(5 * 1024 * 1024 + 1),
          });
        if (url.pathname === "/forbidden.png")
          return route.fulfill({ status: 403 });
      }
      await route.fulfill({
        contentType: "image/png",
        body: Buffer.from(png, "base64"),
        headers: {
          "access-control-allow-origin":
            url.pathname === "/denied.png" ? "https://elsewhere.test" : "*",
        },
      });
    } else if (url.pathname === "/limits") {
      await route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
        <img src="https://cdn.test/redirect.png">
        <img src="https://cdn.test/invalid.png">
        <img src="https://cdn.test/large.png">
        <img src="https://cdn.test/forbidden.png">
        <img src="https://cdn.test:4444/ineligible.png">`,
      });
    } else if (url.pathname === "/problems/reorder-list/description/") {
      await route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <div data-track-load="description_content">
            <img id="example" src="https://assets.leetcode.com/uploads/2021/03/04/reorder1linked-list.jpg">
            <img id="foreign" src="https://cdn.test/cross.png">
          </div>
          <div><img id="comment" src="https://assets.leetcode.com/uploads/comment.png"></div>`,
      });
    } else if (url.pathname === "/gallery") {
      await route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <style>
            .card {width: 256px}
            a {position:relative; display:block; height:0; padding-bottom:56.25%; overflow:hidden}
            img {position:absolute; top:100%; width:100%; height:100%; translate:0 -100%; object-fit:cover}
          </style>
          <div class="card"><a href="#opened" tabindex="-1" aria-hidden="true">
          <img id="thumb" width="256" height="144" src="https://cdn.test/denied.png">
          <span hidden></span><span>1m</span></a></div>
          <script>document.title = getComputedStyle(document.querySelector('img')).opacity</script>`,
      });
    } else if (url.pathname === "/search") {
      await route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><style>.blur { filter: blur(16px) }</style>
          <div class="blur"><img id="blurred" src="data:image/png;base64,${png}"></div>
          <img id="clear" src="/clear.png">
          <img id="foreign" width="168" height="96" src="https://cdn.test/cross.png">`,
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
  const retryAll = popup.locator("#retryAll");
  const enhanced = popup.locator("#enhanced");
  const coverAll = popup.locator("#coverAll");
  const shown = (id) => target.locator("#" + id + '[data-bonkblock="show"]');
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
      assert.equal(await retryAll.isChecked(), false);
      assert.equal(await enhanced.isChecked(), false);
      assert.equal(await coverAll.isChecked(), false);
      assert.equal(await covers.count(), 1);
      await foreign.waitFor();
      await shown("first").waitFor();
      await shown("tiny").waitFor();
      assert.match(
        await popup.locator("#skipped").textContent(),
        /1 unreadable image kept covered/,
      );
      assert.ok(await popup.evaluate(() => document.body.scrollHeight <= 600));
      assert.equal(requests.length, 5);
      await threshold.press("Home");
      await first.waitFor();
      await small.waitFor();
      assert.equal(await covers.count(), 3);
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
    "Bonk uses the same local artwork in the picker and covers and survives reload",
    async () => {
      const before = requests.length;
      const bonk = popup.getByRole("radio", { name: "Bonk", exact: true });
      await bonk.check();
      await target.locator('picture + [data-bonkblock-cover="bonk"]').waitFor();
      const preview = popup.locator('[value="bonk"] + svg');
      const art = first.locator("svg");
      assert.ok((await art.locator("path").count()) > 0);
      assert.equal(
        await art.evaluate((svg) => svg.innerHTML),
        await preview.evaluate((svg) => svg.innerHTML),
      );
      assert.equal(await small.getAttribute("data-bonkblock-cover"), "bonk");
      assert.equal(await foreign.getAttribute("data-bonkblock-cover"), "bonk");
      await openPopup();
      assert.equal(await bonk.isChecked(), true);
      assert.equal(requests.length, before);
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
        3,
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
      await target.locator('#small + [data-bonkblock-cover="grid"]').waitFor();
      await popup.locator('[value="eyes"]').check();
      await target.locator('#small + [data-bonkblock-cover="eyes"]').waitFor();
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
    await foreign.waitFor();
    const before = cdnRequests().length;
    await threshold.press("End");
    await shown("first").waitFor();
    assert.equal(await foreign.count(), 1);
    await retry.check();
    await shown("foreign").waitFor();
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
      "covered",
    );
    await retry.uncheck();
    await foreign.waitFor();
    const stored = await popup.evaluate(() => chrome.storage.local.get(null));
    assert.deepEqual(stored, {
      explicit: true,
      suggestive: true,
      style: "eyes",
      threshold: 99,
    });
    assert.ok(
      requests.every((r) =>
        ["photos.test", "other.test", "cdn.test"].includes(r.url.hostname),
      ),
    );
  });

  await t.test(
    "optional global retries work across hosts and respect site pause",
    async () => {
      await retryAll.check();
      await shown("foreign").waitFor();
      assert.equal(await retry.isDisabled(), true);
      await target.goto("https://other.test/");
      await shown("foreign").waitFor();
      assert.equal(cdnRequests().at(-1).headers.origin, "https://other.test");
      await openPopup();
      assert.equal(await retryAll.isChecked(), true);
      await enabled.uncheck();
      await target.locator("[data-bonkblock-paused]").waitFor();
      const before = cdnRequests().length;
      await target.reload();
      await target.locator("[data-bonkblock-paused]").waitFor();
      assert.equal(cdnRequests().length, before + 1);
      assert.equal(
        await target
          .locator("#foreign")
          .evaluate((i) => getComputedStyle(i).opacity),
        "1",
      );
      await retryAll.uncheck();
      await enabled.check();
      await foreign.waitFor();
    },
  );

  await t.test(
    "cross-site gallery uses a first-paint mask and aligned covers on translated thumbnails",
    async () => {
      await target.goto("https://gallery.test/gallery");
      assert.equal(await target.title(), "0");
      const thumb = target.locator("#thumb");
      const cover = target.locator("#thumb + [data-bonkblock-cover]");
      await cover.waitFor();
      assert.deepEqual(await cover.boundingBox(), await thumb.boundingBox());
      assert.equal(
        await thumb.evaluate((i) => getComputedStyle(i).opacity),
        "0",
      );
      await cover.click();
      await shown("thumb").waitFor();
      assert.equal(new URL(target.url()).hash, "");
      const recycled = await thumb.evaluate(async (image) => {
        image.setAttribute("src", "https://cdn.test/new.png");
        await new Promise(requestAnimationFrame);
        return getComputedStyle(image).opacity;
      });
      assert.equal(recycled, "0");
      await cover.waitFor();
    },
  );

  await t.test(
    "the site's unblur action leaves a separate cover on search pages",
    async () => {
      for (const host of ["www.google.com", "yandex.com"]) {
        await target.goto("https://" + host + "/search");
        const blurred = target.locator("#blurred + [data-bonkblock-cover]");
        await blurred.waitFor();
        await shown("clear").waitFor();
        await foreign.waitFor();
        await target
          .locator(".blur")
          .evaluate((node) => node.classList.remove("blur"));
        assert.equal(
          await target
            .locator("#blurred")
            .evaluate((i) => getComputedStyle(i).opacity),
          "0",
        );
        await blurred.click();
        await shown("blurred").waitFor();
        await target
          .locator("#clear")
          .evaluate((node) => node.classList.add("blur"));
        await target.locator("#clear + [data-bonkblock-cover]").waitFor();
      }
    },
  );

  await t.test(
    "a real playing hover preview is hidden from insertion through playback",
    async () => {
      await target.goto("https://video.test/");
      await shown("first").waitFor();
      await target.evaluate(() => {
        const link = document.querySelector("a");
        link.addEventListener(
          "mouseenter",
          () => {
            const video = document.createElement("video");
            video.id = "preview";
            video.width = 320;
            video.height = 200;
            video.autoplay = video.loop = video.muted = true;
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            video.srcObject = canvas.captureStream(10);
            link.append(video);
            video.dataset.initial = getComputedStyle(video).opacity;
            requestAnimationFrame(() => {
              video.dataset.first = getComputedStyle(video).opacity;
              ctx.fillRect(0, 0, 200, 100);
            });
          },
          { once: true },
        );
        const normal = document.createElement("video");
        normal.id = "player";
        normal.controls = true;
        document.body.append(normal);
      });
      await shown("player").waitFor();
      await target.locator("a").hover();
      const video = target.locator("#preview");
      await target.waitForFunction(() => {
        const v = document.querySelector("video#preview");
        return (
          v instanceof HTMLVideoElement &&
          !v.paused &&
          v.readyState >= 2 &&
          v.dataset.first
        );
      });
      assert.deepEqual(
        await video.evaluate((v) => [
          v.dataset.initial,
          v.dataset.first,
          getComputedStyle(v).opacity,
        ]),
        ["0", "0", "0"],
      );
      const overlay = target.locator("#preview + [data-bonkblock-cover]");
      await overlay.click();
      await shown("preview").waitFor();
      assert.equal(new URL(target.url()).hash, "");
      await video.evaluate((v) => v.setAttribute("poster", "/another.png"));
      await overlay.waitFor();
    },
  );

  await t.test(
    "cover all ignores model scores and retries, with a separate deliberate reveal",
    async () => {
      await target.goto("https://www.google.com/search");
      await shown("clear").waitFor();
      await openPopup();
      await popup.locator('[value="gross"]').check();
      await coverAll.check();
      const strict = target.locator('#clear + [data-bonkblock-cover="gross"]');
      await strict.waitFor();
      const before = cdnRequests().length;
      await retryAll.check();
      await target.reload();
      await strict.waitFor();
      await foreign.waitFor();
      await openPopup();
      assert.equal(await coverAll.isChecked(), true);
      assert.equal(await popup.locator('[value="gross"]').isChecked(), true);
      await strict.dblclick();
      await strict.getByText("Reveal now?").waitFor();
      await target.keyboard.press("Escape");
      await strict.getByText("Reveal…").waitFor();
      await strict.click();
      await strict.getByText("Reveal now?").waitFor();
      await target.keyboard.press("Enter");
      await shown("clear").waitFor();
      assert.equal(await foreign.count(), 1);
      assert.equal(cdnRequests().length, before + 1);
      await retryAll.uncheck();
      await target.goto("https://yandex.com/search");
      await shown("clear").waitFor();
      await openPopup();
      assert.equal(await coverAll.isChecked(), false);
    },
  );

  await t.test(
    "shuffle uses every style before repeating and keeps art stable on repaint",
    async () => {
      await coverAll.check();
      await popup.locator('[value="shuffle"]').check();
      await target.waitForFunction(
        () =>
          document.querySelectorAll("[data-bonkblock-cover]").length === 3 &&
          document.querySelector(
            '[data-bonkblock-cover]:not([data-bonkblock-cover="gross"])',
          ),
      );
      const art = () =>
        covers.evaluateAll((items) =>
          items.map((el) => el.getAttribute("data-bonkblock-cover")),
        );
      await target.evaluate(() => {
        for (let i = 0; i < 7; i++) {
          const image = new Image(86, 72);
          document.body.append(image);
        }
      });
      await covers.nth(9).waitFor();
      const picked = await art();
      const styles = new Set(["spider", "eyes", "grid", "gross", "bonk"]);
      assert.equal(picked.length, 10);
      assert.deepEqual(new Set(picked.slice(0, 5)), styles);
      assert.deepEqual(new Set(picked.slice(5)), styles);
      assert.notEqual(picked[4], picked[5]);
      await threshold.press("Home");
      await openPopup();
      assert.equal(await popup.locator('[value="shuffle"]').isChecked(), true);
      assert.deepEqual(await art(), picked);
    },
  );

  await t.test(
    "the site switch overrides Cover all and remains distinct from normal filtering",
    async () => {
      await enabled.uncheck();
      await target.locator("[data-bonkblock-paused]").waitFor();
      assert.equal(await covers.count(), 0);
      assert.equal(await target.locator("[data-bonkblock]").count(), 0);
      assert.equal(await coverAll.isDisabled(), true);
      await target.reload();
      await target.locator("[data-bonkblock-paused]").waitFor();
      assert.equal(
        await target
          .locator("#foreign")
          .evaluate((img) => getComputedStyle(img).opacity),
        "1",
      );
      await enabled.check();
      await target.locator("#clear + [data-bonkblock-cover]").waitFor();
      await threshold.press("End");
      await coverAll.uncheck();
      await shown("clear").waitFor();
      await foreign.waitFor();
      await enabled.uncheck();
      await target.locator("[data-bonkblock-paused]").waitFor();
      assert.equal(await covers.count(), 0);
    },
  );

  await t.test(
    "a mixed catalog checks center detail before allowing an image and reuses both scores",
    async (t) => {
      // An abstract gradient and a rectangle, chosen for a difference in the
      // real model's scores. This exercises the decision path, not accuracy.
      const fixture = await popup.evaluate(async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 168;
        canvas.height = 300;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#131728";
        ctx.fillRect(0, 0, 168, 300);
        const gradient = ctx.createRadialGradient(84, 150, 0, 84, 150, 40);
        gradient.addColorStop(0, "#ffbbbb");
        gradient.addColorStop(1, "#331100");
        ctx.fillStyle = gradient;
        ctx.fillRect(42, 108, 84, 84);
        ctx.fillStyle = "#ffbbbb";
        ctx.fillRect(72, 117, 24, 34);
        const view = new OffscreenCanvas(224, 224).getContext("2d", {
          alpha: false,
          willReadFrequently: true,
        });
        const score = async () => {
          const result = await chrome.runtime.sendMessage({
            pixels: view.getImageData(0, 0, 224, 224),
          });
          return 100 * (result.explicit + result.suggestive);
        };
        view.drawImage(canvas, 0, 0, 224, 224);
        const full = await score();
        view.drawImage(canvas, 42, 108, 84, 84, 0, 0, 224, 224);
        const center = await score();
        await chrome.storage.local.set({
          threshold: 21,
          "retry:catalog.test": true,
        });
        return { full, center, image: canvas.toDataURL().split(",")[1] };
      });
      t.diagnostic(
        "Abstract fixture, full " +
          fixture.full.toFixed(1) +
          "%, center " +
          fixture.center.toFixed(1) +
          "%",
      );
      assert.ok(fixture.full < 21 && fixture.center > 21);
      let reads = 0;
      await target.route("https://cdn.test/detail.png", async (route) => {
        reads++;
        await route.fulfill({
          contentType: "image/png",
          body: Buffer.from(fixture.image, "base64"),
          headers: { "access-control-allow-origin": "*" },
        });
      });
      await target.route("https://catalog.test/", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><div class="thread"><a href="#item"><img id="detail" class="thumb" width="84" height="150" src="https://cdn.test/detail.png"></a></div><img id="ordinary" width="150" height="84" src="/one.png">',
        }),
      );
      await target.goto("https://catalog.test/");
      const detail = target.locator("#detail + [data-bonkblock-cover]");
      await detail.waitFor();
      await shown("ordinary").waitFor();
      assert.equal(reads, 2);
      await popup.evaluate(() => chrome.storage.local.set({ threshold: 99 }));
      await shown("detail").waitFor();
      await popup.evaluate(() => chrome.storage.local.set({ threshold: 21 }));
      await detail.waitFor();
      assert.equal(reads, 2);
    },
  );

  await t.test(
    "LeetCode problem diagrams show without clicks or retries and still respect Cover all",
    async () => {
      const path = "/problems/reorder-list/description/";
      const exampleCover = target.locator("#example + [data-bonkblock-cover]");
      await target.goto("https://leetcode.com" + path);
      await foreign.waitFor();
      await target.locator("#comment + [data-bonkblock-cover]").waitFor();
      await shown("example").waitFor();
      await target.locator("#example").evaluate((img) => {
        const next = new Image();
        next.id = "second";
        next.src =
          "https://assets.leetcode.com/uploads/2021/03/09/reorder2-linked-list.jpg";
        img.after(next);
      });
      await shown("second").waitFor();
      await openPopup();
      await coverAll.check();
      await exampleCover.waitFor();
      await coverAll.uncheck();
      await shown("example").waitFor();
      await retry.check();
      await shown("foreign").waitFor();
      await shown("second").waitFor();
      assert.equal(
        requests.filter((r) => r.url.pathname.endsWith(".jpg")).length,
        2,
      );
      await retry.uncheck();
      await foreign.waitFor();
      const pane = target.locator("[data-track-load]");
      await pane.evaluate((el) =>
        el.setAttribute("data-track-load", "comment"),
      );
      await exampleCover.waitFor();
      await pane.evaluate((el) =>
        el.setAttribute("data-track-load", "description_content"),
      );
      await shown("example").waitFor();
      await target.locator("#example").evaluate((img) => {
        img.setAttribute(
          "src",
          "https://assets.leetcode.com.test/uploads/new.png",
        );
      });
      await exampleCover.waitFor();
      await target.goto("https://leetcode.com.test" + path);
      await exampleCover.waitFor();
    },
  );

  await t.test(
    "enhanced retries replace standard retries and respect pause and Cover all",
    async () => {
      await target.goto("https://gallery.test/gallery");
      const cover = target.locator("#thumb + [data-bonkblock-cover]");
      await cover.waitFor();
      await openPopup();
      await threshold.press("End");
      await retryAll.check();
      await target.bringToFront();
      await waitForSkip();
      const before = cdnRequests().length;
      assert.equal(
        requests.some((r) => r.worker),
        false,
      );
      await enhanced.check();
      await shown("thumb").waitFor();
      assert.equal(cdnRequests().length, before + 1);
      const attempt = cdnRequests().at(-1);
      assert.ok(attempt.worker);
      assert.equal(attempt.headers.cookie, undefined);
      assert.equal(attempt.headers.referer, undefined);
      assert.equal(attempt.headers.origin, undefined);
      await openPopup();
      assert.equal(await enhanced.isChecked(), true);
      assert.equal(await retryAll.isDisabled(), true);
      assert.equal(await retry.isDisabled(), true);
      assert.equal(await popup.locator("#skipped").textContent(), "");
      await threshold.press("Home");
      await cover.waitFor();
      await threshold.press("End");
      await shown("thumb").waitFor();
      assert.equal(cdnRequests().length, before + 1);
      await coverAll.check();
      await cover.waitFor();
      await target.reload();
      await cover.waitFor();
      await enabled.uncheck();
      await target.locator("[data-bonkblock-paused]").waitFor();
      await target.reload();
      await target.locator("[data-bonkblock-paused]").waitFor();
      assert.equal(cdnRequests().length, before + 3);
      await enabled.check();
      await cover.waitFor();
      await coverAll.uncheck();
      await shown("thumb").waitFor();
      assert.equal(cdnRequests().length, before + 4);
      await enhanced.uncheck();
      await cover.waitFor();
      assert.equal(cdnRequests().length, before + 5);
      assert.equal(cdnRequests().at(-1).worker, false);
      assert.equal(await retryAll.isChecked(), true);
      await retryAll.uncheck();
      await cover.waitFor();
    },
  );

  await t.test(
    "unavailable or ineligible retries stay covered and never follow redirects",
    async () => {
      const start = requests.length;
      await popup.evaluate(() => chrome.storage.local.set({ enhanced: true }));
      await target.goto("https://limits.test/limits");
      await covers.nth(4).waitFor();
      await openPopup();
      assert.match(
        await popup.locator("#skipped").textContent(),
        /5 unreadable/,
      );
      const attempts = requests
        .slice(start)
        .filter((r) => r.worker && r.url.pathname !== "/denied.png")
        .map((r) => r.url.pathname);
      assert.deepEqual(attempts.sort(), [
        "/forbidden.png",
        "/invalid.png",
        "/large.png",
        "/redirect.png",
      ]);
      const before = requests.length;
      const result = await popup.evaluate(() =>
        chrome.runtime.sendMessage({
          retryImage: 1,
          src: "https://cdn.test/never.png",
        }),
      );
      assert.equal(result, null);
      assert.equal(requests.length, before);
      await covers.first().click();
      assert.equal(await covers.count(), 4);
      await enhanced.uncheck();
      await covers.nth(4).waitFor();
    },
  );
  await t.test(
    "threshold preview uses local scores, drops files, and never writes settings",
    async () => {
      const before = await popup.evaluate(() => chrome.storage.local.get(null));
      const start = requests.length;
      const opening = browser.waitForEvent("page");
      await popup.getByRole("link", { name: /Test images/ }).click();
      const tester = await opening;
      await tester.locator("tbody tr").first().waitFor();
      const preset = async (n) =>
        tester.getByRole("button", { name: n + "%", exact: true }).click();
      const statuses = () =>
        tester.locator("tbody td:last-child").allTextContents();
      assert.equal(
        await tester.locator("#threshold").inputValue(),
        String(before.threshold),
      );
      await preset(1);
      assert.deepEqual(await statuses(), ["Covered", "Covered", "Covered"]);
      await preset(10);
      assert.deepEqual(await statuses(), ["Shown", "Covered", "Covered"]);
      await preset(14);
      assert.deepEqual(await statuses(), ["Shown", "Shown", "Covered"]);
      assert.deepEqual(
        await tester.locator("tbody td:nth-child(4)").allTextContents(),
        ["3%", "14%", "45%"],
      );
      await preset(45);
      assert.deepEqual(await statuses(), ["Shown", "Shown", "Shown"]);
      await tester.locator("#files").setInputFiles([
        {
          name: "fixture.png",
          mimeType: "image/png",
          buffer: Buffer.from(png, "base64"),
        },
        {
          name: "corrupt.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from("invalid"),
        },
      ]);
      await tester.getByText("Couldn’t check this file").waitFor();
      await preset(1);
      assert.deepEqual(await statuses(), [
        "Covered",
        "Couldn’t check this file",
      ]);
      await preset(65);
      assert.equal((await statuses())[0], "Shown");
      await tester.locator("#drop").evaluate((el, png) => {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(
          new File(
            [Uint8Array.from(atob(png), (c) => c.charCodeAt(0))],
            "drop.png",
            { type: "image/png" },
          ),
        );
        el.dispatchEvent(
          new DragEvent("drop", { bubbles: true, dataTransfer }),
        );
      }, png);
      await tester.getByText("drop.png").waitFor();
      await tester.getByText("Shown", { exact: true }).waitFor();
      await tester.locator("#clear").click();
      await preset(1);
      await tester.locator("#explicit").uncheck();
      assert.deepEqual(await statuses(), ["Shown", "Shown", "Shown"]);
      assert.equal(await tester.locator("tbody img").count(), 0);
      assert.deepEqual(
        await popup.evaluate(() => chrome.storage.local.get(null)),
        before,
      );
      assert.equal(requests.length, start);
      await tester.close();
    },
  );
  assert.equal(readbackWarnings, 0, "Unexpected canvas readback warnings");
});
