/**
 * Lichess knight, line art from lichess-org/lila (AGPL-3.0):
 * https://github.com/lichess-org/lila/blob/master/public/logo/lichess.svg
 * Line-only on purpose: a filled square would erase the art in one theme.
 * The source sets no stroke-width (SVG default 1), which at size-4 would shrink
 * to 0.32px, so the line is kept at 1 CSS px instead of scaling with the viewBox.
 */
export function LichessMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 50 50"
			className={className}
			aria-hidden
			fill="none"
			stroke="currentColor"
			strokeLinejoin="round"
			strokeWidth={1}
		>
			<path
				d="M38.956.5c-3.53.418-6.452.902-9.286 2.984C5.534 1.786-.692 18.533.68 29.364 3.493 50.214 31.918 55.785 41.329 41.7c-7.444 7.696-19.276 8.752-28.323 3.084S-.506 27.392 4.683 17.567C9.873 7.742 18.996 4.535 29.03 6.405c2.43-1.418 5.225-3.22 7.655-3.187l-1.694 4.86 12.752 21.37c-.439 5.654-5.459 6.112-5.459 6.112-.574-1.47-1.634-2.942-4.842-6.036-3.207-3.094-17.465-10.177-15.788-16.207-2.001 6.967 10.311 14.152 14.04 17.663 3.73 3.51 5.426 6.04 5.795 6.756 0 0 9.392-2.504 7.838-8.927L37.4 7.171z"
				vectorEffect="non-scaling-stroke"
			/>
		</svg>
	);
}
