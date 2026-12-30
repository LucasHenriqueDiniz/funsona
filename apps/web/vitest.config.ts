import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // What `astro:middleware` is inside Astro, so the tests run the middleware of the site as it is.
      "astro:middleware": "astro/virtual-modules/middleware.js",
    },
  },
});
