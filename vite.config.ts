import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { defineConfig } from "vite";

const REACT_DEDUPE = [
  "react",
  "react-dom",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
  "@tanstack/react-query",
  "@tanstack/query-core",
];

export default defineConfig(async ({ command }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  resolve: {
    dedupe: REACT_DEDUPE,
  },
  optimizeDeps: {
    include: [...REACT_DEDUPE.filter((name) => name.startsWith("react")), "react-dom/client"],
    ignoreOutdatedRequests: true,
  },
  plugins: [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: {
          files: ["**/server/**", "**/*.server.*"],
          specifiers: ["server-only"],
        },
      },
    }),
    ...(command === "build"
      ? [(await import("nitro/vite")).nitro({ defaultPreset: "cloudflare-module" })]
      : []),
    viteReact(),
  ],
}));
