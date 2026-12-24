import { fireEvent, render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Opening } from "@/lib/openings/types";
import { renderWithProviders } from "@/test/render";
import { OpeningDetailPage } from "./detail-page";
import type { OpeningsLoadState } from "./use-openings";

const BOARD_TEST_ID = "board-probe";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_E4_E5_FEN = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const AFTER_NF3_FEN = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";

const MAIN_OPENING_ID = "opening-main";
const MAIN_OPENING_NAME = "Main opening";
const MAIN_LINE_PGN = "1. e4 e5 2. Nf3";
const MAIN_EPD = "epd-main";
const OTHER_EPD = "epd-other";
const EPD_AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -";
const SPECIAL_OPENING_ID = "opening:1";
const MISSING_OPENING_ID = "unknown-opening";
const UNKNOWN_VOLUME_ECO = "Z99";
const SECOND_OPENING_ID = "opening-second";
const SECOND_OPENING_NAME = "Second opening";
const SECOND_LINE_PGN = "1. d4 d5";
const E4_TRANSPOSITION_ALPHA_ID = "transposition-alpha";
const E4_TRANSPOSITION_ALPHA_NAME = "Alpha transposition";
const E4_TRANSPOSITION_ZETA_ID = "transposition-zeta";
const E4_TRANSPOSITION_ZETA_NAME = "Zeta transposition";
const FINAL_TRANSPOSITION_ID = "final-counterpart";
const FINAL_TRANSPOSITION_NAME = "Final counterpart";

const OPENINGS_PATH = "/learn/openings";
const DETAIL_ROUTE = `${OPENINGS_PATH}/${MAIN_OPENING_ID}`;
const DRILL_PATH = `${OPENINGS_PATH}/drill`;
const SPECIAL_ROUTE = `${OPENINGS_PATH}/${SPECIAL_OPENING_ID}`;

const BACK_LINK_NAME = "Back to openings";
const DRILL_LINK_NAME = "Drill this opening";
const MOVE_LIST_NAME = "Main line";
const LOADING_LABEL = "Loading openings";
const ERROR_TITLE = "Openings did not load";
const ERROR_MESSAGE = "HTTP 500";
const NOT_FOUND_TITLE = "Opening not found";
const TRANSPOSITIONS_HEADING = "Transpositions";
const TRANSPOSES_TO_HEADING = "Transposes to";
const TRANSPOSES_TO_BODY = "This move reaches the final position of another opening.";
const E4_TRANSPOSITION_NAMES = `${E4_TRANSPOSITION_ALPHA_NAME}, ${E4_TRANSPOSITION_ZETA_NAME}`;
const TRANSPOSES_TO_TITLE = `Transposes to ${E4_TRANSPOSITION_NAMES}`;
const TRANSPOSES_TO_SR_TEXT = `transposes to ${E4_TRANSPOSITION_NAMES}`;
const TRY_AGAIN_LABEL = "Try again";

const DEFAULT_ECO = "C20";
const C_LABEL = "Open games";
const C_BLURB = "Open games that start with 1.e4 e5 or the Sicilian Defence.";

const START_TEXT = "Every line begins from the standard starting position. White moves first.";
const E4_TEXT = "White plays e4: pawn from e2 to e4.";
const E5_TEXT = "Black plays e5: pawn from e7 to e5.";
const NF3_TEXT = "White plays Nf3: knight from g1 to f3.";

const E4_STEP_LABEL = "1. e4";
const E5_STEP_LABEL = "e5";
const NF3_STEP_LABEL = "2. Nf3";
const START_LABEL = "Start";
const BACK_TO_START_LABEL = "Back to start";
const PREVIOUS_MOVE_LABEL = "Previous move";
const NEXT_MOVE_LABEL = "Next move";

interface BoardProbeOptions {
	position: string;
	boardOrientation: "white" | "black";
	allowDragging: boolean;
	arrows: unknown[];
}

interface OpeningsHookProbe {
	state: OpeningsLoadState;
	retry: ReturnType<typeof vi.fn>;
}

const probe = vi.hoisted<{ options: BoardProbeOptions | null }>(() => ({ options: null }));

const openingsHook = vi.hoisted<OpeningsHookProbe>(() => ({
	state: { status: "loading" },
	retry: vi.fn<() => void>()
}));

