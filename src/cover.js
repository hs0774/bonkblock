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
  button:is(:hover,:focus-visible) small { display: block; }
  button:focus-visible { outline: 3px solid #ffda56; outline-offset: -4px; }
  @container (width < 94px) {
    span::before { display: none; }
    small { font-size: 8px; padding: .32em; }
    span { padding: .32em .45em; }
  }
`);

let nextId = 0;
export function cover(image, style, reveal) {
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
  button.setAttribute("aria-label", "bonkblock — Reveal original image");
  const badge = document.createElement("span");
  badge.textContent = "bonkblock";
  const hint = document.createElement("small");
  hint.textContent = "Click to reveal";
  button.append(illustration(style), badge, hint);
  shadow.append(button);

  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.isTrusted) reveal();
  });
  image.style.setProperty("anchor-name", anchor, "important");
  image.dataset.bonkblock = "covered";
  (image.closest("picture") ?? image).after(host);

  return () => {
    host.remove();
    if (image.style.getPropertyValue("anchor-name") === anchor) {
      image.style.setProperty("anchor-name", old, priority);
    }
    delete image.dataset.bonkblock;
  };
}
