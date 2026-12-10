/**
 * A king, drawn in the spirit of the Lichess pieces: cross, crown band, tapered
 * body and a wide foot, readable at 16px as a favicon.
 */
export function Logo({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 24 24"
			className={className}
			aria-hidden
			fill="currentColor"
		>
			<path d="M12 1.2a.95.95 0 0 1 .95.95v.8h.8a.95.95 0 1 1 0 1.9h-.8v.8a.95.95 0 1 1-1.9 0v-.8h-.8a.95.95 0 1 1 0-1.9h.8v-.8A.95.95 0 0 1 12 1.2Z" />
			<path d="M9.4 6.6h5.2c.5 0 .9.4.9.9v1.1c0 .3-.1.6-.3.8l-1 1.1c-.3.3-.2.9.2 1.1l2 1.2c1.1.7 1.8 1.9 1.8 3.2v1.4H6.2v-1.4c0-1.3.7-2.5 1.8-3.2l2-1.2c.4-.2.5-.8.2-1.1l-1-1.1a1.2 1.2 0 0 1-.3-.8V7.5c0-.5.4-.9.9-.9h-.4Z" />
			<rect
				x="5.6"
				y="18.6"
				width="12.8"
				height="2.6"
				rx="1.3"
			/>
		</svg>
	);
}
