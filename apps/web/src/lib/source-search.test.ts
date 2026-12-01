import { describe, expect, it } from 'vitest';
import { filterSources, matchesSource, orderSources } from './source-search';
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

	it('keeps the list in registry order', () => {
		expect(filterSources(ALL, '').map((s) => s.id)).toEqual(['github', 'npm', 'gitlab', 'crates']);
	});

	it('narrows to the query', () => {
		expect(filterSources(ALL, 'git').map((s) => s.id)).toEqual(['github', 'gitlab']);
		expect(filterSources(ALL, 'npmjs').map((s) => s.id)).toEqual(['npm']);
		expect(filterSources(ALL, 'rails')).toEqual([]);
	});
});

describe('orderSources', () => {
	const ALL = [GITHUB, NPM, GITLAB, CRATES];

	// crates.io, GitHub, GitLab, npm, ignoring case.
	const ALPHABETICAL = ['crates', 'github', 'gitlab', 'npm'];

	it('floats the ticked rows, sorting both blocks alphabetically', () => {
		expect(orderSources(ALL, new Set(['crates'])).map((s) => s.id)).toEqual([
			'crates',
			'github',
			'gitlab',
			'npm'
		]);
		expect(orderSources(ALL, new Set(['npm', 'crates'])).map((s) => s.id)).toEqual([
			'crates',
			'npm',
			'github',
			'gitlab'
		]);
	});

	it('sorts alphabetically ignoring case when the snapshot is empty', () => {
		expect(orderSources(ALL, new Set()).map((s) => s.id)).toEqual(ALPHABETICAL);
	});

	it('puts letters first, then digits, then the TLD rows', () => {
		const mixed: SourceChoice[] = [
			{ id: 'domain.org', platformName: '.org', host: 'org' },
			{ id: '9gag', platformName: '9GAG' },
			{ id: 'about-me', platformName: 'About.me' },
			{ id: 'domain.com', platformName: '.com' }
		];

		expect(orderSources(mixed, new Set()).map((s) => s.id)).toEqual([
			'about-me',
			'9gag',
			'domain.com',
			'domain.org'
		]);
	});

	it('ignores ids the list does not carry', () => {
		expect(orderSources(ALL, new Set(['rails', 'gitlab'])).map((s) => s.id)).toEqual([
			'gitlab',
			'crates',
			'github',
			'npm'
		]);
	});
});
