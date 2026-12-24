import { illustration } from "./art.js";

// CSS anchors follow the image through reflows without wrapping the site's DOM.
const sheet = new CSSStyleSheet();
sheet.replaceSync(`
  button {
    border: 0; padding: 0; width: 100%; height: 100%; display: grid;
    place-items: center; position: relative; overflow: hidden;
    cursor: pointer; container-type: size; color: #fffbee;
    font: 800 12px/1.1 system-ui, sans-serif;
  }
  svg { width: 100%; height: 100%; }
  :host([data-bonkblock-cover="bonk"]) svg {
    box-sizing: border-box;
    padding-bottom: min(46cqh, 36px);
  }
  span {
    position: absolute; bottom: min(8%, 12px);
    padding: .38em .65em; background: #231f2b; border-radius: 999px;
    letter-spacing: -.025em; font-size: clamp(9px, 11cqw, 13px);
    box-shadow: 0 0 0 1px #fff6;
  }
  span::before { content: "✦"; color: #ffda56; margin-right: .28em; }
  small {
    display: none; position: absolute; top: 8%;
    background: #fffbee; color: #231f2b; padding: .42em .72em;
    border-radius: 999px; font-size: clamp(9px, 8cqw, 12px);
  }
  button:is(:hover,:focus-visible,[data-confirm]) small { display: block; }
  button[data-confirm] small { top: 40%; background: #ffda56; }
  button:focus-visible { outline: 3px solid #ffda56; outline-offset: -4px; }
  @container (width < 94px) {
    span::before { display: none; }
    small { font-size: 8px; padding: .32em; }
    span { padding: .32em .45em; }
  }
`);

let nextId = 0;
export function cover(image, style, reveal, reason, confirmReveal) {
  const anchor = "--bonkblock-" + ++nextId;
  const old = image.style.getPropertyValue("anchor-name");
  const priority = image.style.getPropertyPriority("anchor-name");
  const host = document.createElement("span");
  host.dataset.bonkblockCover = style;
  host.style.setProperty("position-anchor", anchor, "important");
  host.style.setProperty(
    "border-radius",
    getComputedStyle(image).borderRadius,
    "important",
  );
  const shadow = host.attachShadow({ mode: "open" });
  shadow.adoptedStyleSheets = [sheet];
  const button = document.createElement("button");
  button.type = "button";
  const kind = image instanceof HTMLVideoElement ? "video" : "image";
  const label = "bonkblock — Reveal original " + kind;
  button.setAttribute("aria-label", label);
  if (reason) button.title = reason;
  const badge = document.createElement("span");
  badge.textContent = "bonkblock";
  const hint = document.createElement("small");
  hint.textContent = confirmReveal ? "Reveal…" : "Click to reveal";
  hint.setAttribute("aria-live", "polite");
  button.append(illustration(style), badge, hint);
  shadow.append(button);

  let readyTimer, resetTimer;
  function reset() {
    clearTimeout(readyTimer);
    clearTimeout(resetTimer);
    delete button.dataset.confirm;
    button.setAttribute("aria-label", label);
    hint.textContent = "Reveal…";
  }
  button.addEventListener("keydown", (event) => {
    if (event.repeat && (event.key === "Enter" || event.key === " "))
      event.preventDefault();
    if (confirmReveal && event.key === "Escape") reset();
  });
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!event.isTrusted) return;
    if (!confirmReveal || button.dataset.confirm === "ready") return reveal();
    if (button.dataset.confirm) return;
    button.dataset.confirm = "waiting";
    hint.textContent = "Pause…";
    readyTimer = setTimeout(() => {
      button.dataset.confirm = "ready";
      hint.textContent = "Reveal now?";
      button.setAttribute(
        "aria-label",
        "bonkblock — Confirm reveal of this " + kind,
      );
    }, 1000);
    resetTimer = setTimeout(reset, 6000);
  });
  image.style.setProperty("anchor-name", anchor, "important");
  image.dataset.bonkblock = "covered";
  (image.closest("picture") ?? image).after(host);

  return () => {
    clearTimeout(readyTimer);
    clearTimeout(resetTimer);
    host.remove();
    if (image.style.getPropertyValue("anchor-name") === anchor) {
      image.style.setProperty("anchor-name", old, priority);
    }
    delete image.dataset.bonkblock;
  };
}
