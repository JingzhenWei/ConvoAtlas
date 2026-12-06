import tseslint from "typescript-eslint";

export default [
  { ignores: ["dist/**", "dist-server/**", "data/**", "playwright-report/**", "test-results/**"] },
  ...tseslint.configs.recommended,
];