const transpositionsOverride = vi.hoisted<{ result: Opening[][] | null }>(() => ({
	result: null
}));

vi.mock("react-chessboard", () => ({
	defaultPieces: {},
	Chessboard: (props: { options: BoardProbeOptions }) => {
		probe.options = props.options;
		return <div data-testid={BOARD_TEST_ID} />;
	}
}));

vi.mock("./use-openings", () => ({
	useOpenings: () => ({ state: openingsHook.state, retry: openingsHook.retry })
}));

vi.mock("@/lib/openings/dataset", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/openings/dataset")>();
	return {
		...actual,
		lineTranspositions: (...args: Parameters<typeof actual.lineTranspositions>) =>
			transpositionsOverride.result ?? actual.lineTranspositions(...args)
	};
});

function makeOpening(overrides: Partial<Opening> = {}): Opening {
	return {
		id: MAIN_OPENING_ID,
		eco: DEFAULT_ECO,
		name: MAIN_OPENING_NAME,
		pgn: MAIN_LINE_PGN,
		uci: "e2e4 e7e5 g1f3",
		epd: MAIN_EPD,
		...overrides
	};
}

function boardOptions(): BoardProbeOptions {
	const options = probe.options;
	if (options === null) throw new Error("Board was not rendered.");
	return options;
}

function setReady(openings: readonly Opening[]) {
	openingsHook.state = { status: "ready", openings };
}

function detailTree(route: string) {
	return (
		<MemoryRouter initialEntries={[route]}>
			<Routes>
				<Route
					path="/learn/openings/:openingId"
					element={<OpeningDetailPage />}
				/>
			</Routes>
		</MemoryRouter>
	);
}

function renderDetail(route: string) {
	return render(detailTree(route));
}

function stepButton(testSubject: ReturnType<typeof renderDetail>, name: string) {
	const list = testSubject.getByRole("list", { name: MOVE_LIST_NAME });
	return within(list).getByRole("button", { name });
}

beforeEach(() => {
	probe.options = null;
	openingsHook.state = { status: "loading" };
	openingsHook.retry.mockClear();
	transpositionsOverride.result = null;
});

describe("OpeningDetailPage states", () => {
	it("renders the loading state while the dataset loads", () => {
		// GIVEN the hook is still loading
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the skeleton and the back breadcrumb show, with no board
		expect(testSubject.getByLabelText(LOADING_LABEL)).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BACK_LINK_NAME })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(testSubject.queryByRole("heading", { name: MAIN_OPENING_NAME })).toBeNull();
	});

	it("renders the error state and retries until the dataset is ready", async () => {
		// GIVEN the hook failed with a message
		const user = userEvent.setup();
		openingsHook.state = { status: "error", message: ERROR_MESSAGE };
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the error names the failure
		expect(testSubject.getByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(ERROR_MESSAGE)).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();

		// WHEN the learner retries
		await user.click(testSubject.getByRole("button", { name: TRY_AGAIN_LABEL }));

		// THEN the hook retry callback fired
		expect(openingsHook.retry).toHaveBeenCalledTimes(1);

		// WHEN the dataset becomes ready
		setReady([makeOpening()]);
		testSubject.rerender(detailTree(DETAIL_ROUTE));

		// THEN the opening renders
		expect(testSubject.getByRole("heading", { name: MAIN_OPENING_NAME })).toBeInTheDocument();
		expect(testSubject.queryByText(ERROR_TITLE)).toBeNull();
	});

	it("renders the not-found state with a back link for an unknown opening", () => {
		// GIVEN a dataset without the requested id
		setReady([makeOpening()]);

		// WHEN the route names a missing opening
		const testSubject = renderDetail(`${OPENINGS_PATH}/${MISSING_OPENING_ID}`);

		// THEN the empty state names the id and both links point back to the list
		expect(testSubject.getByText(NOT_FOUND_TITLE)).toBeInTheDocument();
		expect(
			testSubject.getByText(`We could not find an opening called "${MISSING_OPENING_ID}".`)
		).toBeInTheDocument();
		const backLinks = testSubject.getAllByRole("link", { name: BACK_LINK_NAME });
		expect(backLinks).toHaveLength(2);
		for (const link of backLinks) expect(link).toHaveAttribute("href", OPENINGS_PATH);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
	});

	it("treats a missing opening param as an unknown opening", () => {
		// GIVEN the page renders outside a route carrying the param
		setReady([makeOpening()]);

		// WHEN it renders without a route
		const testSubject = renderWithProviders(<OpeningDetailPage />);

		// THEN the not-found state shows an empty id
		expect(testSubject.getByText(NOT_FOUND_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText('We could not find an opening called "".')).toBeInTheDocument();
	});
});

