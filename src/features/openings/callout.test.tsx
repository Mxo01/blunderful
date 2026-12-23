import { render } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { HintCallout } from "./callout";

const HINT_LABEL = "Hint";
const HINT_BODY = "Develop a piece before moving the same one twice.";

describe("HintCallout", () => {
	it("renders the hint label, the body and a decorative bulb", () => {
		// GIVEN a hint callout
		// WHEN it renders
		const testSubject = render(<HintCallout>{HINT_BODY}</HintCallout>);

		// THEN the label and children are shown
		expect(testSubject.getByText(HINT_LABEL)).toBeInTheDocument();
		expect(testSubject.getByText(HINT_BODY)).toBeInTheDocument();

		// THEN the bulb icon is hidden from assistive tech inside its badge
		const badge = testSubject.container.querySelector('[aria-hidden="true"]');
		expect(badge).not.toBeNull();
		expect(badge).toHaveClass("bg-warning/20");
		expect(badge).toHaveClass("text-warning");
		const icon = badge?.querySelector("svg");
		expect(icon).toBeInTheDocument();
		expect(icon).toHaveAttribute("aria-hidden", "true");
		expect(icon).toHaveClass("size-4");
	});

	it("styles the card with the warning tint", () => {
		// GIVEN a hint callout
		// WHEN it renders
		const testSubject = render(<HintCallout>{HINT_BODY}</HintCallout>);

		// THEN the root card carries the warning border and background
		const root = testSubject.container.firstElementChild;
		expect(root).toHaveClass("border-warning/35");
		expect(root).toHaveClass("bg-warning/10");
	});
});
