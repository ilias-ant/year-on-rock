import clipping180 from '../assets/clipping-180.webp';
import clipping280 from '../assets/clipping-280.webp';
import clipping400 from '../assets/clipping-400.webp';
import clipping540 from '../assets/clipping-540.webp';
import clippingPhoto from '../assets/clipping.webp';

const CLIPPING_SRCSET = `${clipping180} 180w, ${clipping280} 280w, ${clipping400} 400w, ${clipping540} 540w, ${clippingPhoto} 700w`;
// The photo's CSS widths (styles.css, .setup__art), so the browser picks the smallest file that's sharp.
const CLIPPING_SIZES = ['(max-width: 820px) min(76vw, 27rem)', '(max-height: 640px) min(21rem, 25vh)', 'min(21rem, 34vh)'].join(', ');

/**
 * A hand clipping a quickdraw, the rope still orange and the rock graded down to the page's stone.
 * “Reach” by S. F. Pitman, CC BY-NC-SA 2.0: cropped, recoloured, and edged. The licence needs the
 * credit on the page with the photo (PhotoCredit, in the landing footer), and this adaptation shares
 * the same licence.
 */
export function ClippingPhoto({ className = '' }: { className?: string }) {
	return (
		<div className={className}>
			<img src={clippingPhoto} srcSet={CLIPPING_SRCSET} sizes={CLIPPING_SIZES} alt="" width={700} height={1000} decoding="async" />
		</div>
	);
}

export function PhotoCredit() {
	return (
		<p className="setup__credit">
			Photo:{' '}
			<a href="https://www.flickr.com/photos/sfpitman/2410899837/" target="_blank" rel="noopener noreferrer">
				“Reach”
			</a>{' '}
			by S. F. Pitman,{' '}
			<a href="https://creativecommons.org/licenses/by-nc-sa/2.0/" target="_blank" rel="noopener noreferrer">
				CC BY-NC-SA 2.0
			</a>
			, recoloured
		</p>
	);
}
