import { memo, type CSSProperties } from "react";
import { defaultPieces } from "react-chessboard";

const EMPTY_SQUARE = /^[1-8]$/;
const FILE_START_CHAR_CODE = "a".charCodeAt(0);
const LAST_RANK = 8;

// A light halo plus a dark shadow keeps both piece colours readable on light
// and dark squares, in both themes.
const PIECE_SVG_STYLE: CSSProperties = {
	display: "block",
	width: "100%",
	height: "100%",
	filter: "drop-shadow(0 0 1px rgb(255 255 255 / 0.55)) drop-shadow(0 1px 1px rgb(0 0 0 / 0.45))"
};

/** Expands the board placement field of a FEN/EPD into rank rows of pieces or null. */
function placementRows(fen: string): (string | null)[][] {
	const placement = fen.split(" ")[0]!;
	const rows: (string | null)[][] = [];
	for (const row of placement.split("/")) {
		const squares: (string | null)[] = [];
		for (const char of row) {
			if (EMPTY_SQUARE.test(char)) {
				for (let empty = 0; empty < Number(char); empty += 1) squares.push(null);
			} else {
				squares.push(char);
			}
		}
		rows.push(squares);
	}
	return rows;
}

/** Maps a FEN piece char to the react-chessboard piece key ("P" -> "wP"). */
function pieceKey(piece: string): string {
	const upper = piece.toUpperCase();
	return piece === upper ? `w${upper}` : `b${upper}`;
}

interface MiniBoardProps {
	fen: string;
	className: string;
}

/**
 * Static 8x8 board preview: plain grid squares and the shared react-chessboard
 * piece SVGs, with no interactive board or drag machinery. Sized by `className`.
 */
export const MiniBoard = memo(function MiniBoard({ fen, className }: MiniBoardProps) {
	const rows = placementRows(fen);
	return (
		<div
			aria-hidden
			className={`grid aspect-square grid-cols-8 auto-rows-fr overflow-hidden select-none ${className}`}
		>
			{rows.flatMap((row, rowIndex) =>
				row.map((piece, columnIndex) => {
					const light = (rowIndex + columnIndex) % 2 === 0;
					const key = piece === null ? null : pieceKey(piece);
					const Piece = key === null ? undefined : defaultPieces[key];
					const square = `${String.fromCharCode(FILE_START_CHAR_CODE + columnIndex)}${LAST_RANK - rowIndex}`;
					return (
						<div
							key={square}
							data-square={square}
							data-piece={key ?? ""}
							className={`relative flex items-center justify-center ${light ? "bg-[var(--board-light)]" : "bg-[var(--board-dark)]"}`}
						>
							{Piece ? (
								<span className="absolute inset-[4%]">
									<Piece svgStyle={PIECE_SVG_STYLE} />
								</span>
							) : null}
						</div>
					);
				})
			)}
		</div>
	);
});
