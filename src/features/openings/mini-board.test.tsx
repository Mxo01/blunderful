import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { MiniBoard } from "./mini-board";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const EMPTY_FEN = "8/8/8/8/8/8/8/8 w - - 0 1";
const PLACEMENT_ONLY_FEN = "8/8/8/8/8/8/8/8";
const PIECE_ROWS_FEN = "RNBQKBNR/8/8/8/8/8/8/rnbqkbnr w - - 0 1";
const SPARSE_FEN = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
const CUSTOM_CLASS = "custom-mini-board";
const SQUARE_COUNT = 64;
const START_PIECE_COUNT = 32;
const ALL_PIECE_COUNT = 16;
const SPARSE_PIECE_COUNT = 4;
const PIECE_SVG_VIEWBOX = "0 0 45 45";

const TOP_ROW_KEYS = ["wR", "wN", "wB", "wQ", "wK", "wB", "wN", "wR"];
const BOTTOM_ROW_KEYS = ["bR", "bN", "bB", "bQ", "bK", "bB", "bN", "bR"];

function renderBoard(fen = START_FEN) {
	return render(
		<MiniBoard
			fen={fen}
			className={CUSTOM_CLASS}
		/>
	);
}

function boardSquares(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll<HTMLElement>("[data-square]"));
}

function squareAt(container: HTMLElement, square: string): HTMLElement {
	const element = container.querySelector<HTMLElement>(`[data-square="${square}"]`);
	if (!element) throw new Error(`square ${square} not found`);
	return element;
}

