import { act, render } from "@testing-library/react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { PIECES, type PieceKind } from "@/lib/learn/types";
import { Piece3DArt } from "./piece-3d-art";

const PIECE_ART_DIR = "/pieces/staunton";
const BLACK_ART_PREFIX = "black-";
const LIGHT_ART_SRC: Readonly<Record<PieceKind, string>> = {
	pawn: `${PIECE_ART_DIR}/${BLACK_ART_PREFIX}pawn.webp`,
	knight: `${PIECE_ART_DIR}/${BLACK_ART_PREFIX}knight.webp`,
	bishop: `${PIECE_ART_DIR}/${BLACK_ART_PREFIX}bishop.webp`,
	rook: `${PIECE_ART_DIR}/${BLACK_ART_PREFIX}rook.webp`,
	queen: `${PIECE_ART_DIR}/${BLACK_ART_PREFIX}queen.webp`,
	king: `${PIECE_ART_DIR}/${BLACK_ART_PREFIX}king.webp`
};
const DARK_ART_SRC: Readonly<Record<PieceKind, string>> = {
	pawn: `${PIECE_ART_DIR}/pawn.webp`,
	knight: `${PIECE_ART_DIR}/knight.webp`,
	bishop: `${PIECE_ART_DIR}/bishop.webp`,
	rook: `${PIECE_ART_DIR}/rook.webp`,
	queen: `${PIECE_ART_DIR}/queen.webp`,
	king: `${PIECE_ART_DIR}/king.webp`
};
const CUSTOM_CLASS = "size-24";
const DARK_THEME_CLASS = "dark";
const THEME_TRANSITION_CLASS = "theme-transition";
const LIGHT_SHADOW_CLASS = "drop-shadow-[0_14px_18px_rgba(0,0,0,0.28)]";
const DARK_SHADOW_CLASS = "dark:drop-shadow-[0_14px_18px_rgba(0,0,0,0.5)]";
const CLASS_OBSERVER_OPTIONS = { attributes: true, attributeFilter: ["class"] };

function setDarkTheme(isDark: boolean) {
	document.documentElement.classList.toggle(DARK_THEME_CLASS, isDark);
}

function readImageSrc(container: HTMLElement): string | null {
	const image = container.querySelector("img");
	if (!image) throw new Error("piece image not found");
	return image.getAttribute("src");
}

afterEach(() => {
	document.documentElement.classList.remove(DARK_THEME_CLASS, THEME_TRANSITION_CLASS);
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("Piece3DArt", () => {
	it.each(PIECES)("renders the dark asset on the light theme for a %s", (kind) => {
		// GIVEN the light theme is applied
		setDarkTheme(false);

		// WHEN its 3D artwork renders
		const testSubject = render(<Piece3DArt kind={kind} />);

		// THEN the wrapper and image are decorative and the image points at the dark asset
		const wrapper = testSubject.container.firstElementChild;
		expect(wrapper).toHaveAttribute("aria-hidden", "true");
		const image = testSubject.container.querySelector("img");
		expect(image).toHaveAttribute("src", LIGHT_ART_SRC[kind]);
		expect(image).toHaveAttribute("alt", "");
		expect(image).toHaveAttribute("aria-hidden", "true");
		expect(image).toHaveAttribute("draggable", "false");
		expect(image).toHaveClass("object-contain", LIGHT_SHADOW_CLASS, DARK_SHADOW_CLASS);
	});

	it.each(PIECES)("renders the light asset on the dark theme for a %s", (kind) => {
		// GIVEN the dark theme is applied
		setDarkTheme(true);

		// WHEN its 3D artwork renders
		const testSubject = render(<Piece3DArt kind={kind} />);

		// THEN the image points at the light asset
		expect(readImageSrc(testSubject.container)).toBe(DARK_ART_SRC[kind]);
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

	it("swaps the asset live when the theme class toggles", async () => {
		// GIVEN a piece rendered on the light theme
		setDarkTheme(false);
		const testSubject = render(<Piece3DArt kind="pawn" />);
		expect(readImageSrc(testSubject.container)).toBe(LIGHT_ART_SRC.pawn);

		// WHEN the dark class is added
		await act(async () => {
			setDarkTheme(true);
		});

		// THEN the light asset is shown
		expect(readImageSrc(testSubject.container)).toBe(DARK_ART_SRC.pawn);

		// WHEN the class changes without altering the theme
		await act(async () => {
			document.documentElement.classList.add(THEME_TRANSITION_CLASS);
		});

		// THEN the asset stays the same
		expect(readImageSrc(testSubject.container)).toBe(DARK_ART_SRC.pawn);

		// WHEN the dark class is removed
		await act(async () => {
			setDarkTheme(false);
		});

		// THEN the dark asset returns
		expect(readImageSrc(testSubject.container)).toBe(LIGHT_ART_SRC.pawn);
	});

	it("observes the theme class and disconnects on unmount", () => {
		// GIVEN a spy on the class observer lifecycle
		const observe = vi.spyOn(MutationObserver.prototype, "observe");
		const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");

		// WHEN the artwork renders and then unmounts
		const testSubject = render(<Piece3DArt kind="rook" />);
		expect(observe).toHaveBeenCalledWith(document.documentElement, CLASS_OBSERVER_OPTIONS);
		testSubject.unmount();

		// THEN the observer watched the root class and was disconnected
		expect(disconnect).toHaveBeenCalledTimes(1);
	});

	it("renders on the light theme when MutationObserver is unavailable", () => {
		// GIVEN no MutationObserver in the environment
		setDarkTheme(false);
		vi.stubGlobal("MutationObserver", undefined);

		// WHEN the artwork renders
		const testSubject = render(<Piece3DArt kind="knight" />);

		// THEN the dark asset renders without throwing
		expect(readImageSrc(testSubject.container)).toBe(LIGHT_ART_SRC.knight);
	});

	it("falls back to the light theme when document is unavailable", () => {
		// GIVEN a mounted root created before document disappears
		const container = document.createElement("div");
		const root = createRoot(container);
		vi.stubGlobal("document", undefined);

		// WHEN the artwork renders without a document
		try {
			act(() => {
				root.render(<Piece3DArt kind="bishop" />);
			});

			// THEN the dark asset is rendered
			expect(readImageSrc(container)).toBe(LIGHT_ART_SRC.bishop);
		} finally {
			vi.unstubAllGlobals();
			act(() => {
				root.unmount();
			});
		}
	});
});
