import { describe, expect, it } from 'vitest';
import { filterSources, matchesSource } from './source-search';
import type { SourceChoice } from './selection';

const GITHUB: SourceChoice = { id: 'github', platformName: 'GitHub', host: 'github.com' };
const NPM: SourceChoice = { id: 'npm', platformName: 'npm', host: 'npmjs.com' };
const GITLAB: SourceChoice = { id: 'gitlab', platformName: 'GitLab', host: 'gitlab.com' };
const CRATES: SourceChoice = { id: 'crates', platformName: 'crates.io', host: 'crates.io' };

describe('matchesSource', () => {
	it('finds a row by its platform name and its id', () => {
		expect(matchesSource(GITHUB, 'github')).toBe(true);
		expect(matchesSource(GITHUB, 'git')).toBe(true);
		expect(matchesSource(NPM, 'npm')).toBe(true);
	});

	it('finds a row by the host people actually recognise', () => {
		expect(matchesSource(NPM, 'npmjs')).toBe(true);
		expect(matchesSource(CRATES, 'crates.io')).toBe(true);
	});

	it('ignores case, spacing and punctuation', () => {
		expect(matchesSource(GITLAB, 'GIT LAB')).toBe(true);
		expect(matchesSource(NPM, 'npm.js')).toBe(true);
		expect(matchesSource(GITHUB, 'git-hub')).toBe(true);
	});

	it('does not match an unrelated row', () => {
		expect(matchesSource(GITHUB, 'pypi')).toBe(false);
	});

	it('treats an empty or punctuation-only query as a wildcard', () => {
		expect(matchesSource(GITHUB, '')).toBe(true);
		expect(matchesSource(GITHUB, '   ')).toBe(true);
	});
});

describe('filterSources', () => {
	const ALL = [GITHUB, NPM, GITLAB, CRATES];

	it('keeps the list in registry order rather than regrouping it', () => {
		const picked = new Set(['crates']);

		expect(
			filterSources(ALL, { query: '', onlySelected: false, selectedIds: picked }).map((s) => s.id)
		).toEqual(['github', 'npm', 'gitlab', 'crates']);
	});

	it('shows only the selected rows when the view is on', () => {
		const picked = new Set(['crates', 'github']);

		expect(
			filterSources(ALL, { query: '', onlySelected: true, selectedIds: picked }).map((s) => s.id)
		).toEqual(['github', 'crates']);
	});

	it('combines the selected view with the query', () => {
		const picked = new Set(['github', 'gitlab']);

		expect(
			filterSources(ALL, { query: 'git', onlySelected: true, selectedIds: picked }).map((s) => s.id)
		).toEqual(['github', 'gitlab']);
		expect(filterSources(ALL, { query: 'npm', onlySelected: true, selectedIds: picked })).toEqual(
			[]
		);
	});

	it('returns nothing when the selected view has no selection', () => {
		expect(filterSources(ALL, { query: '', onlySelected: true, selectedIds: new Set() })).toEqual(
			[]
		);
	});
});
