import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { PIECES, type PieceKind } from "@/lib/learn/types";
import { PieceArt } from "./piece-art";

const UNKNOWN_KIND = "dragon" as PieceKind;
const CUSTOM_CLASS = "size-11";
const BOARD_TILE_COLOR = "var(--board-dark)";

describe("PieceArt", () => {
	it.each(PIECES)("renders the white artwork for a %s", (kind) => {
		// GIVEN a piece kind with a guide entry
		// WHEN its artwork renders
		const testSubject = render(<PieceArt kind={kind} />);

		// THEN a decorative tile holds the white piece SVG
		const tile = testSubject.container.firstElementChild;
		expect(tile).toHaveAttribute("aria-hidden", "true");
		expect(tile?.getAttribute("style")).toContain(BOARD_TILE_COLOR);
		expect(tile?.querySelector("svg")).toBeInTheDocument();
	});

	it("merges a custom class onto the tile", () => {
		// GIVEN a piece art with a size class
		// WHEN it renders
		const testSubject = render(
			<PieceArt
				kind="pawn"
				className={CUSTOM_CLASS}
			/>
		);

		// THEN the tile keeps its base classes and the custom size wins over the default
		const tile = testSubject.container.firstElementChild;
		expect(tile).toHaveClass("inline-flex", "rounded-lg", CUSTOM_CLASS);
		expect(tile).not.toHaveClass("size-12");
	});

	it("renders nothing for a kind outside the guide", () => {
		// GIVEN a kind the guide does not know
		// WHEN its artwork renders
		const testSubject = render(<PieceArt kind={UNKNOWN_KIND} />);

		// THEN nothing is rendered
		expect(testSubject.container).toBeEmptyDOMElement();
	});
});
