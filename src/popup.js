import { illustration } from "./art.js";
import { settingsFor, siteKeys } from "./settings.js";

const input = (id) =>
  /** @type {HTMLInputElement} */ (document.getElementById(id));
const enabled = input("enabled");
const retry = input("retry");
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
    if (!site) return;
    const selected = input("explicit").checked || input("suggestive").checked;
    status.textContent = !enabled.checked
      ? "Paused on this site"
      : selected
        ? "Filtering this site"
        : "No categories selected";
    retry.disabled = !enabled.checked || !selected;
  }
  document.getElementById("host").textContent =
    site?.host ?? "Open or reload an HTTP or HTTPS page.";
  if (site) {
    const keys = siteKeys(site.host);
    enabled.disabled = false;
    enabled.checked = !settings.disabled;
    retry.checked = settings.retry;
    if (site.skipped) {
      document.getElementById("skipped").textContent =
        `${site.skipped} ${site.skipped === 1 ? "image" : "images"} couldn’t be checked.`;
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