describe("OpeningDetailPage line walkthrough", () => {
	it("shows the opening meta, board, move list, controls and context card at every step", () => {
		// GIVEN a ready dataset with one opening
		setReady([makeOpening()]);
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the header shows the breadcrumb, name, ECO badge, volume name and blurb
		expect(testSubject.getByRole("link", { name: BACK_LINK_NAME })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);
		expect(testSubject.getByRole("heading", { name: MAIN_OPENING_NAME })).toBeInTheDocument();
		expect(testSubject.getByText(DEFAULT_ECO)).toBeInTheDocument();
		expect(testSubject.getByText(C_LABEL)).toBeInTheDocument();
		expect(testSubject.getByText(C_BLURB)).toBeInTheDocument();
		expect(testSubject.queryByText(/Volume [A-E]/)).toBeNull();

		// THEN the board sits at the start position, non-interactive
		expect(boardOptions().position).toBe(START_FEN);
		expect(boardOptions().boardOrientation).toBe("white");
		expect(boardOptions().allowDragging).toBe(false);
		expect(boardOptions().arrows).toEqual([]);

		// THEN the move list has one button per ply with no active step yet
		expect(stepButton(testSubject, E4_STEP_LABEL)).not.toHaveAttribute("aria-current");
		expect(stepButton(testSubject, E5_STEP_LABEL)).toBeInTheDocument();
		expect(stepButton(testSubject, NF3_STEP_LABEL)).toBeInTheDocument();

		// THEN the controls start at ply 0 with previous/back disabled
		expect(testSubject.getByText(START_LABEL)).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: BACK_TO_START_LABEL })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: PREVIOUS_MOVE_LABEL })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: NEXT_MOVE_LABEL })).toBeEnabled();
		expect(testSubject.getByText("Start position")).toBeInTheDocument();
		expect(testSubject.getByText(START_TEXT)).toBeInTheDocument();

		// THEN the drill CTA encodes the opening id
		expect(testSubject.getByRole("link", { name: DRILL_LINK_NAME })).toHaveAttribute(
			"href",
			`${DRILL_PATH}?opening=${MAIN_OPENING_ID}`
		);
		expect(testSubject.queryByText(TRANSPOSITIONS_HEADING)).toBeNull();

		// WHEN the learner clicks the black reply in the move list
		fireEvent.click(stepButton(testSubject, E5_STEP_LABEL));

		// THEN the board and context card show the second ply and that step is active
		expect(boardOptions().position).toBe(AFTER_E4_E5_FEN);
		expect(testSubject.getByText("Move 1: Black")).toBeInTheDocument();
		expect(testSubject.getByText(E5_TEXT)).toBeInTheDocument();
		expect(testSubject.getByText("Move 2 of 3")).toBeInTheDocument();
		expect(stepButton(testSubject, E5_STEP_LABEL)).toHaveAttribute("aria-current", "step");
		expect(stepButton(testSubject, E4_STEP_LABEL)).not.toHaveAttribute("aria-current");
		expect(testSubject.getByRole("button", { name: BACK_TO_START_LABEL })).toBeEnabled();
		expect(testSubject.getByRole("button", { name: PREVIOUS_MOVE_LABEL })).toBeEnabled();

		// WHEN the learner advances to the last ply
		fireEvent.click(testSubject.getByRole("button", { name: NEXT_MOVE_LABEL }));

		// THEN the final position shows and next is disabled and ignores clicks
		expect(boardOptions().position).toBe(AFTER_NF3_FEN);
		expect(testSubject.getByText("Move 2: White")).toBeInTheDocument();
		expect(testSubject.getByText(NF3_TEXT)).toBeInTheDocument();
		expect(testSubject.getByText("Move 3 of 3")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: NEXT_MOVE_LABEL })).toBeDisabled();
		fireEvent.click(testSubject.getByRole("button", { name: NEXT_MOVE_LABEL }));
		expect(testSubject.getByText("Move 3 of 3")).toBeInTheDocument();

		// WHEN the learner steps back once
		fireEvent.click(testSubject.getByRole("button", { name: PREVIOUS_MOVE_LABEL }));
		expect(testSubject.getByText("Move 2 of 3")).toBeInTheDocument();
		expect(boardOptions().position).toBe(AFTER_E4_E5_FEN);

		// WHEN the learner rewinds to the start
		fireEvent.click(testSubject.getByRole("button", { name: BACK_TO_START_LABEL }));
		expect(testSubject.getByText(START_LABEL)).toBeInTheDocument();
		expect(boardOptions().position).toBe(START_FEN);
		fireEvent.click(testSubject.getByRole("button", { name: PREVIOUS_MOVE_LABEL }));
		expect(testSubject.getByText(START_LABEL)).toBeInTheDocument();

		// WHEN the learner advances from the start and steps back
		fireEvent.click(testSubject.getByRole("button", { name: NEXT_MOVE_LABEL }));
		expect(testSubject.getByText("Move 1: White")).toBeInTheDocument();
		expect(testSubject.getByText(E4_TEXT)).toBeInTheDocument();
		expect(testSubject.getByText("Move 1 of 3")).toBeInTheDocument();
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(stepButton(testSubject, E4_STEP_LABEL)).toHaveAttribute("aria-current", "step");
		fireEvent.click(testSubject.getByRole("button", { name: PREVIOUS_MOVE_LABEL }));
		expect(testSubject.getByText(START_LABEL)).toBeInTheDocument();

		// WHEN the learner jumps straight to the last move
		fireEvent.click(stepButton(testSubject, NF3_STEP_LABEL));
		expect(testSubject.getByText("Move 3 of 3")).toBeInTheDocument();
		expect(boardOptions().position).toBe(AFTER_NF3_FEN);
	});

	it("hides the volume label and blurb when the ECO code has no known volume", () => {
		// GIVEN an opening with an unknown ECO volume
		setReady([makeOpening({ eco: UNKNOWN_VOLUME_ECO })]);

		// WHEN it renders
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN only the ECO badge shows and the volume text is absent
		expect(testSubject.getByText(UNKNOWN_VOLUME_ECO)).toBeInTheDocument();
		expect(testSubject.queryByText(C_LABEL)).toBeNull();
		expect(testSubject.queryByText(C_BLURB)).toBeNull();
		expect(testSubject.getByRole("heading", { name: MAIN_OPENING_NAME })).toBeInTheDocument();
	});

	it("keeps navigation disabled and does not crash when the opening has no moves", () => {
		// GIVEN an opening with an empty line
		setReady([makeOpening({ pgn: "" })]);

		// WHEN it renders
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the move list is empty and every control is disabled at the start
		const list = testSubject.getByRole("list", { name: MOVE_LIST_NAME });
		expect(within(list).queryAllByRole("button")).toEqual([]);
		expect(testSubject.getByText(START_LABEL)).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: BACK_TO_START_LABEL })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: PREVIOUS_MOVE_LABEL })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: NEXT_MOVE_LABEL })).toBeDisabled();
		expect(boardOptions().position).toBe(START_FEN);
	});

	it("encodes special characters in the drill link", () => {
		// GIVEN an opening whose id needs URL encoding
		setReady([makeOpening({ id: SPECIAL_OPENING_ID })]);

		// WHEN it renders
		const testSubject = renderDetail(SPECIAL_ROUTE);

		// THEN the drill CTA escapes the id
		expect(testSubject.getByRole("link", { name: DRILL_LINK_NAME })).toHaveAttribute(
			"href",
			`${DRILL_PATH}?opening=${encodeURIComponent(SPECIAL_OPENING_ID)}`
		);
	});

	it("resets the line to the start when the route switches to another opening", async () => {
		// GIVEN two openings sharing a position, the first stepped forward one ply
		const user = userEvent.setup();
		setReady([
			makeOpening(),
			makeOpening({ id: SECOND_OPENING_ID, name: SECOND_OPENING_NAME, pgn: SECOND_LINE_PGN })
		]);
		const testSubject = renderDetail(DETAIL_ROUTE);
		fireEvent.click(stepButton(testSubject, E4_STEP_LABEL));
		expect(testSubject.getByText("Move 1 of 3")).toBeInTheDocument();

		// WHEN the learner follows the transposition link to the second opening
		await user.click(testSubject.getByRole("link", { name: SECOND_OPENING_NAME }));

		// THEN the new opening shows from the start position
		expect(testSubject.getByRole("heading", { name: SECOND_OPENING_NAME })).toBeInTheDocument();
		expect(testSubject.getByText(START_LABEL)).toBeInTheDocument();
		expect(boardOptions().position).toBe(START_FEN);
	});
});

