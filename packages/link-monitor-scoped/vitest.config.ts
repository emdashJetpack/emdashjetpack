import { emdashPluginTest } from "@emdash-cms/plugin-test/config";
import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
	plugins: [emdashPluginTest({ dir: fileURLToPath(new URL(".", import.meta.url)) })],
	test: {
		name: "link-monitor-scoped",
		include: ["tests/**/*.{test,spec}.ts"],
	},
});