import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vite-plus/test";
import { Preview } from "./preview";

// The demo score always fits in a Lichess link, so the unlinkable branch of the
// component (a game that cannot be expressed as a URL) is exercised at ply 0.
vi.mock("@/lib/lichess", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/lichess")>();
	return {
		...actual,
		lichessAnalysisUrl: (moves: string[], ply?: number) =>
			ply === 0 ? null : actual.lichessAnalysisUrl(moves, ply)
	};
});

// The Immortal Game, as scored in the component's demo PGN.
const TOTAL_PLIES = 45;

describe("Preview", () => {
	it("starts at ply 0 with the previous and reset controls disabled", () => {
		// GIVEN the preview on its initial position
		const testSubject = render(<Preview />);

		// WHEN nothing has been played yet
		// THEN the move counter, prompt and disabled controls describe that state
		expect(testSubject.getByText(/ply 0 \/ \d+/)).toBeInTheDocument();
		expect(testSubject.getByText("Press → to play the game.")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Previous move" })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: "Back to the start" })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: "Next move" })).toBeEnabled();
		expect(testSubject.queryByRole("link", { name: /Open this position on Lichess/ })).toBeNull();
	});

	it("steps forward, backward and back to the start", async () => {
		// GIVEN the user on the preview
		const user = userEvent.setup();
		const testSubject = render(<Preview />);

		// WHEN they play the next move
		await user.click(testSubject.getByRole("button", { name: "Next move" }));

		// THEN the board shows the first move and every control activates
		expect(testSubject.getByText(`ply 1 / ${TOTAL_PLIES}`)).toBeInTheDocument();
		expect(testSubject.getByText("e4")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Previous move" })).toBeEnabled();
		expect(testSubject.getByRole("button", { name: "Back to the start" })).toBeEnabled();
		expect(
			testSubject.getByRole("link", { name: /Open this position on Lichess/ })
		).toHaveAttribute("href", expect.stringContaining("#1"));

		// WHEN they play one more
		await user.click(testSubject.getByRole("button", { name: "Next move" }));

		// THEN the move list and the analysis link follow the ply
		expect(testSubject.getByText(`ply 2 / ${TOTAL_PLIES}`)).toBeInTheDocument();
		expect(testSubject.getByText("e4 e5")).toBeInTheDocument();
		expect(
			testSubject.getByRole("link", { name: /Open this position on Lichess/ })
		).toHaveAttribute("href", expect.stringContaining("#2"));

		// WHEN they step back once
		await user.click(testSubject.getByRole("button", { name: "Previous move" }));

		// THEN the previous position and its link come back
		expect(testSubject.getByText(`ply 1 / ${TOTAL_PLIES}`)).toBeInTheDocument();
		expect(testSubject.getByText("e4")).toBeInTheDocument();

		// WHEN they reset
		await user.click(testSubject.getByRole("button", { name: "Back to the start" }));

		// THEN the preview is back to its start
		expect(testSubject.getByText(/ply 0 \/ \d+/)).toBeInTheDocument();
		expect(testSubject.getByText("Press → to play the game.")).toBeInTheDocument();
	});

	it("stops at the final move", async () => {
		// GIVEN the preview at the start
		const user = userEvent.setup();
		const testSubject = render(<Preview />);

		// WHEN the user plays the whole game
		for (let step = 0; step < TOTAL_PLIES; step += 1) {
			await user.click(testSubject.getByRole("button", { name: "Next move" }));
		}

		// THEN the last position is reached and forward is no longer possible
		expect(testSubject.getByText(`ply ${TOTAL_PLIES} / ${TOTAL_PLIES}`)).toBeInTheDocument();
		expect(testSubject.getByText(/Be7#/)).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Next move" })).toBeDisabled();
		expect(
			testSubject.getByRole("link", { name: /Open this position on Lichess/ })
		).toHaveAttribute("href", expect.stringContaining(`#${TOTAL_PLIES}`));
	});
});
