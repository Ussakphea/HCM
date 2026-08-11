import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Phase 1 pages fetch on mount with useEffect + useState, the standard
      // pattern for client components without a data layer (React Query, RSC)
      // in front of them yet. Worth revisiting if/when one gets added — not
      // worth blocking every CRUD screen on today.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
