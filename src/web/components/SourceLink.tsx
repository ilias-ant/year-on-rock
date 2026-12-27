export const REPO_URL = 'https://github.com/ilias-ant/year-on-rock';

/** The footer line pointing at the open-source code. */
export function SourceLink({ className }: { className: string }) {
	return (
		<p className={className}>
			{/* U+FE0E keeps the heart a chalk glyph; iOS would otherwise swap in the red emoji. */}
			Made with <span className="heart">{'\u2665\uFE0E'}</span> for climbers ·{' '}
			<a href={REPO_URL} target="_blank" rel="noopener noreferrer">
				Open source on GitHub
			</a>
		</p>
	);
}
