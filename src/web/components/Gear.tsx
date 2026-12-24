/** A figure-eight on a bight and a boar's-hair brush: a photo of real gear, laid on the rock. */
import clipping180 from '../assets/clipping-180.webp';
import clipping280 from '../assets/clipping-280.webp';
import clipping400 from '../assets/clipping-400.webp';
import clipping540 from '../assets/clipping-540.webp';
import clippingPhoto from '../assets/clipping.webp';
import gearPhoto from '../assets/gear.webp';

/** The shadow sits on the wrapper so the image's edge fade doesn't clip it into a box. */
export function RopeAndBrush({ className = '' }: { className?: string }) {
	return (
		<div className={className} aria-hidden="true">
			<img src={gearPhoto} alt="" width={1000} height={496} decoding="async" />
		</div>
	);
}

const CLIPPING_SRCSET = `${clipping180} 180w, ${clipping280} 280w, ${clipping400} 400w, ${clipping540} 540w, ${clippingPhoto} 700w`;
// The photo's CSS widths (styles.css, .setup__art), so the browser picks the smallest file that's sharp.
const TUCKED = 'calc(1.5 * clamp(2.6rem, min(11vw, 34vh - 8.6rem), 8.5rem) + 3.5vh)';
const CLIPPING_SIZES = [
	`(max-width: 600px) min(34vw, ${TUCKED})`,
	`(max-width: 820px) min(27vw, ${TUCKED})`,
	'(max-height: 640px) min(25rem, 30vh)',
	'min(25rem, 41vh)'
].join(', ');

/**
 * A hand clipping a quickdraw, the rope still orange and the rock graded down to the page's stone.
 * “Reach” by S. F. Pitman, CC BY-NC-SA 2.0: cropped, recoloured, and edged. The licence needs the
 * credit shown with the photo, and this adaptation shares the same licence.
 */
export function ClippingPhoto({ className = '' }: { className?: string }) {
	return (
		<figure className={className}>
			<img src={clippingPhoto} srcSet={CLIPPING_SRCSET} sizes={CLIPPING_SIZES} alt="" width={700} height={829} decoding="async" />
			<figcaption className="setup__credit">
				<a href="https://www.flickr.com/photos/sfpitman/2410899837/" target="_blank" rel="noopener noreferrer">
					“Reach”
				</a>{' '}
				by S. F. Pitman,{' '}
				<a href="https://creativecommons.org/licenses/by-nc-sa/2.0/" target="_blank" rel="noopener noreferrer">
					CC BY-NC-SA 2.0
				</a>
				, recoloured
			</figcaption>
		</figure>
	);
}
