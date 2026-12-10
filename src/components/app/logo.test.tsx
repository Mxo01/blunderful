import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { Logo } from "./logo";

describe("Logo", () => {
	it("renders a decorative king with the given class", () => {
		// GIVEN a logo with a size class
		// WHEN rendering
		const testSubject = renderWithProviders(<Logo className="size-6" />);

		// THEN the svg is hidden from assistive tech and styled
		const svg = testSubject.container.querySelector("svg");
		expect(svg).toHaveAttribute("aria-hidden", "true");
		expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
		expect(svg).toHaveAttribute("fill", "currentColor");
		expect(svg).toHaveClass("size-6");
		expect(svg?.querySelectorAll("path")).toHaveLength(2);
		expect(svg?.querySelector("rect")).toBeInTheDocument();
	});

	it("renders without a class", () => {
		// GIVEN a logo without a class
		// WHEN rendering
		const testSubject = renderWithProviders(<Logo />);

		// THEN it still renders the drawing
		expect(testSubject.container.querySelector("svg")).toBeInTheDocument();
	});
});
