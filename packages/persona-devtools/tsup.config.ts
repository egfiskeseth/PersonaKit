import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    node: "src/node.ts",
    vite: "src/vite.ts",
    a11y: "src/a11y/index.ts",
    react: "src/react/index.ts",
    // The production stub shares react.d.ts; the CLI needs no types.
    "react.prod": "src/react/prod.ts",
    cli: "src/cli/cli.ts",
  },
  format: "esm",
  dts: { entry: { index: "src/index.ts", node: "src/node.ts", vite: "src/vite.ts", a11y: "src/a11y/index.ts", react: "src/react/index.ts" } },
  clean: true,
  external: ["react", "react-dom", "vite"],
});
