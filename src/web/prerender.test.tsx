import { describe, expect, it } from 'vitest';
import { render } from './prerender.tsx';

describe('build-time prerender', () => {
	it('renders the landing page to HTML without a browser', () => {
		const html = render();
		expect(html).toContain('Your year');
		expect(html).toContain('Choose CSV file');
	});
});
