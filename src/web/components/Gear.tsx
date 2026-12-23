/** A figure-eight on a bight and a boar's-hair brush: a photo of real gear, laid on the rock. */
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

/**
 * A hand clipping a quickdraw, the rope still orange and the rock graded down to the page's stone.
 * “Reach” by S. F. Pitman, CC BY-NC-SA 2.0: cropped, recoloured, and edged. The licence needs the
 * credit shown with the photo, and this adaptation shares the same licence.
 */
export function ClippingPhoto({ className = '' }: { className?: string }) {
	return (
		<figure className={className}>
			<img src={clippingPhoto} alt="" width={700} height={829} decoding="async" />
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
