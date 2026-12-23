import { useEffect, useRef, useState, type RefObject } from 'react';
import { slideBlob } from './SlideFrame.tsx';

/** True where the browser can hand image files to the system share sheet (phones, Safari, some desktops). */
function canShareImages(): boolean {
	try {
		return !!navigator.canShare?.({ files: [new File([new Blob()], 'card.png', { type: 'image/png' })] });
	} catch {
		return false;
	}
}

/**
 * Opens the phone's share sheet with the card as an image, so it can go straight to an Instagram story.
 * Hidden where the browser can't share files; the Save button covers those.
 *
 * Browsers only allow sharing shortly after a tap (Safari: about a second), and rendering the card can
 * take longer on a phone, so the image is rendered ahead of time, once the card's animation has settled.
 */
export function ShareButton({
	frame,
	fileName,
	className,
	watch
}: {
	frame: RefObject<HTMLElement | null>;
	fileName: string;
	className: string;
	/** Re-render the image when this changes (another year, a fresh sync). */
	watch?: unknown;
}) {
	const [supported] = useState(canShareImages);
	const [retry, setRetry] = useState(false);
	const image = useRef<Promise<Blob | null> | null>(null);

	useEffect(() => {
		if (!supported) return;
		image.current = null;
		setRetry(false);
		const t = window.setTimeout(() => (image.current = slideBlob(frame.current)), 2500);
		return () => window.clearTimeout(t);
	}, [supported, frame, watch]);

	if (!supported) return null;

	const share = async () => {
		image.current ??= slideBlob(frame.current);
		const blob = await image.current;
		if (!blob) {
			image.current = null;
			return;
		}
		try {
			await navigator.share({ files: [new File([blob], fileName, { type: 'image/png' })] });
			setRetry(false);
		} catch (e) {
			// The image took too long and the tap expired; it's ready now, so a second tap shares at once.
			// AbortError just means the share sheet was closed.
			setRetry(e instanceof DOMException && e.name === 'NotAllowedError');
		}
	};

	return (
		<button className={className} onClick={share}>
			{retry ? 'Tap again to share' : 'Share'}
		</button>
	);
}
