import mark from "../static/mark.svg";

// The popup previews and covers share these local illustrations.
const ink = "#231f2b";
const paper = "#fffbee";
/** @type {SVGSVGElement | undefined} */
let bonk;

export function illustration(style) {
  if (style === "bonk") {
    // Parse only the bundled logo. Cloning keeps each cover self-contained.
    bonk ??= new DOMParser()
      .parseFromString(mark, "image/svg+xml")
      .querySelector("svg");
    const dog = document.importNode(bonk, true);
    dog.setAttribute("aria-hidden", "true");
    dog.style.background = "#ffda3b";
    return dog;
  }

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

  if (style === "shuffle") {
    svg.style.background = "#ffda56";
    path(
      "M23 24H35C65 24 63 72 90 72H100M23 72H35Q44 72 53 59M75 36Q81 24 90 24H100M92 12L105 24L92 36M92 60L105 72L92 84",
      "none",
      ink,
      8,
    );
  } else if (style === "eyes") {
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
  } else if (style === "gross") {
    svg.style.background = "#cbe65c";
    path("M16 76Q21 67 63 67T112 76Q110 85 64 85T16 76", "#9bb636");
    path(
      "M32 56Q26 44 44 39Q42 28 57 26Q68 24 60 13Q84 15 82 36Q99 39 95 55C113 61 104 76 91 76H36C15 76 16 58 32 56Z",
      "#935027",
      ink,
      4,
    );
    path("M29 63Q62 72 100 61Q99 73 91 73H36Q25 73 29 63", "#66351e");
    path(
      "M32 56Q44 60 55 56M95 55Q84 51 68 55M44 39Q58 42 68 38M82 36L79 36",
      "none",
      ink,
      3,
    );
    path("M53 34L61 32M41 49L47 47M70 23L73 26", "none", "#d88648", 4);
    path(
      "M40 26C46 20 33 18 39 11M90 29C84 22 99 18 93 11",
      "none",
      "#748d24",
      3,
    );
    for (const [x, y] of [
      [18, 37],
      [108, 29],
    ]) {
      path(`M${x} ${y}c-17 -3 -6 -17 0 0c1 -17 16 -9 0 0`, paper, ink, 1.7);
      path(`M${x - 5} ${y + 1}a5 4 0 1 0 10 0a5 4 0 1 0 -10 0`, ink);
    }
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
