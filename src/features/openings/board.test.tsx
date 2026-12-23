import { render } from "@testing-library/react";
import type { CSSProperties } from "react";
import type {
	Arrow,
	ChessboardOptions,
	PieceDropHandlerArgs,
	PieceHandlerArgs,
	SquareHandlerArgs
} from "react-chessboard";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { BOARD_NOTATION_OPTIONS } from "@/components/app/board-notation";
import { OpeningBoard } from "./board";

const capturedBoard = vi.hoisted(() => ({ options: null as ChessboardOptions | null }));

vi.mock("react-chessboard", () => ({
	Chessboard: ({ options }: { options?: ChessboardOptions }) => {
		capturedBoard.options = options ?? null;
		return <div data-testid="chessboard-stub" />;
	}
}));

const POSITION = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
const BOARD_CLASS = "opening-board-wrap";
const ARROW: Arrow = { startSquare: "e2", endSquare: "e4", color: "#2563eb" };
const SQUARE_STYLES: Record<string, CSSProperties> = { e2: { backgroundColor: "#f59e0b" } };
const EXPECTED_BOARD_STYLE = { borderRadius: "0.5rem", overflow: "hidden" };
const EXPECTED_DARK_STYLE = { backgroundColor: "var(--board-dark)" };
const EXPECTED_LIGHT_STYLE = { backgroundColor: "var(--board-light)" };

describe("OpeningBoard", () => {
	beforeEach(() => {
		capturedBoard.options = null;
	});

	it("renders a locked white board without callbacks or custom square styles", () => {
		// GIVEN a static opening position
		// WHEN the board renders without optional handlers
		const testSubject = render(
			<OpeningBoard
				position={POSITION}
				orientation="white"
				arrows={[]}
				interactive={false}
				className={BOARD_CLASS}
			/>
		);

		// THEN the wrapper carries the passed class and hosts the board
		expect(testSubject.container.firstElementChild).toHaveClass(BOARD_CLASS);
		expect(testSubject.getByTestId("chessboard-stub")).toBeInTheDocument();

		// THEN the options lock the board and spread the shared notation settings
		expect(capturedBoard.options).toMatchObject({
			position: POSITION,
			boardOrientation: "white",
			allowDragging: false,
			allowDrawingArrows: false,
			arrows: [],
			showAnimations: false,
			boardStyle: EXPECTED_BOARD_STYLE,
			darkSquareStyle: EXPECTED_DARK_STYLE,
			lightSquareStyle: EXPECTED_LIGHT_STYLE,
			...BOARD_NOTATION_OPTIONS
		});

		// THEN the optional handler props stay unset
		expect(capturedBoard.options?.canDragPiece).toBeUndefined();
		expect(capturedBoard.options?.onPieceDrop).toBeUndefined();
		expect(capturedBoard.options?.onSquareClick).toBeUndefined();
		expect(capturedBoard.options?.squareStyles).toBeUndefined();
	});

	it("forwards orientation, arrows, interactivity and optional handlers", () => {
		// GIVEN callbacks, square styles and an arrow
		const canDragPiece = vi.fn<(args: PieceHandlerArgs) => boolean>(() => true);
		const onPieceDrop = vi.fn<(args: PieceDropHandlerArgs) => boolean>(() => false);
		const onSquareClick = vi.fn<(args: SquareHandlerArgs) => void>();

		// WHEN the interactive black board renders
		render(
			<OpeningBoard
				position={POSITION}
				orientation="black"
				arrows={[ARROW]}
				interactive
				canDragPiece={canDragPiece}
				onPieceDrop={onPieceDrop}
				onSquareClick={onSquareClick}
				squareStyles={SQUARE_STYLES}
				className={BOARD_CLASS}
			/>
		);

		// THEN the options merge the shared notation defaults with the overrides
		expect(capturedBoard.options).toEqual({
			position: POSITION,
			boardOrientation: "black",
			allowDragging: true,
			allowDrawingArrows: false,
			arrows: [ARROW],
			...BOARD_NOTATION_OPTIONS,
			showAnimations: false,
			boardStyle: EXPECTED_BOARD_STYLE,
			darkSquareStyle: EXPECTED_DARK_STYLE,
			lightSquareStyle: EXPECTED_LIGHT_STYLE,
			canDragPiece,
			onPieceDrop,
			onSquareClick,
			squareStyles: SQUARE_STYLES
		});
		expect(capturedBoard.options?.canDragPiece).toBe(canDragPiece);
		expect(capturedBoard.options?.onPieceDrop).toBe(onPieceDrop);
		expect(capturedBoard.options?.onSquareClick).toBe(onSquareClick);
		expect(capturedBoard.options?.squareStyles).toBe(SQUARE_STYLES);
	});
});
