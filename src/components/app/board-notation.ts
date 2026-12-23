import type { CSSProperties } from "react";

// Coordinates are flat warm cream labels with no backing plate; a tight dark
// outline and small drop shadow keep them legible over light and occupied squares.
const NOTATION_COLOR = "#EADFC7";
const NOTATION_TEXT_STYLE: CSSProperties = {
	color: NOTATION_COLOR,
	fontSize: "12px",
	fontWeight: 800,
	lineHeight: 1,
	letterSpacing: "0.02em",
	textShadow: "0 0 1px rgba(0, 0, 0, 0.95), 0 1px 1px rgba(0, 0, 0, 0.9)",
	WebkitTextStroke: "0.3px rgba(0, 0, 0, 0.55)",
	zIndex: 20,
	pointerEvents: "none",
	userSelect: "none"
};
const ALPHA_NOTATION_STYLE: CSSProperties = {
	...NOTATION_TEXT_STYLE,
	position: "absolute",
	bottom: "3px",
	right: "3px"
};
const NUMERIC_NOTATION_STYLE: CSSProperties = {
	...NOTATION_TEXT_STYLE,
	position: "absolute",
	top: "3px",
	left: "3px"
};
const SQUARE_NOTATION_STYLE: CSSProperties = { color: NOTATION_COLOR };

/** Shared react-chessboard notation options spread into every board's `options`. */
export const BOARD_NOTATION_OPTIONS = {
	showNotation: true,
	darkSquareNotationStyle: SQUARE_NOTATION_STYLE,
	lightSquareNotationStyle: SQUARE_NOTATION_STYLE,
	alphaNotationStyle: ALPHA_NOTATION_STYLE,
	numericNotationStyle: NUMERIC_NOTATION_STYLE
} as const;
