import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const starterRoot = resolve(here, "../../starter");

const targetArg = process.argv[2];
if (!targetArg || targetArg === "--help" || targetArg === "-h") {
	console.log(`Usage: create-emdashjetpack <directory>

Copies packages/starter reference files into <directory> (created if missing).
Rename *.example.* files after copying (see packages/starter/README.md).`);
	process.exit(targetArg ? 0 : 1);
}

const target = resolve(process.cwd(), targetArg);
if (existsSync(target) && existsSync(join(target, "astro.config.example.mjs"))) {
	console.error(`Refusing to overwrite an existing Jetpack starter at ${target}`);
	process.exit(1);
}

mkdirSync(target, { recursive: true });
cpSync(starterRoot, target, {
	recursive: true,
	filter: (src) => !src.includes(`${starterRoot}/node_modules`),
});

console.log(`Wrote EmDash Jetpack starter reference to ${target}`);
console.log("Next: read README.md, rename example files, and pnpm add the plugin packages.");