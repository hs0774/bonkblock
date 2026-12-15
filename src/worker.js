import { env, setBackend } from "@tensorflow/tfjs";
import { setWasmPaths } from "@tensorflow/tfjs-backend-wasm";
import { load } from "nsfwjs/core";
import { MobileNetV2Model } from "nsfwjs/models/mobilenet_v2";

async function initialize() {
  // MV3 service workers cannot spawn the WASM backend’s blob workers.
  env().set("WASM_HAS_MULTITHREAD_SUPPORT", false);
  setWasmPaths(chrome.runtime.getURL("/"));
  if (!(await setBackend("wasm"))) throw new Error("WASM unavailable");
  return load("MobileNetV2", { modelDefinitions: [MobileNetV2Model] });
}

let ready;
async function classify(pixels) {
  ready ??= initialize();
  const model = await ready;
  const predictions = await model.classify(pixels);
  const scores = Object.fromEntries(
    predictions.map(({ className, probability }) => [className, probability]),
  );
  return { explicit: scores.Porn + scores.Hentai, suggestive: scores.Sexy };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  const pixels = message?.pixels;
  if (
    sender.id !== chrome.runtime.id ||
    !(pixels instanceof ImageData) ||
    pixels.width !== 224 ||
    pixels.height !== 224
  )
    return;
  classify(pixels).then(respond, () => respond(null));
  return true;
});
