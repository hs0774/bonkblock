import { illustration } from "./art.js";
import { settingsFor, siteKeys } from "./settings.js";

const input = (id) =>
  /** @type {HTMLInputElement} */ (document.getElementById(id));
const enabled = input("enabled");
const retry = input("retry");
const retryAll = input("retryAll");
const enhanced = input("enhanced");
const coverAll = input("coverAll");
const threshold = input("threshold");
const status = document.getElementById("status");

function save(request) {
  request.catch(() => {
    document.getElementById("error").textContent =
      "Couldn’t save. Reopen bonkblock to try again.";
  });
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const site = await chrome.tabs.sendMessage(tab.id, "site").catch(() => null);
  const settings = await settingsFor(site?.host ?? "");
  function updateSite() {
    retryAll.disabled = enhanced.checked;
    if (!site) return;
    const selected = input("explicit").checked || input("suggestive").checked;
    status.textContent = !enabled.checked
      ? "Paused on this site"
      : coverAll.checked
        ? "Covering all thumbnails"
        : selected
          ? "Filtering this site"
          : "No categories selected";
    coverAll.disabled = !enabled.checked;
    document.querySelector(".tip").textContent = coverAll.checked
      ? "To reveal one item, click, pause, then confirm."
      : "Click a bonkblock cover to reveal just that item.";
    retry.disabled =
      !enabled.checked ||
      !selected ||
      coverAll.checked ||
      retryAll.checked ||
      enhanced.checked;
    if (!selected || !enabled.checked || coverAll.checked)
      document.getElementById("skipped").textContent = "";
  }
  for (const control of [retryAll, enhanced]) {
    control.checked = settings[control.id];
    control.onchange = () => {
      save(
        control.checked
          ? chrome.storage.local.set({ [control.id]: true })
          : chrome.storage.local.remove(control.id),
      );
      document.getElementById("skipped").textContent = "";
      updateSite();
    };
  }
  document.getElementById("host").textContent =
    site?.host ?? "Open or reload an HTTP or HTTPS page.";
  if (site) {
    const keys = siteKeys(site.host);
    enabled.disabled = false;
    enabled.checked = !settings.disabled;
    coverAll.checked = settings.coverAll;
    retry.checked = settings.retry;
    if (site.skipped) {
      document.getElementById("skipped").textContent =
        `${site.skipped} unreadable ${site.skipped === 1 ? "image" : "images"} kept covered.`;
    }
    const saveSite = (key, set) => {
      save(
        set
          ? chrome.storage.local.set({ [key]: true })
          : chrome.storage.local.remove(key),
      );
      updateSite();
      document.getElementById("skipped").textContent = "";
    };
    enabled.onchange = () => saveSite(keys.disabled, !enabled.checked);
    coverAll.onchange = () => saveSite(keys.coverAll, coverAll.checked);
    retry.onchange = () => saveSite(keys.retry, retry.checked);
  } else {
    status.textContent = "Site controls unavailable";
  }

  for (const category of ["explicit", "suggestive"]) {
    const checkbox = input(category);
    checkbox.checked = settings[category];
    checkbox.onchange = () => {
      save(chrome.storage.local.set({ [category]: checkbox.checked }));
      updateSite();
    };
  }
  updateSite();
  threshold.value = String(settings.threshold);
  const display = () => {
    document.querySelector("output").value = threshold.value + "%";
  };
  display();
  threshold.oninput = display;
  threshold.onchange = () =>
    save(chrome.storage.local.set({ threshold: threshold.valueAsNumber }));
  for (const radio of /** @type {NodeListOf<HTMLInputElement>} */ (
    document.querySelectorAll('[name="style"]')
  )) {
    radio.after(illustration(radio.value));
    radio.checked = settings.style === radio.value;
    radio.onchange = () =>
      save(chrome.storage.local.set({ style: radio.value }));
  }
}

void init();
