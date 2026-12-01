import { describe, expect, it } from 'vitest';
import { hostOf } from './selection';

describe('hostOf', () => {
	it('returns the hostname of a public page', () => {
		expect(hostOf('https://github.com/someone')).toBe('github.com');
		expect(hostOf('https://crates.io/crates/someone')).toBe('crates.io');
	});

	it('drops a leading www so "cpan" is not hidden behind it', () => {
		expect(hostOf('https://www.cpan.org/modules/someone')).toBe('cpan.org');
	});

	it('returns undefined for a value that is not a URL', () => {
		expect(hostOf('')).toBeUndefined();
		expect(hostOf('/relative/path')).toBeUndefined();
	});
});
