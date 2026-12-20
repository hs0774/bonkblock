import { sample } from "./sample.js";
import { defaults, scorePercent } from "./settings.js";

const input = (id) =>
  /** @type {HTMLInputElement} */ (document.getElementById(id));
const threshold = input("threshold");
const files = input("files");
const drop = document.getElementById("drop");
const clear = document.getElementById("clear");
const body = document.querySelector("tbody");
const presets = document.querySelectorAll("#presets button");

// Recorded MobileNetV2 scores, with no source images, links or browsing data.
const examples = [
  {
    name: "Text and logo",
    views: [
      { explicit: 0.01278, suggestive: 0.000503 },
      { explicit: 0.023038, suggestive: 0.001395 },
    ],
  },
  {
    name: "Presenter and logo",
    views: [
      { explicit: 0.002716, suggestive: 0.000098 },
      { explicit: 0.129615, suggestive: 0.00443 },
    ],
  },
  {
    name: "Presenter reacting",
    views: [
      { explicit: 0.026148, suggestive: 0.00029 },
      { explicit: 0.444634, suggestive: 0.005145 },
    ],
  },
];
let generation = 0;
let rows = examples;

function render() {
  const settings = {
    threshold: threshold.valueAsNumber,
    explicit: input("explicit").checked,
    suggestive: input("suggestive").checked,
  };
  const cut = settings.threshold + "%";
  document.getElementById("percent").textContent = cut;
  for (const button of presets)
    button.setAttribute("aria-pressed", String(button.textContent === cut));
  document.getElementById("rule").textContent =
    settings.explicit || settings.suggestive
      ? "Cover if the selected categories add up to " +
        cut +
        " or more in either view. This score can be wrong."
      : "No categories selected. All readable images would show.";
  const demo = rows === examples;
  clear.hidden = demo;
  document.getElementById("heading").textContent = demo
    ? "Tutorial examples"
    : "Your images";
  document.getElementById("caption").textContent = demo
    ? "Recorded scores for three coding thumbnails. Even ordinary images can score above zero."
    : "Files are checked on this device. Changing the threshold reuses their scores.";
  let covered = 0,
    checked = 0;
  body.replaceChildren();
  for (const row of rows) {
    const tr = body.insertRow();
    tr.insertCell().textContent = row.name;
    if (!row.views.length) {
      const cell = tr.insertCell();
      cell.colSpan = 4;
      cell.textContent = row.status;
      continue;
    }
    const scores = row.views.map((view) => scorePercent(view, settings));
    const peak = Math.max(...scores);
    const hide = peak >= settings.threshold;
    checked++;
    if (hide) covered++;
    for (let i = 0; i < 2; i++) {
      const score = scores[i];
      tr.insertCell().textContent =
        score == null ? "—" : score.toFixed(2) + "%";
    }
    tr.insertCell().textContent =
      peak >= 99 ? "Above 99%" : Math.floor(peak) + 1 + "%";
    const badge = document.createElement("span");
    badge.className = hide ? "cover" : "show";
    badge.textContent = hide ? "Covered" : "Shown";
    tr.insertCell().append(badge);
  }
  document.getElementById("summary").textContent =
    covered + " of " + checked + " checked images covered";
}

async function compare(list) {
  if (!list.length) return;
  const batch = ++generation;
  rows = list.map((file) => ({
    name: file.name,
    views: [],
    status: "Waiting",
  }));
  render();
  for (const [index, file] of list.entries()) {
    if (batch !== generation) return;
    const row = rows[index];
    let image;
    try {
      if (!/^image\/(png|jpeg|gif|webp|avif|bmp)$/.test(file.type))
        throw new Error();
      image = await createImageBitmap(file);
      const scores = [];
      for (const pixels of sample(image)) {
        if (batch !== generation) return;
        const result = await chrome.runtime.sendMessage({ pixels });
        if (
          !Number.isFinite(result?.explicit) ||
          !Number.isFinite(result?.suggestive)
        )
          throw new Error();
        scores.push(result);
      }
      row.views = scores;
    } catch {
      row.status = "Couldn’t check this file";
    } finally {
      image?.close();
    }
    if (batch !== generation) return;
    const last = index === list.length - 1;
    if (last || index < 10 || index % 10 === 0) render();
  }
}

async function init() {
  const prefs = await chrome.storage.local.get(defaults);
  threshold.value = String(prefs.threshold);
  for (const key of ["explicit", "suggestive"]) {
    input(key).checked = Boolean(prefs[key]);
    input(key).onchange = render;
  }
  threshold.oninput = render;
  for (const button of presets)
    button.addEventListener("click", () => {
      threshold.value = String(parseInt(button.textContent, 10));
      render();
    });
  document.getElementById("choose").onclick = () => files.click();
  files.onchange = () => {
    const selected = Array.from(files.files);
    files.value = "";
    void compare(selected);
  };
  document.ondragover = (event) => event.preventDefault();
  drop.ondragover = () => drop.classList.add("active");
  drop.ondragleave = () => drop.classList.remove("active");
  document.ondrop = (event) => {
    event.preventDefault();
    drop.classList.remove("active");
    void compare(Array.from(event.dataTransfer.files));
  };
  clear.onclick = () => {
    generation++;
    rows = examples;
    render();
  };
  render();
}
void init();
