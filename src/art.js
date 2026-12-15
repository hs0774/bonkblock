// The popup previews and covers share these three small local illustrations.
const ink = "#231f2b";
const paper = "#fffbee";

export function illustration(style) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 128 96");
  svg.setAttribute("aria-hidden", "true");

  function path(d, fill, stroke = "none", width = 0) {
    const shape = document.createElementNS(ns, "path");
    shape.setAttribute("d", d);
    shape.setAttribute("fill", fill);
    shape.setAttribute("stroke", stroke);
    shape.setAttribute("stroke-width", String(width));
    shape.setAttribute("stroke-linecap", "round");
    shape.setAttribute("stroke-linejoin", "round");
    svg.append(shape);
  }

  if (style === "eyes") {
    svg.style.background = "#55428c";
    path(
      "M6 28L59 43C59 74 4 78 6 28M122 28L69 43C69 74 124 78 122 28",
      "#e6f790",
    );
    path(
      "M29 35L48 40Q49 60 39 60Q28 60 29 35M99 35L80 40Q79 60 89 60Q100 60 99 35",
      ink,
    );
    path("M6 26L59 41M122 26L69 41", "none", ink, 5);
  } else if (style === "grid") {
    svg.style.background = "#d7dcd3";
    for (let i = 0; i <= 128; i += 16) {
      path(`M${i} 0v96M0 ${i}h128`, "none", "#abb5ac", 1);
    }
  } else {
    svg.style.background = "#ffa589";
    path("M64 0V36", "none", ink, 2);
    path(
      "M48 44L28 24L18 35M43 49L18 42L7 57M44 56L20 61L15 78M50 63L35 74L36 88M80 44L100 24L110 35M85 49L110 42L121 57M84 56L108 61L113 78M78 63L93 74L92 88",
      "none",
      ink,
      5,
    );
    path("M37 53C37 17 91 17 91 53C91 85 37 85 37 53", ink);
    path(
      "M47 51a8 11 0 1 0 16 0a8 11 0 1 0-16 0M65 51a8 11 0 1 0 16 0a8 11 0 1 0-16 0",
      paper,
    );
    path(
      "M54 53a3.5 5 0 1 0 7 0a3.5 5 0 1 0-7 0M67 53a3.5 5 0 1 0 7 0a3.5 5 0 1 0-7 0",
      ink,
    );
  }
  return svg;
}
