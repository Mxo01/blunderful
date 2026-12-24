import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { loadOpenings } from "@/lib/openings/dataset";
import { MIN_OPENING_GAMES, MIN_TOTAL_GAMES } from "@/lib/openings/recommend";
import type { OpeningRecommendation } from "@/lib/openings/recommend";
import type { Game, Outcome } from "@/lib/chesscom/types";
import type { Opening, OpeningsDataset } from "@/lib/openings/types";
import { makeGame } from "@/test/fixtures";
import { OpeningsToDrill } from "./openings-to-drill";

vi.mock("@/lib/openings/dataset", () => ({
	loadOpenings: vi.fn<typeof import("@/lib/openings/dataset").loadOpenings>()
}));

const recommendControl = vi.hoisted(() => ({
	impl: null as
		| ((games: readonly Game[], openings: readonly Opening[]) => OpeningRecommendation)
		| null
}));

vi.mock("@/lib/openings/recommend", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/openings/recommend")>();
	return {
		...actual,
		recommendOpenings: (games: readonly Game[], openings: readonly Opening[]) =>
			recommendControl.impl
				? recommendControl.impl(games, openings)
				: actual.recommendOpenings(games, openings)
	};
});

const CARD_TITLE = "Openings to drill";
const LOADING_LABEL = "Loading openings to drill";
const LOADING_ROWS = 3;
const RETRY_LABEL = "Try again";
const ERROR_TITLE = "Could not load the openings library";
const ERROR_FALLBACK = "Could not load the openings library.";
const FAILURE_MESSAGE = "Failed to load openings: HTTP 503";
const TOO_FEW_TITLE = "Not enough games yet";
const NO_MATCH_TITLE = "Could not match your openings to the drill library";
const NONE_WEAK_TITLE = "Nothing weak to drill yet";

const SICILIAN_ID = "sicilian najdorf";
const SICILIAN_NAME = "Sicilian Defense Najdorf";
const ITALIAN_ID = "c50-italian-game";
const ITALIAN_NAME = "Italian Game";
const UNKNOWN_NAME = "Unknown Opening";
const LOSSES_FOR_SUGGESTION = MIN_OPENING_GAMES;
const STRONG_FILLER_GAMES = MIN_TOTAL_GAMES - LOSSES_FOR_SUGGESTION;

const makeOpening = (id: string, name: string): Opening => ({
	id,
	eco: "B90",
	name,
	pgn: "1. e4 c5",
	uci: "e2e4 c7c5",
	epd: "test-epd"
});

const SICILIAN = makeOpening(SICILIAN_ID, SICILIAN_NAME);
const ITALIAN = makeOpening(ITALIAN_ID, ITALIAN_NAME);

const DATASET: OpeningsDataset = {
	version: 1,
	source: "test-source",
	license: "test-license",
	openings: [SICILIAN, ITALIAN]
};

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((next, fail) => {
		resolve = next;
		reject = fail;
	});
	return { promise, resolve, reject };
}

interface GameSpec {
	opening: string | null;
	outcome: Outcome;
	count: number;
}

function buildGames(specs: readonly GameSpec[]): Game[] {
	const games: Game[] = [];
	for (const spec of specs) {
		for (let index = 0; index < spec.count; index += 1) {
			games.push(
				makeGame({
					id: `${spec.opening ?? "none"}-${spec.outcome}-${index}`,
					opening: spec.opening,
					outcome: spec.outcome
				})
			);
		}
	}
	return games;
}

const WEAK_GAMES = buildGames([
	{ opening: SICILIAN_NAME, outcome: "loss", count: LOSSES_FOR_SUGGESTION },
	{ opening: ITALIAN_NAME, outcome: "win", count: STRONG_FILLER_GAMES }
]);

const UNMATCHED_GAMES = buildGames([
	{ opening: UNKNOWN_NAME, outcome: "loss", count: MIN_TOTAL_GAMES }
]);

const STRONG_GAMES = buildGames([
	{ opening: SICILIAN_NAME, outcome: "win", count: LOSSES_FOR_SUGGESTION },
	{ opening: ITALIAN_NAME, outcome: "win", count: STRONG_FILLER_GAMES }
]);

const loadMock = () => vi.mocked(loadOpenings);

function renderOpeningsToDrill(games: readonly Game[]) {
	return render(
		<MemoryRouter initialEntries={["/"]}>
			<OpeningsToDrill games={games} />
		</MemoryRouter>
	);
}

beforeEach(() => {
	loadMock().mockReset();
	recommendControl.impl = null;
});

