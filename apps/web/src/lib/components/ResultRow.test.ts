import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ResultRow from './ResultRow.svelte';
import type { Row } from '$lib/rows';

function row(status: Row['status'], url = 'https://example.com/acema', paid = false): Row {
	return {
		id: `github-${status}`,
		platform: 'github',
		platformName: 'GitHub',
		name: 'acema',
		url,
		status,
		paid
	};
}

function statusSlot(row: Row): string {
	return render(ResultRow, { props: { row } }).body;
}

describe('ResultRow', () => {
	it('labels unsupported rows as not checked with an icon, not a verdict', () => {
		const html = statusSlot(row('unsupported'));

		expect(html).toContain('not checked');
		expect(html).not.toContain('>available<');
		expect(html).not.toContain('unavailable');
		expect(html).not.toContain('unknown');
		expect(html).toContain('<svg');
	});

	it('still labels the verdict statuses', () => {
		expect(statusSlot(row('available'))).toContain('available');
		expect(statusSlot(row('taken'))).toContain('unavailable');
		expect(statusSlot(row('unknown'))).toContain('unknown');
	});

	it('reads an invalid name as unavailable and puts the reason under the URL', () => {
		const html = statusSlot({ ...row('invalid'), detail: 'outside the length limit' });

		expect(html).toContain('unavailable');
		expect(html).not.toContain('>invalid<');
		expect(html).toContain('outside the length limit');
	});

	it('keeps the row to the source, the URL and the verdict', () => {
		const html = statusSlot({ ...row('unknown'), detail: 'rate limited' });

		expect(html).not.toContain('rate limited');
	});

	it('uses the same rounded row treatment as the status filters', () => {
		const html = statusSlot(row('available'));
		const anchor = html.match(/<a[^>]*class="([^"]*)"/)?.[1] ?? '';

		expect(anchor).toContain('rounded-md');
		expect(anchor).toContain('px-2');
		expect(anchor).toContain('hover:bg-');
		expect(html).not.toContain('border-b');
	});

	it('marks only paid sources', () => {
		expect(statusSlot(row('available'))).not.toContain('Paid');
		expect(statusSlot(row('available', undefined, true))).toContain('Paid');
	});

	it('shows the known source and URL while checking', () => {
		const html = statusSlot(row('pending'));

		expect(html).toContain('GitHub');
		expect(html).toContain('example.com/acema');
		expect(html).toContain('checking');
		expect(html).not.toContain('animate-pulse');
	});

	it('links a row while it is still checking', () => {
		const html = statusSlot(row('pending'));

		expect(html).toContain('href="https://example.com/acema"');
		expect(html).toContain('target="_blank"');
	});
});
