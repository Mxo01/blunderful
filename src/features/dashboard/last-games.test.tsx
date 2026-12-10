import { describe, expect, it } from "vite-plus/test";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BASE_PLAYED_AT, MINUTE, makeGame } from "@/test/fixtures";
import type { Game } from "@/lib/chesscom/types";
import { LastGames } from "./last-games";

const VISIBLE_GAMES = 5;
const USERNAME = "erik";

function renderLastGames(games: Game[], route = `/u/${USERNAME}`) {
	const router = createMemoryRouter(
		[
			{ path: "/u/:username", element: <LastGames games={games} /> },
			{ path: "/", element: <LastGames games={games} /> }
		],
		{ initialEntries: [route] }
	);
	return render(
		<TooltipProvider>
			<RouterProvider router={router} />
		</TooltipProvider>
	);
}

function makeRecentGames(count: number): Game[] {
	return Array.from({ length: count }, (_, index) =>
		makeGame({
			id: `game-${index}`,
			opponent: `Opponent ${index}`,
			playedAt: BASE_PLAYED_AT - index * MINUTE
		})
	);
}

describe("LastGames", () => {
	it("shows only the five newest games and links to the full history", () => {
		// GIVEN seven games, already newest first
		const games = makeRecentGames(VISIBLE_GAMES + 2);

		// WHEN the panel renders
		const testSubject = renderLastGames(games);

		// THEN the title counts the visible slice and the sixth game is hidden
		expect(testSubject.getByText(`Last ${VISIBLE_GAMES} games`)).toBeInTheDocument();
		expect(testSubject.getByText("Opponent 4")).toBeInTheDocument();
		expect(testSubject.queryByText("Opponent 5")).not.toBeInTheDocument();
		// AND "View more" points at the games tab for the current player
		expect(testSubject.getByRole("link", { name: /View more/ })).toHaveAttribute(
			"href",
			`/u/${USERNAME}/games`
		);
	});

	it("renders nothing when there are no games", () => {
		// GIVEN an empty list
		// WHEN the panel renders
		const testSubject = renderLastGames([]);

		// THEN the card is not mounted at all
		expect(testSubject.container).toBeEmptyDOMElement();
	});

	it("shows accuracy only when chess.com reported it", () => {
		// GIVEN one game with accuracy and one without
		const games = [
			makeGame({ id: "with", opponent: "Accurate", myAccuracy: 82.5 }),
			makeGame({ id: "without", opponent: "Silent", myAccuracy: null })
		];

		// WHEN the panel renders
		const testSubject = renderLastGames(games);

		// THEN the number appears with one decimal, and nothing for the silent game
		expect(testSubject.getByText(/82\.5 acc/)).toBeInTheDocument();
		expect(testSubject.getAllByText(/acc/)).toHaveLength(1);
	});

	it("marks the result and colour of every outcome", () => {
		// GIVEN a win, a loss and a draw
		const games = [
			makeGame({ id: "w", opponent: "Winny", outcome: "win" }),
			makeGame({ id: "l", opponent: "Lossy", outcome: "loss", color: "black" }),
			makeGame({ id: "d", opponent: "Drawy", outcome: "draw" })
		];

		// WHEN the panel renders
		const testSubject = renderLastGames(games);

		// THEN each row carries its result word and colour word
		expect(testSubject.getByText("win")).toBeInTheDocument();
		expect(testSubject.getByText("loss")).toBeInTheDocument();
		expect(testSubject.getByText("draw")).toBeInTheDocument();
		expect(testSubject.getAllByText("white")).toHaveLength(2);
		expect(testSubject.getByText("black")).toBeInTheDocument();
	});

	it("sends a normal game to Lichess", () => {
		// GIVEN a standard game with moves
		const game = makeGame({ moves: ["e4", "c5"], plyCount: 2 });

		// WHEN the panel renders
		const testSubject = renderLastGames([game]);

		// THEN the row links to the analysis board built from the move list
		const analysis = testSubject
			.getAllByRole("link")
			.find((link) => link.getAttribute("href")?.startsWith("https://lichess.org/analysis/pgn/"));
		expect(analysis?.getAttribute("href")).toBe(
			`https://lichess.org/analysis/pgn/${encodeURIComponent("e4")}_${encodeURIComponent("c5")}#2`
		);
	});

	it("sends a custom starting position to chess.com", () => {
		// GIVEN a game that cannot be rebuilt from its move list
		const game = makeGame({ customStart: true, url: "https://www.chess.com/game/live/custom" });

		// WHEN the panel renders
		const testSubject = renderLastGames([game]);

		// THEN the row falls back to the chess.com game page
		const links = testSubject.getAllByRole("link").map((link) => link.getAttribute("href"));
		expect(links).toContain("https://www.chess.com/game/live/custom");
	});

	it("falls back to an empty username when no route param is present", () => {
		// GIVEN the panel rendered outside a player route
		// WHEN it renders
		const testSubject = renderLastGames([makeGame()], "/");

		// THEN the param default keeps the link well formed
		expect(testSubject.getByRole("link", { name: /View more/ })).toHaveAttribute(
			"href",
			"/u/games"
		);
	});
});