describe("OpeningDetailPage transpositions", () => {
	it("lists same-position openings sorted by name and ignores other positions", () => {
		// GIVEN three openings sharing the main epd plus one unrelated opening
		setReady([
			makeOpening(),
			makeOpening({ id: "zeta", name: "Zeta line", epd: MAIN_EPD }),
			makeOpening({ id: "alpha", name: "Alpha line", epd: MAIN_EPD }),
			makeOpening({ id: "other", name: "Other line", epd: OTHER_EPD })
		]);

		// WHEN the main opening renders
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the transposition section lists the matching openings alphabetically
		const heading = testSubject.getByRole("heading", { name: TRANSPOSITIONS_HEADING });
		const section = heading.parentElement;
		if (section === null) throw new Error("Transposition section missing.");
		const links = within(section).getAllByRole("link");
		expect(links.map((link) => link.textContent)).toEqual(["Alpha line", "Zeta line"]);
		expect(links[0]).toHaveAttribute("href", `${OPENINGS_PATH}/alpha`);
		expect(links[1]).toHaveAttribute("href", `${OPENINGS_PATH}/zeta`);
		expect(testSubject.queryByRole("link", { name: "Other line" })).toBeNull();
	});
});

describe("OpeningDetailPage along-line transpositions", () => {
	const TRANSPOSITION_LIBRARY: readonly Opening[] = [
		makeOpening(),
		makeOpening({
			id: E4_TRANSPOSITION_ALPHA_ID,
			name: E4_TRANSPOSITION_ALPHA_NAME,
			epd: EPD_AFTER_E4
		}),
		makeOpening({
			id: E4_TRANSPOSITION_ZETA_ID,
			name: E4_TRANSPOSITION_ZETA_NAME,
			epd: EPD_AFTER_E4
		}),
		makeOpening({
			id: FINAL_TRANSPOSITION_ID,
			name: FINAL_TRANSPOSITION_NAME,
			epd: MAIN_EPD
		})
	];
	const E4_MARKED_LABEL = `${E4_STEP_LABEL} ${TRANSPOSES_TO_SR_TEXT}`;

	it("marks transposing plies with a title, icon and screen-reader text", () => {
		// GIVEN two openings sharing the position after e4
		setReady(TRANSPOSITION_LIBRARY);

		// WHEN the main opening renders
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the e4 step is marked with the sorted opening names
		const e4Button = stepButton(testSubject, E4_MARKED_LABEL);
		expect(e4Button).toHaveAttribute("title", TRANSPOSES_TO_TITLE);
		const srOnly = within(e4Button).getByText(TRANSPOSES_TO_SR_TEXT);
		expect(srOnly).toHaveClass("sr-only");
		const icon = e4Button.querySelector("svg");
		expect(icon).not.toBeNull();
		expect(icon).toHaveClass("lucide-arrow-left-right");
		expect(icon).toHaveAttribute("aria-hidden", "true");

		// THEN the non-matching steps keep their plain labels without markers
		for (const label of [E5_STEP_LABEL, NF3_STEP_LABEL]) {
			const button = stepButton(testSubject, label);
			expect(button).not.toHaveAttribute("title");
			expect(button.querySelector("svg")).toBeNull();
			expect(button.querySelector(".sr-only")).toBeNull();
		}
	});

	it("shows Transposes to links only at the matching ply and keeps Transpositions", () => {
		// GIVEN the main opening, two transpositions after e4 and one final transposition
		setReady(TRANSPOSITION_LIBRARY);

		// WHEN the page starts at ply 0
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN no Transposes to section shows while the final Transpositions section does
		expect(testSubject.queryByRole("heading", { name: TRANSPOSES_TO_HEADING })).toBeNull();
		expect(testSubject.queryByText(TRANSPOSES_TO_BODY)).toBeNull();
		const finalLink = testSubject.getByRole("link", { name: FINAL_TRANSPOSITION_NAME });
		expect(finalLink).toHaveAttribute("href", `${OPENINGS_PATH}/${FINAL_TRANSPOSITION_ID}`);
		expect(testSubject.getByRole("heading", { name: TRANSPOSITIONS_HEADING })).toBeInTheDocument();

		// WHEN the learner selects a step with no transpositions
		fireEvent.click(stepButton(testSubject, E5_STEP_LABEL));

		// THEN the Transposes to section stays hidden and the final one stays
		expect(testSubject.queryByRole("heading", { name: TRANSPOSES_TO_HEADING })).toBeNull();
		expect(testSubject.getByRole("heading", { name: TRANSPOSITIONS_HEADING })).toBeInTheDocument();

		// WHEN the learner selects the transposing e4 step
		fireEvent.click(stepButton(testSubject, E4_MARKED_LABEL));

		// THEN the section lists the matching openings alphabetically with links
		const heading = testSubject.getByRole("heading", { name: TRANSPOSES_TO_HEADING });
		const section = heading.parentElement;
		if (section === null) throw new Error("Transposes to section missing.");
		expect(within(section).getByText(TRANSPOSES_TO_BODY)).toBeInTheDocument();
		const links = within(section).getAllByRole("link");
		expect(links.map((link) => link.textContent)).toEqual([
			E4_TRANSPOSITION_ALPHA_NAME,
			E4_TRANSPOSITION_ZETA_NAME
		]);
		expect(links[0]).toHaveAttribute("href", `${OPENINGS_PATH}/${E4_TRANSPOSITION_ALPHA_ID}`);
		expect(links[1]).toHaveAttribute("href", `${OPENINGS_PATH}/${E4_TRANSPOSITION_ZETA_ID}`);

		// THEN the final Transpositions section is still shown
		expect(testSubject.getByRole("heading", { name: TRANSPOSITIONS_HEADING })).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: FINAL_TRANSPOSITION_NAME })).toHaveAttribute(
			"href",
			`${OPENINGS_PATH}/${FINAL_TRANSPOSITION_ID}`
		);
	});

	it("renders plain step labels when step transposition data omits a ply", () => {
		// GIVEN the step-transposition lookup returns no entries for the line
		transpositionsOverride.result = [];
		setReady([makeOpening()]);

		// WHEN the detail page renders and the learner selects a step
		const testSubject = renderDetail(DETAIL_ROUTE);
		fireEvent.click(stepButton(testSubject, E4_STEP_LABEL));

		// THEN every step stays plain and no Transposes to section appears
		for (const label of [E4_STEP_LABEL, E5_STEP_LABEL, NF3_STEP_LABEL]) {
			const button = stepButton(testSubject, label);
			expect(button).not.toHaveAttribute("title");
			expect(button.querySelector("svg")).toBeNull();
		}
		expect(testSubject.queryByRole("heading", { name: TRANSPOSES_TO_HEADING })).toBeNull();
	});
});

