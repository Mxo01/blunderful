import type { CSSProperties } from "react";
import {
	Chessboard,
	type Arrow,
	type PieceDropHandlerArgs,
	type PieceHandlerArgs,
	type SquareHandlerArgs
} from "react-chessboard";
import { BOARD_NOTATION_OPTIONS } from "@/components/app/board-notation";

interface OpeningBoardProps {
	position: string;
	orientation: "white" | "black";
	arrows: Arrow[];
	interactive: boolean;
	canDragPiece?: (args: PieceHandlerArgs) => boolean;
	onPieceDrop?: (args: PieceDropHandlerArgs) => boolean;
	onSquareClick?: (args: SquareHandlerArgs) => void;
	squareStyles?: Record<string, CSSProperties>;
	className: string;
}

/** Shared openings board, styled like the Learn lesson board. */
export function OpeningBoard({
	position,
	orientation,
	arrows,
	interactive,
	canDragPiece,
	onPieceDrop,
	onSquareClick,
	squareStyles,
	className
}: OpeningBoardProps) {
	return (
		<div className={className}>
			<Chessboard
				options={{
					position,
					boardOrientation: orientation,
					allowDragging: interactive,
					allowDrawingArrows: false,
					arrows,
					...BOARD_NOTATION_OPTIONS,
					showAnimations: false,
					boardStyle: { borderRadius: "0.5rem", overflow: "hidden" },
					darkSquareStyle: { backgroundColor: "var(--board-dark)" },
					lightSquareStyle: { backgroundColor: "var(--board-light)" },
					canDragPiece,
					onPieceDrop,
					onSquareClick,
					squareStyles
				}}
			/>
		</div>
	);
}
