/** A figure-eight on a bight and a boar's-hair brush: a photo of real gear, laid on the rock. */
import gearPhoto from '../assets/gear.webp';

/** The shadow sits on the wrapper so the image's edge fade doesn't clip it into a box. */
export function RopeAndBrush({ className = '' }: { className?: string }) {
	return (
		<div className={className} aria-hidden="true">
			<img src={gearPhoto} alt="" width={1000} height={496} decoding="async" />
		</div>
	);
}