describe("OpeningDetailPage volumes", () => {
	it.each([
		{
			eco: "A00",
			label: "Flank openings",
			blurb: "Flank and irregular openings that begin with 1.b4, 1.Nf3, 1.g3 or another sidestep."
		},
		{
			eco: "B00",
			label: "Semi-open games",
			blurb: "Semi-open games after 1.e4 where Black avoids 1...e5 and the Sicilian."
		},
		{
			eco: "C20",
			label: C_LABEL,
			blurb: C_BLURB
		},
		{
			eco: "D00",
			label: "Closed games",
			blurb: "Closed games that start with 1.d4 d5."
		},
		{
			eco: "E60",
			label: "Indian defences",
			blurb: "Indian defences that start with 1.d4 Nf6 and related set-ups."
		}
	])("renders only the volume name and blurb for ECO $eco", ({ eco, label, blurb }) => {
		// GIVEN an opening in the given ECO volume
		setReady([makeOpening({ eco })]);

		// WHEN it renders
		const testSubject = renderDetail(DETAIL_ROUTE);

		// THEN the volume name and blurb show without a volume letter
		expect(testSubject.getByText(eco)).toBeInTheDocument();
		expect(testSubject.getByText(label)).toBeInTheDocument();
		expect(testSubject.getByText(blurb)).toBeInTheDocument();
		expect(testSubject.queryByText(/Volume [A-E]/)).toBeNull();
	});
});
