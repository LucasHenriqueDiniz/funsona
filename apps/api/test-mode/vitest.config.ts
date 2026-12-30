import { defineConfig, mergeConfig } from "vitest/config";
import api from "../vitest.config.js";

/** The runs against Stripe itself, in test mode. `pnpm test` never picks these files up. See docs/product/premium-launch.md. */
export default mergeConfig(
  api,
  defineConfig({
    test: {
      include: ["test-mode/*.live.ts"],
      // Moving a test clock takes Stripe up to a minute, and a person needs longer than that.
      testTimeout: 60 * 60_000,
      hookTimeout: 5 * 60_000,
      silent: false,
      reporters: ["verbose"],
    },
  })
);
