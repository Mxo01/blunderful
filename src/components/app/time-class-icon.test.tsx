import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import type { TimeClass } from "@/lib/chesscom/types";
import { CadenceChip, TIME_CLASS_ICON } from "./time-class-icon";

const CHIP_CASES = [
	{ timeClass: "bullet", label: "Bullet" },
	{ timeClass: "blitz", label: "Blitz" },
	{ timeClass: "rapid", label: "Rapid" },
	{ timeClass: "daily", label: "Daily" }
] as const satisfies readonly { timeClass: TimeClass; label: string }[];

describe("CadenceChip", () => {
	it.each(CHIP_CASES)("renders the $timeClass chip as $label", ({ timeClass, label }) => {
		// GIVEN a $timeClass cadence
		// WHEN rendering the chip
		const testSubject = renderWithProviders(
			<CadenceChip
				timeClass={timeClass}
				className="custom"
			/>
		);

		// THEN the name is readable, the icon is decorative and the chip is styled
		expect(testSubject.getByText(label)).toBeInTheDocument();
		expect(testSubject.container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
		expect(testSubject.getByText(label)).toHaveClass("custom");
		expect(TIME_CLASS_ICON[timeClass]).toBeDefined();
	});
});
