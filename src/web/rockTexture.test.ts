import { describe, expect, it } from 'vitest';
import { ROCKS, rockSvg } from './rockTexture.ts';

describe('rock textures', () => {
	it('adds crystals only to speckled rocks', () => {
		expect(rockSvg('granite')).toContain(ROCKS.granite.speckle);
		expect(rockSvg('limestone')).not.toContain('speckColor');
	});

	it('draws soft basalt with the same grain as basalt and half the chalk haze', () => {
		const seeds = (svg: string) => svg.match(/seed="\d+"/g);
		expect(seeds(rockSvg('basalt-soft'))).toEqual(seeds(rockSvg('basalt')));
		expect(rockSvg('basalt')).toContain('0 0 0 0.9 -0.58');
		expect(rockSvg('basalt-soft')).toContain('0 0 0 0.45 -0.29');
	});
});
