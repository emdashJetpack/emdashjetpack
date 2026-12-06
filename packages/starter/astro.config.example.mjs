import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";

import jetpack from "emdashjetpack";
import jetpackCrm from "@emdashjetpack/crm";
import jetpackNewsletter from "@emdashjetpack/newsletter";
import jetpackLinkMonitor from "@emdashjetpack/link-monitor";
// Stricter trust contract (declare allowedHosts in the manifest):
// import jetpackLinkMonitor from "@emdashjetpack/link-monitor-scoped";

export default defineConfig({
	output: "server",
	adapter: node({ mode: "standalone" }),
	integrations: [
		react(),
		emdash({
			database: sqlite({ url: "file:./data.db" }),
			storage: local({
				directory: "./uploads",
				baseUrl: "/_emdash/api/media/file",
			}),
			plugins: [
				jetpack,
				jetpackCrm,
				jetpackNewsletter,
				jetpackLinkMonitor,
			],
		}),
	],
	devToolbar: { enabled: false },
});