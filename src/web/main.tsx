import '@fontsource/anton';
import '@fontsource/permanent-marker';
import '@fontsource-variable/caveat';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App.tsx';

const root = document.getElementById('root')!;
// Set by the head script in index.html when this browser held a logbook last visit.
const hinted = document.documentElement.classList.contains('has-logbook');
const app = (
	<StrictMode>
		<App hinted={hinted} />
	</StrictMode>
);

if (hinted || !root.firstElementChild) {
	// Returning visitor (or dev server): drop the prerendered landing page and render from scratch.
	root.replaceChildren();
	document.documentElement.classList.remove('has-logbook');
	createRoot(root).render(app);
} else {
	hydrateRoot(root, app);
}
