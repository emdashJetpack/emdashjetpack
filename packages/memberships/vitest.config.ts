import { emdashPluginTest } from "@emdash-cms/plugin-test/config";
import { defineConfig } from "vite-plus";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [emdashPluginTest({ dir: fileURLToPath(new URL(".", import.meta.url)) })],
  test: {
    clearMocks: false,
    name: "memberships",
    include: ["tests/**/*.{test,spec}.ts"],
  },
});
