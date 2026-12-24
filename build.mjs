import { build } from "esbuild";
import { copyFile, cp, readFile, writeFile } from "node:fs/promises";

await cp("static", "dist", { recursive: true });
await build({
  entryPoints: ["src/worker.js", "src/content.js", "src/popup.js", "src/tester.js"],
  outdir: "dist",
  target: "chrome148",
  bundle: true,
  loader: { ".svg": "text" },
  minify: true,
  banner: { js: "/* eslint-disable -- generated bundle */" },
  legalComments: "external",
  logLevel: "info",
});
for (const suffix of ["", "-simd"]) {
  const name = `tfjs-backend-wasm${suffix}.wasm`;
  await copyFile(
    `node_modules/@tensorflow/tfjs-backend-wasm/dist/${name}`,
    `dist/${name}`,
  );
}
const licenses = await Promise.all(
  ["nsfwjs", "buffer", "base64-js", "ieee754"].map(
    async (name) =>
      name + "\n" + (await readFile(`node_modules/${name}/LICENSE`, "utf8")),
  ),
);
const seedrandom = await readFile(
  "node_modules/seedrandom/seedrandom.js",
  "utf8",
);
licenses.push("seedrandom\n" + seedrandom.split("*/")[0].slice(2));
licenses.push(
  "TensorFlow.js, TensorFlow.js WASM backend and long.js\n" +
    (await readFile("node_modules/long/LICENSE", "utf8")),
);
await writeFile("dist/NOTICE.txt", licenses.join("\n"));
