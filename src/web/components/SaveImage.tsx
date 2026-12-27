import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { slideBlob } from './SlideFrame.tsx';

/** True where the browser can hand image files to the system share sheet (phones, Safari, some desktops). */
export function canShareImages(): boolean {
	try {
		return !!navigator.canShare?.({ files: [new File([new Blob()], 'card.png', { type: 'image/png' })] });
	} catch {
		return false;
	}
}

/**
 * Phones save through the share sheet: its Save Image puts the card in Photos, next to Instagram.
 * A download would land in Files, where Instagram can't see it. Desktops keep the download.
 */
function savesToPhotos(): boolean {
	return canShareImages() && window.matchMedia('(pointer: coarse)').matches;
}

function download(blob: Blob, fileName: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = fileName;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Opens the share sheet with the card; true when the tap that asked for it had expired. */
async function shareImage(file: File): Promise<boolean> {
	try {
		await navigator.share({ files: [file] });
		return false;
	} catch (e) {
		// AbortError just means the share sheet was closed.
		return e instanceof DOMException && e.name === 'NotAllowedError';
	}
}

/**
 * Saves a card as a 1080×1920 PNG: a download on desktops, the share sheet on phones.
 *
 * Browsers only open the share sheet shortly after a tap, and rendering the card can take longer on a
 * phone. Then `sheet` shows the finished image instead: press and hold it to save it to Photos, or tap
 * Share, which opens at once now that the image is ready.
 */
export function useSaveImage() {
	const [ready, setReady] = useState<File | null>(null);

	const save = async (container: HTMLElement | null, fileName: string) => {
		const blob = await slideBlob(container);
		if (!blob) return;
		if (!savesToPhotos()) return download(blob, fileName);
		const file = new File([blob], fileName, { type: 'image/png' });
		if (await shareImage(file)) setReady(file);
	};

	const sheet = ready && <PhotoSheet file={ready} onClose={() => setReady(null)} />;
	return { save, sheet };
}

function PhotoSheet({ file, onClose }: { file: File; onClose: () => void }) {
	const [url] = useState(() => URL.createObjectURL(file));
	useEffect(() => () => URL.revokeObjectURL(url), [url]);
	useEffect(() => {
		// Capture, so Escape closes this sheet and not the story underneath it.
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return;
			e.stopPropagation();
			onClose();
		};
		window.addEventListener('keydown', onKey, true);
		return () => window.removeEventListener('keydown', onKey, true);
	}, [onClose]);

	const share = async () => {
		if (!(await shareImage(file))) onClose();
	};

	// On the page itself: inside a tilted card, `position: fixed` would pin it to the card, not the screen.
	return createPortal(
		<div className="photo-sheet" role="dialog" aria-modal="true" aria-label="Save your card">
			<img className="photo-sheet__img" src={url} alt="Your card, ready to save" />
			<p className="photo-sheet__hint">Press and hold the card to save it to your photos.</p>
			<div className="photo-sheet__actions">
				<button className="btn btn--light btn--sm" onClick={share}>
					Share
				</button>
				<button className="btn btn--ghost btn--sm" onClick={onClose}>
					Close
				</button>
			</div>
		</div>,
		document.body
	);
}
