import { describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import type { Color, Outcome } from "@/lib/chesscom/types";
import { ColourMark, ResultMark } from "./game-marks";

const RESULT_CASES = [
	{ outcome: "win", score: "1", word: "win", tone: "text-success" },
	{ outcome: "draw", score: "½", word: "draw", tone: "text-muted-foreground" },
	{ outcome: "loss", score: "0", word: "loss", tone: "text-danger" }
] as const satisfies readonly {
	outcome: Outcome;
	score: string;
	word: string;
	tone: string;
}[];

const COLOUR_CASES = [
	{ color: "white", fillClass: "bg-background" },
	{ color: "black", fillClass: "bg-foreground" }
] as const satisfies readonly { color: Color; fillClass: string }[];

describe("ResultMark", () => {
	it.each(RESULT_CASES)(
		"shows the $outcome score and announces $word",
		({ outcome, score, word, tone }) => {
			// GIVEN a $outcome result
			// WHEN rendering
			const testSubject = renderWithProviders(
				<ResultMark
					outcome={outcome}
					className="custom"
				/>
			);

			// THEN the score is visible with its tone and the word is read out
			const mark = testSubject.getByText(score);
			expect(mark).toHaveClass(tone);
			expect(mark).toHaveClass("custom");
			expect(mark).toHaveAttribute("aria-hidden", "true");
			expect(testSubject.getByText(word)).toHaveClass("sr-only");
		}
	);

	it.each(RESULT_CASES)("stays silent for a $outcome result", ({ outcome, score, word }) => {
		// GIVEN a silent $outcome result
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ResultMark
				outcome={outcome}
				silent
			/>
		);

		// THEN only the score is drawn
		expect(testSubject.getByText(score)).toBeInTheDocument();
		expect(testSubject.queryByText(word)).toBeNull();
	});
});

describe("ColourMark", () => {
	it.each(COLOUR_CASES)("draws a $color square and announces it", ({ color, fillClass }) => {
		// GIVEN a $color board square
		// WHEN rendering
		const testSubject = renderWithProviders(<ColourMark color={color} />);

		// THEN the square is decorative and the colour is read out
		expect(testSubject.container.querySelector(`.${fillClass}`)).toHaveAttribute(
			"aria-hidden",
			"true"
		);
		expect(testSubject.getByText(color)).toHaveClass("sr-only");
	});

	it.each(COLOUR_CASES)("stays silent for a $color square", ({ color }) => {
		// GIVEN a silent $color board square
		// WHEN rendering
		const testSubject = renderWithProviders(
			<ColourMark
				color={color}
				silent
			/>
		);

		// THEN the colour is not announced
		expect(testSubject.queryByText(color)).toBeNull();
		expect(testSubject.container.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
	});
});
