import globals from "globals";
import pluginJs from "@eslint/js";

export default [
  {
    ignores: ["node_modules/**", "dist/**", "dist-nsite/**", "vendor/**"],
  },
  {
    languageOptions: { 
        globals: {
            ...globals.browser,
            ...globals.es2021,
            PlebsNostr: "readonly"
        },
        sourceType: "module"
    }
  },
  pluginJs.configs.recommended,
  {
    files: ["tools/**/*.mjs"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    rules: {
        "no-unused-vars": "warn",
        "no-undef": "warn",
        "no-console": "off"
    }
  }
];
