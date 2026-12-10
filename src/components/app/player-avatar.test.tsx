import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { PlayerAvatar } from "./player-avatar";

const AVATAR_URL = "https://images.chesscomfiles.com/avatar.png";

describe("PlayerAvatar", () => {
	it("renders the remote image when a source is given", () => {
		// GIVEN an avatar URL
		// WHEN rendering
		const testSubject = renderWithProviders(
			<PlayerAvatar
				src={AVATAR_URL}
				className="custom"
			/>
		);

		// THEN the image is decorative, lazy and does not leak the referrer
		const image = testSubject.container.querySelector("img");
		expect(image).toHaveAttribute("src", AVATAR_URL);
		expect(image).toHaveAttribute("alt", "");
		expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
		expect(image).toHaveAttribute("loading", "lazy");
		expect(image).toHaveAttribute("decoding", "async");
		expect(testSubject.container.firstElementChild).toHaveClass("custom");
	});

	it("renders the placeholder when the source is missing", () => {
		// GIVEN an avatar with no source
		// WHEN rendering
		const testSubject = renderWithProviders(<PlayerAvatar />);

		// THEN no image is drawn and the placeholder icon is decorative
		expect(testSubject.container.querySelector("img")).toBeNull();
		expect(testSubject.container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("renders the placeholder when the source is null", () => {
		// GIVEN an avatar with a null source
		// WHEN rendering
		const testSubject = renderWithProviders(<PlayerAvatar src={null} />);

		// THEN no image is drawn
		expect(testSubject.container.querySelector("img")).toBeNull();
		expect(testSubject.container.querySelector("svg")).toBeInTheDocument();
	});

	it("falls back to the placeholder when the image fails to load", () => {
		// GIVEN a rendered avatar image
		const testSubject = renderWithProviders(<PlayerAvatar src={AVATAR_URL} />);
		const image = testSubject.container.querySelector("img");

		// WHEN the image errors
		fireEvent.error(image as HTMLImageElement);

		// THEN the image is replaced by the placeholder
		expect(testSubject.container.querySelector("img")).toBeNull();
		expect(testSubject.container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});
});
