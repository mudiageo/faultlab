import { svelteDevtools } from "@sveltejs/vite-devtools-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, lazyPlugins } from "vite-plus";
import adapter from "@sveltejs/adapter-auto";
import { sveltekit } from "@sveltejs/kit/vite";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {},
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  plugins: lazyPlugins(() => [
    svelteDevtools(),
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for project code; leave node_modules alone.
        runes: ({ filename }: { filename: string }) =>
          filename.includes("node_modules") ? undefined : true,
        experimental: { async: true },
      },
      alias: {
        "#lib": "src/lib",
        "#lib/*": "src/lib/*",
      },
      adapter: adapter(),
      experimental: { remoteFunctions: true, forkPreloads: true },
    }),
  ]),
  test: {
    expect: { requireAssertions: true },
    environment: "node",
    include: ["src/**/*.{test,spec}.{js,ts}"],
    exclude: ["src/**/*.svelte.{test,spec}.{js,ts}", "src/**/*.e2e.{js,ts}"],
  },
  devtools: { apply: "serve", clientAuth: true },
});
