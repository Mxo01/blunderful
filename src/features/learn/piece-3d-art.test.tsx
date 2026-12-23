import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { PIECES, type PieceKind } from "@/lib/learn/types";
import { Piece3DArt } from "./piece-3d-art";

const EXPECTED_SRC: Readonly<Record<PieceKind, string>> = {
	pawn: "/pieces/staunton/pawn.webp",
	knight: "/pieces/staunton/knight.webp",
	bishop: "/pieces/staunton/bishop.webp",
	rook: "/pieces/staunton/rook.webp",
	queen: "/pieces/staunton/queen.webp",
	king: "/pieces/staunton/king.webp"
};
const CUSTOM_CLASS = "size-24";

describe("Piece3DArt", () => {
	it.each(PIECES)("renders the transparent 3D asset for a %s", (kind) => {
		// GIVEN a piece kind
		// WHEN its 3D artwork renders
		const testSubject = render(<Piece3DArt kind={kind} />);

		// THEN the wrapper and image are decorative and the image points at the asset
		const wrapper = testSubject.container.firstElementChild;
		expect(wrapper).toHaveAttribute("aria-hidden", "true");
		const image = testSubject.container.querySelector("img");
		expect(image).toHaveAttribute("src", EXPECTED_SRC[kind]);
		expect(image).toHaveAttribute("alt", "");
		expect(image).toHaveAttribute("aria-hidden", "true");
		expect(image).toHaveAttribute("draggable", "false");
		expect(image).toHaveClass("object-contain");
	});

	it("merges a custom class onto the wrapper", () => {
		// GIVEN a piece 3D art with a size class
		// WHEN it renders
		const testSubject = render(
			<Piece3DArt
				kind="queen"
				className={CUSTOM_CLASS}
			/>
		);

		// THEN the wrapper keeps its base class and adds the custom one
		expect(testSubject.container.firstElementChild).toHaveClass("inline-flex", CUSTOM_CLASS);
	});
});
