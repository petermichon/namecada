/**
 * Shared formatting for every JS/TS/CSS/HTML/Markdown file in the repo.
 *
 * `apps/web` layers the Svelte and Tailwind plugins on top of this; `apps/site`
 * and the root files use it as-is. Prettier resolves the nearest config, so a
 * file under `apps/web` still picks up its own.
 */
/** @type {import("prettier").Config} */
const config = {
	useTabs: true,
	singleQuote: true,
	trailingComma: 'none',
	printWidth: 100
};

export default config;