describe("OpeningsToDrill", () => {
	const TOO_FEW_CASES: readonly { games: number; body: string }[] = [
		{
			games: 1,
			body: `Only 1 synced game so far; at least ${MIN_TOTAL_GAMES} are needed before a drill suggestion means anything.`
		},
		{
			games: 2,
			body: `Only 2 synced games so far; at least ${MIN_TOTAL_GAMES} are needed before a drill suggestion means anything.`
		}
	];

	it.each(TOO_FEW_CASES)(
		"shows the threshold notice without loading for $games games",
		({ games, body }) => {
			const testSubject = renderOpeningsToDrill(
				Array.from({ length: games }, (_, index) => makeGame({ id: `g-${index}` }))
			);

			expect(testSubject.getByText(CARD_TITLE)).toBeInTheDocument();
			expect(testSubject.getByText(TOO_FEW_TITLE)).toBeInTheDocument();
			expect(testSubject.getByText(body)).toBeInTheDocument();
			expect(loadMock()).not.toHaveBeenCalled();
		}
	);

	it("shows loading skeletons while the dataset is pending", () => {
		const pending = deferred<OpeningsDataset>();
		loadMock().mockReturnValue(pending.promise);

		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		const loading = testSubject.getByLabelText(LOADING_LABEL);
		expect(loading.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(LOADING_ROWS);
		expect(loadMock()).toHaveBeenCalledTimes(1);
	});

	it("renders ranked suggestions with a drill link", async () => {
		loadMock().mockResolvedValue(DATASET);

		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		expect(await screen.findByText(SICILIAN_NAME)).toBeInTheDocument();
		expect(
			testSubject.getByText(`0% score \u00b7 ${LOSSES_FOR_SUGGESTION} games`)
		).toBeInTheDocument();
		expect(testSubject.queryByText(ITALIAN_NAME)).not.toBeInTheDocument();
		const link = testSubject.getByRole("link", { name: `Drill ${SICILIAN_NAME}` });
		expect(link).toHaveAttribute(
			"href",
			`/learn/openings/drill?opening=${encodeURIComponent(SICILIAN_ID)}`
		);
	});

	it("uses the singular game wording for a one-game suggestion", async () => {
		loadMock().mockResolvedValue(DATASET);
		recommendControl.impl = () => ({
			status: "suggestions",
			totalGames: MIN_TOTAL_GAMES,
			suggestions: [{ opening: SICILIAN, games: 1, score: 0, need: 50 }]
		});

		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		expect(await screen.findByText(SICILIAN_NAME)).toBeInTheDocument();
		expect(testSubject.getByText("0% score \u00b7 1 game")).toBeInTheDocument();
	});

	it("shows the no-match notice when nothing matches the library", async () => {
		loadMock().mockResolvedValue(DATASET);

		const testSubject = renderOpeningsToDrill(UNMATCHED_GAMES);

		expect(await screen.findByText(NO_MATCH_TITLE)).toBeInTheDocument();
		expect(
			testSubject.getByText(
				"None of the opening names chess.com gave these games matched the bundled openings dataset, so there is nothing to suggest."
			)
		).toBeInTheDocument();
	});

	it("shows the none-weak notice when every opening scores evenly", async () => {
		loadMock().mockResolvedValue(DATASET);

		const testSubject = renderOpeningsToDrill(STRONG_GAMES);

		expect(await screen.findByText(NONE_WEAK_TITLE)).toBeInTheDocument();
		expect(
			testSubject.getByText(
				`No opening is below an even score over at least ${MIN_OPENING_GAMES} games, so there is no weak line to pick out yet.`
			)
		).toBeInTheDocument();
	});

	it("shows the error and retries the dataset load", async () => {
		const retryLoad = deferred<OpeningsDataset>();
		loadMock()
			.mockRejectedValueOnce(new Error(FAILURE_MESSAGE))
			.mockReturnValueOnce(retryLoad.promise);
		const user = userEvent.setup();

		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		expect(await screen.findByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(FAILURE_MESSAGE)).toBeInTheDocument();

		await user.click(testSubject.getByRole("button", { name: RETRY_LABEL }));

		expect(testSubject.getByLabelText(LOADING_LABEL)).toBeInTheDocument();
		retryLoad.resolve(DATASET);
		expect(await screen.findByText(SICILIAN_NAME)).toBeInTheDocument();
		expect(loadMock()).toHaveBeenCalledTimes(2);
	});

	it("falls back to a generic message for a non-error failure", async () => {
		loadMock().mockRejectedValueOnce("plain failure");

		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		expect(await screen.findByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(ERROR_FALLBACK)).toBeInTheDocument();
	});

	it("ignores a dataset load that resolves after unmount", async () => {
		const pending = deferred<OpeningsDataset>();
		loadMock().mockReturnValue(pending.promise);
		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		testSubject.unmount();
		pending.resolve(DATASET);
		await pending.promise;
		await waitFor(() => expect(loadMock()).toHaveBeenCalledTimes(1));

		expect(screen.queryByText(CARD_TITLE)).not.toBeInTheDocument();
	});

	it("ignores a dataset load that fails after unmount", async () => {
		const pending = deferred<OpeningsDataset>();
		loadMock().mockReturnValue(pending.promise);
		const testSubject = renderOpeningsToDrill(WEAK_GAMES);

		testSubject.unmount();
		pending.reject(new Error(FAILURE_MESSAGE));
		await pending.promise.catch(() => undefined);
		await waitFor(() => expect(loadMock()).toHaveBeenCalledTimes(1));

		expect(screen.queryByText(CARD_TITLE)).not.toBeInTheDocument();
	});

	it("falls back to the threshold notice when the games drop after loading", async () => {
		loadMock().mockResolvedValue(DATASET);
		const { rerender } = render(
			<MemoryRouter initialEntries={["/"]}>
				<OpeningsToDrill games={WEAK_GAMES} />
			</MemoryRouter>
		);
		expect(await screen.findByText(SICILIAN_NAME)).toBeInTheDocument();

		rerender(
			<MemoryRouter initialEntries={["/"]}>
				<OpeningsToDrill games={[makeGame()]} />
			</MemoryRouter>
		);

		expect(screen.getByText(TOO_FEW_TITLE)).toBeInTheDocument();
		expect(screen.queryByText(SICILIAN_NAME)).not.toBeInTheDocument();
		expect(loadMock()).toHaveBeenCalledTimes(1);
	});
});
