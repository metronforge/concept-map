import tseslint from "typescript-eslint";
export default [
  {
    files: ["src/**/*.ts"],
    languageOptions: { parser: tseslint.parser },
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-restricted-syntax": [
        "error",
        { selector: "ExportDefaultDeclaration", message: "Use named exports" },
        { selector: "TSEnumDeclaration", message: "Use value unions" },
      ],
    },
  },
  {
    files: [
      "src/schema.ts",
      "src/schema/**/*.ts",
      "src/model/**/*.ts",
      "src/trace/**/*.ts",
      "src/color/**/*.ts",
      "src/render/**/*.ts",
      "src/layout/**/*.ts",
    ],
    ignores: [
      "src/layout/errors.ts",
      "src/layout/stated-errors.ts",
      "src/color/errors.ts",
    ],
    rules: {
      "no-restricted-syntax": [
        "error",
        { selector: "ClassDeclaration", message: "Core uses pure functions" },
        { selector: "ClassExpression", message: "Core uses pure functions" },
        { selector: "ExportDefaultDeclaration", message: "Use named exports" },
        { selector: "TSEnumDeclaration", message: "Use value unions" },
      ],
    },
  },
  {
    // Playwright loads test files as native ES modules, which reject a JSON
    // import without an attribute; Vitest accepts both, so the bug shows up
    // only in CI browser jobs. Require the attribute everywhere outside src.
    files: ["test/**/*.ts", "scripts/**/*.mjs", "demo/**/*.{js,ts}"],
    languageOptions: { parser: tseslint.parser },
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "ImportDeclaration[source.value=/\\.json$/]:not(:has(ImportAttribute))",
          message: 'Import JSON with { type: "json" }',
        },
      ],
    },
  },
];