describe("MiniBoard", () => {
	it("renders a hidden responsive 8x8 grid with the custom class", () => {
		// GIVEN the starting position
		// WHEN the board renders
		const testSubject = renderBoard();

		// THEN the wrapper is decorative and carries the grid and custom classes
		const wrapper = testSubject.container.firstElementChild;
		expect(wrapper).toHaveAttribute("aria-hidden", "true");
		expect(wrapper).toHaveClass("grid");
		expect(wrapper).toHaveClass("aspect-square");
		expect(wrapper).toHaveClass("grid-cols-8");
		expect(wrapper).toHaveClass("auto-rows-fr");
		expect(wrapper).toHaveClass("overflow-hidden");
		expect(wrapper).toHaveClass("select-none");
		expect(wrapper).toHaveClass(CUSTOM_CLASS);

		// THEN all 64 squares are laid out from a8 to h1
		const squares = boardSquares(testSubject.container);
		expect(squares).toHaveLength(SQUARE_COUNT);
		expect(squares[0]).toHaveAttribute("data-square", "a8");
		expect(squares[7]).toHaveAttribute("data-square", "h8");
		expect(squares[8]).toHaveAttribute("data-square", "a7");
		expect(squares[56]).toHaveAttribute("data-square", "a1");
		expect(squares[63]).toHaveAttribute("data-square", "h1");
		expect(new Set(squares.map((square) => square.dataset.square)).size).toBe(SQUARE_COUNT);
	});

	it("alternates light and dark square classes in both directions", () => {
		// GIVEN the starting position
		// WHEN the board renders
		const testSubject = renderBoard();

		// THEN corner and neighbour squares alternate light and dark
		expect(squareAt(testSubject.container, "a8")).toHaveClass("bg-[var(--board-light)]");
		expect(squareAt(testSubject.container, "b8")).toHaveClass("bg-[var(--board-dark)]");
		expect(squareAt(testSubject.container, "a7")).toHaveClass("bg-[var(--board-dark)]");
		expect(squareAt(testSubject.container, "a1")).toHaveClass("bg-[var(--board-dark)]");
		expect(squareAt(testSubject.container, "h1")).toHaveClass("bg-[var(--board-light)]");
		expect(squareAt(testSubject.container, "e1")).toHaveClass("bg-[var(--board-dark)]");
	});

	it("maps every FEN piece character to its default piece key and SVG", () => {
		// GIVEN a FEN with every piece type on the two back ranks
		// WHEN the board renders
		const testSubject = renderBoard(PIECE_ROWS_FEN);
		const squares = boardSquares(testSubject.container);

		// THEN white pieces map to w keys and black pieces to b keys
		expect(squares.slice(0, 8).map((square) => square.dataset.piece)).toEqual(TOP_ROW_KEYS);
		expect(squares.slice(56, 64).map((square) => square.dataset.piece)).toEqual(BOTTOM_ROW_KEYS);

		// THEN every occupied square renders one SVG piece and every empty square none
		const occupied = squares.filter((square) => square.dataset.piece !== "");
		const empty = squares.filter((square) => square.dataset.piece === "");
		expect(occupied).toHaveLength(ALL_PIECE_COUNT);
		expect(empty).toHaveLength(SQUARE_COUNT - ALL_PIECE_COUNT);
		for (const square of occupied) expect(square.querySelectorAll("svg")).toHaveLength(1);
		for (const square of empty) expect(square.querySelector("svg")).toBeNull();
	});

	it("renders the piece SVG inside a styled wrapper with a drop shadow", () => {
		// GIVEN the starting position
		// WHEN the board renders
		const testSubject = renderBoard();

		// THEN each piece sits in the inset wrapper and uses the shared drop-shadow style
		const occupied = squareAt(testSubject.container, "e1");
		const wrapper = occupied.querySelector("span");
		expect(wrapper).toHaveClass("absolute");
		expect(wrapper).toHaveClass("inset-[4%]");
		const svg = wrapper?.querySelector("svg");
		expect(svg).not.toBeNull();
		expect(svg).toHaveAttribute("viewBox", PIECE_SVG_VIEWBOX);
		expect(svg?.getAttribute("style")).toContain("drop-shadow");
	});

	it("places pieces on their home squares and leaves the middle empty", () => {
		// GIVEN the starting position
		// WHEN the board renders
		const testSubject = renderBoard();

		// THEN back-rank and pawn squares carry their piece keys and the centre is empty
		expect(squareAt(testSubject.container, "a8")).toHaveAttribute("data-piece", "bR");
		expect(squareAt(testSubject.container, "d8")).toHaveAttribute("data-piece", "bQ");
		expect(squareAt(testSubject.container, "e8")).toHaveAttribute("data-piece", "bK");
		expect(squareAt(testSubject.container, "a7")).toHaveAttribute("data-piece", "bP");
		expect(squareAt(testSubject.container, "d1")).toHaveAttribute("data-piece", "wQ");
		expect(squareAt(testSubject.container, "e1")).toHaveAttribute("data-piece", "wK");
		expect(squareAt(testSubject.container, "a1")).toHaveAttribute("data-piece", "wR");
		expect(squareAt(testSubject.container, "e4")).toHaveAttribute("data-piece", "");
		expect(squareAt(testSubject.container, "d4")).toHaveAttribute("data-piece", "");

		// THEN the empty squares carry no SVG while the 32 occupied squares do
		expect(testSubject.container.querySelectorAll("svg")).toHaveLength(START_PIECE_COUNT);
		expect(squareAt(testSubject.container, "e4").querySelector("svg")).toBeNull();
	});

	it("expands empty-square digits of any length into individual squares", () => {
		// GIVEN a sparse position with multi-digit runs of empty squares
		// WHEN the board renders
		const testSubject = renderBoard(SPARSE_FEN);

		// THEN the 4 and 3 runs expand around the placed pieces
		expect(boardSquares(testSubject.container)).toHaveLength(SQUARE_COUNT);
		expect(squareAt(testSubject.container, "e8")).toHaveAttribute("data-piece", "bK");
		expect(squareAt(testSubject.container, "a8")).toHaveAttribute("data-piece", "");
		expect(squareAt(testSubject.container, "d8")).toHaveAttribute("data-piece", "");
		expect(squareAt(testSubject.container, "f8")).toHaveAttribute("data-piece", "");
		expect(squareAt(testSubject.container, "d5")).toHaveAttribute("data-piece", "bP");
		expect(squareAt(testSubject.container, "e4")).toHaveAttribute("data-piece", "wP");
		expect(squareAt(testSubject.container, "e1")).toHaveAttribute("data-piece", "wK");
		expect(squareAt(testSubject.container, "a1")).toHaveAttribute("data-piece", "");

		// THEN only the placed pieces render SVGs
		expect(testSubject.container.querySelectorAll("svg")).toHaveLength(SPARSE_PIECE_COUNT);
	});

	it("renders an empty board when the placement has no pieces", () => {
		// GIVEN FENs with full empty ranks, with and without trailing fields
		// WHEN each board renders
		const withFields = renderBoard(EMPTY_FEN);
		const placementOnly = renderBoard(PLACEMENT_ONLY_FEN);

		// THEN both boards have 64 empty squares and no SVG
		for (const testSubject of [withFields, placementOnly]) {
			const squares = boardSquares(testSubject.container);
			expect(squares).toHaveLength(SQUARE_COUNT);
			expect(squares.every((square) => square.dataset.piece === "")).toBe(true);
			expect(testSubject.container.querySelector("svg")).toBeNull();
		}
	});
});
