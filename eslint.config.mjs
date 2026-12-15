import js from "@eslint/js";
import globals from "globals";

const config = [
  { ignores: ["dist/"] },
  js.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, chrome: "readonly" } } },
  { files: ["**/*.mjs"], languageOptions: { globals: globals.node } },
];

export default config;
