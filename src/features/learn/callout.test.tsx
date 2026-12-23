import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { Callout, KeyPointQuote } from "./callout";

const HINT_LABEL = "Hint";
const HINT_BODY = "Move the pawn two squares forward.";
const KEY_POINT_LABEL = "Key point";

describe("Callout", () => {
	it("renders the label, the body and a decorative bulb", () => {
		// GIVEN a hint callout
		// WHEN it renders
		const testSubject = render(<Callout label={HINT_LABEL}>{HINT_BODY}</Callout>);

		// THEN the label and body are shown and the bulb is hidden from assistive tech
		expect(testSubject.getByText(HINT_LABEL)).toBeInTheDocument();
		expect(testSubject.getByText(HINT_BODY)).toBeInTheDocument();
		const icon = testSubject.container.querySelector('[aria-hidden="true"]');
		expect(icon).not.toBeNull();
		expect(icon?.querySelector("svg")).toBeInTheDocument();
		expect(icon).toHaveClass("bg-warning/20");
	});

	it("styles the card with the warning tint", () => {
		// GIVEN a hint callout
		// WHEN it renders
		const testSubject = render(<Callout label={HINT_LABEL}>{HINT_BODY}</Callout>);

		// THEN the root card carries the warning border and background
		expect(testSubject.container.firstElementChild).toHaveClass("border-warning/35");
		expect(testSubject.container.firstElementChild).toHaveClass("bg-warning/10");
	});
});

describe("KeyPointQuote", () => {
	it("renders the body inside a blockquote labelled Key point", () => {
		// GIVEN a key point quote
		// WHEN it renders
		const testSubject = render(<KeyPointQuote>{HINT_BODY}</KeyPointQuote>);

		// THEN the quote has its label, body and quote border
		const quote = testSubject.container.querySelector("blockquote");
		expect(quote).not.toBeNull();
		expect(quote).toHaveClass("border-l-4");
		expect(testSubject.getByText(KEY_POINT_LABEL)).toBeInTheDocument();
		expect(testSubject.getByText(HINT_BODY)).toBeInTheDocument();
	});
});
