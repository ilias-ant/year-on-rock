/** Build-time render of the landing page into index.html, so it paints before any JS runs. */
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App.tsx';

// Must match the client's first render in main.tsx, or hydration falls back to a full render.
export const render = () =>
	renderToString(
		<StrictMode>
			<App hinted={false} />
		</StrictMode>
	);
