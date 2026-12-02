import globals from "globals";
import pluginJs from "@eslint/js";

export default [
  {
    ignores: ["node_modules/**", "dist/**", "dist-nsite/**", "vendor/**", "public/**", "test-results/**", "playwright-report/**"],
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
    files: ["tools/**/*.mjs", "playwright.config.mjs"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    // Legacy classic scripts predate these rules. They are reported as
    // warnings so `npm run lint` stays a useful baseline while the code is
    // split into modules.
    files: ["app.js", "peertube.js", "nostr.js"],
    rules: {
        "no-dupe-keys": "warn",
        "no-async-promise-executor": "warn",
        "no-case-declarations": "warn",
        "no-empty": "warn",
    },
  },
  {
    // The translation tables predate linting and contain a handful of
    // duplicate keys (last value wins). Deduplicating them is a separate
    // content change, not part of the mechanical module split.
    files: ["js/i18n/translations.js"],
    rules: {
        "no-dupe-keys": "warn",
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
