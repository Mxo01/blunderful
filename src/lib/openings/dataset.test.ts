import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
	ECO_VOLUMES,
	ECO_VOLUME_LABELS,
	OPENINGS_URL,
	ecoVolume,
	filterOpenings,
	findOpening,
	indexOpeningsByEpd,
	lineTranspositions,
	openingsByEpd,
	parsePgnMoves,
	transpositions
} from "./dataset";
import type { EpdStep } from "./dataset";
import type { EcoVolume, Opening, OpeningsDataset } from "./types";

const HTTP_OK = 200;
const HTTP_SERVICE_UNAVAILABLE = 503;
const INVALID_DATASET_MESSAGE = "Invalid openings dataset";
const DATASET_VERSION = 1;
const DATASET_SOURCE = "https://github.com/lichess-org/chess-openings";
const DATASET_LICENSE = "CC0-1.0";
const MISSING_ID = "z99-missing";

const makeOpening = (overrides: Partial<Opening> = {}): Opening => ({
	id: "c50-italian-game",
	eco: "C50",
	name: "Italian Game",
	pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4",
	uci: "e2e4 e7e5 g1f3 b8c6 f1c4",
	epd: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -",
	...overrides
});

const VALID_OPENING = makeOpening();
const VALID_DATASET: OpeningsDataset = {
	version: DATASET_VERSION,
	source: DATASET_SOURCE,
	license: DATASET_LICENSE,
	openings: [VALID_OPENING]
};

const jsonResponse = (payload: unknown): Response =>
	new Response(JSON.stringify(payload), { status: HTTP_OK });

const fetchReturning = (response: Response) => vi.fn<typeof fetch>(async () => response);

/** The module caches the in-flight load, so every load test needs a fresh instance. */
const freshDatasetModule = async (): Promise<typeof import("./dataset")> => {
	vi.resetModules();
	return import("./dataset");
};

const ECO_VOLUME_CASES: readonly { name: string; eco: string; expected: EcoVolume | null }[] = [
	{ name: "an A00 code", eco: "A00", expected: "A" },
	{ name: "a B20 code", eco: "B20", expected: "B" },
	{ name: "a C50 code", eco: "C50", expected: "C" },
	{ name: "a D60 code", eco: "D60", expected: "D" },
	{ name: "an E99 code", eco: "E99", expected: "E" },
	{ name: "a lowercase code", eco: "c50", expected: "C" },
	{ name: "a padded code", eco: "  c50  ", expected: "C" },
	{ name: "an unknown volume letter", eco: "Z99", expected: null },
	{ name: "an empty code", eco: "", expected: null },
	{ name: "a blank code", eco: "   ", expected: null }
];

const PARSE_PGN_CASES: readonly { name: string; pgn: string; expected: readonly string[] }[] = [
	{
		name: "a full line with move numbers",
		pgn: "1. e4 e5 2. Nf3 Nc6 3. Bc4",
		expected: ["e4", "e5", "Nf3", "Nc6", "Bc4"]
	},
	{ name: "move numbers glued to moves", pgn: "1.e4 e5 2.Nf3", expected: ["e4", "e5", "Nf3"] },
	{ name: "an explicit black continuation", pgn: "1. e4 1... e5", expected: ["e4", "e5"] },
	{ name: "a white win result", pgn: "1. e4 e5 1-0", expected: ["e4", "e5"] },
	{ name: "a black win result", pgn: "1. e4 e5 0-1", expected: ["e4", "e5"] },
	{ name: "a draw result", pgn: "1. e4 e5 1/2-1/2", expected: ["e4", "e5"] },
	{ name: "an unfinished result", pgn: "1. e4 *", expected: ["e4"] },
	{ name: "an empty line", pgn: "", expected: [] },
	{ name: "a whitespace-only line", pgn: "   ", expected: [] },
	{ name: "padded spacing", pgn: "  1.  e4   e5  ", expected: ["e4", "e5"] }
];

const INVALID_PAYLOAD_CASES: readonly { name: string; payload: unknown }[] = [
	{ name: "a null document", payload: null },
	{ name: "a primitive document", payload: 42 },
	{
		name: "a non-numeric version",
		payload: { version: "1", source: DATASET_SOURCE, license: DATASET_LICENSE, openings: [] }
	},
	{
		name: "a non-string source",
		payload: { version: DATASET_VERSION, source: 1, license: DATASET_LICENSE, openings: [] }
	},
	{
		name: "a non-string license",
		payload: { version: DATASET_VERSION, source: DATASET_SOURCE, license: false, openings: [] }
	},
	{
		name: "a non-array openings field",
		payload: {
			version: DATASET_VERSION,
			source: DATASET_SOURCE,
			license: DATASET_LICENSE,
			openings: {}
		}
	},
	{
		name: "a primitive opening",
		payload: {
			version: DATASET_VERSION,
			source: DATASET_SOURCE,
			license: DATASET_LICENSE,
			openings: [VALID_OPENING.id]
		}
	},
	{
		name: "a null opening",
		payload: {
			version: DATASET_VERSION,
			source: DATASET_SOURCE,
			license: DATASET_LICENSE,
			openings: [null]
		}
	},
	{
		name: "an opening missing its epd",
		payload: {
			version: DATASET_VERSION,
			source: DATASET_SOURCE,
			license: DATASET_LICENSE,
			openings: [
				{ id: VALID_OPENING.id, eco: "C50", name: "Italian Game", pgn: "1. e4", uci: "e2e4" }
			]
		}
	},
	{
		name: "an opening with a non-string epd",
		payload: {
			version: DATASET_VERSION,
			source: DATASET_SOURCE,
			license: DATASET_LICENSE,
			openings: [{ ...VALID_OPENING, epd: 7 }]
		}
	}
];

describe("dataset constants", () => {
	it("points the loader at the bundled openings file", () => {
		// GIVEN
		const testSubject = OPENINGS_URL;

		// WHEN
		const result = testSubject;

		// THEN
		expect(result).toBe("/openings/openings.json");
	});

	it("lists the ECO volumes in order", () => {
		// GIVEN
		const testSubject = ECO_VOLUMES;

		// WHEN
		const result = [...testSubject];

		// THEN
		expect(result).toEqual(["A", "B", "C", "D", "E"]);
	});

	it("labels every ECO volume", () => {
		// GIVEN
		const testSubject = ECO_VOLUME_LABELS;

		// WHEN
		const result = testSubject;

		// THEN
		expect(result).toEqual({
			A: "Flank openings",
			B: "Semi-open games",
			C: "Open games",
			D: "Closed games",
			E: "Indian defences"
		});
	});
});

describe("ecoVolume", () => {
	it.each(ECO_VOLUME_CASES)("returns $expected for $name", ({ eco, expected }) => {
		// GIVEN
		const testSubject = ecoVolume;

		// WHEN
		const result = testSubject(eco);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("parsePgnMoves", () => {
	it.each(PARSE_PGN_CASES)("returns the moves for $name", ({ pgn, expected }) => {
		// GIVEN
		const testSubject = parsePgnMoves;

		// WHEN
		const result = testSubject(pgn);

		// THEN
		expect(result).toEqual(expected);
	});
});

describe("loadOpenings", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("loads the dataset once and hands every caller the same cached promise", async () => {
		// GIVEN
		const fetchMock = fetchReturning(jsonResponse(VALID_DATASET));
		const { loadOpenings: testSubject } = await freshDatasetModule();

		// WHEN
		const first = testSubject(fetchMock);
		const second = testSubject(fetchMock);
		const [firstResult, secondResult] = await Promise.all([first, second]);

		// THEN
		expect(second).toBe(first);
		expect(firstResult).toEqual(VALID_DATASET);
		expect(secondResult).toBe(firstResult);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith(OPENINGS_URL);
	});

	it("requests the dataset with the global fetch when no implementation is given", async () => {
		// GIVEN
		const fetchMock = fetchReturning(jsonResponse(VALID_DATASET));
		vi.stubGlobal("fetch", fetchMock);
		const { loadOpenings: testSubject } = await freshDatasetModule();

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toEqual(VALID_DATASET);
		expect(fetchMock).toHaveBeenCalledWith(OPENINGS_URL);
	});

	it("rejects on an error response and lets the next caller retry", async () => {
		// GIVEN
		const failingFetch = fetchReturning(new Response(null, { status: HTTP_SERVICE_UNAVAILABLE }));
		const recoveringFetch = fetchReturning(jsonResponse(VALID_DATASET));
		const { loadOpenings: testSubject } = await freshDatasetModule();

		// WHEN
		const firstLoad = testSubject(failingFetch);
		await expect(firstLoad).rejects.toThrow(
			`Failed to load openings: HTTP ${HTTP_SERVICE_UNAVAILABLE}`
		);
		const retry = await testSubject(recoveringFetch);

		// THEN
		expect(retry).toEqual(VALID_DATASET);
		expect(failingFetch).toHaveBeenCalledTimes(1);
		expect(recoveringFetch).toHaveBeenCalledTimes(1);
	});

	it.each(INVALID_PAYLOAD_CASES)("rejects a payload with $name", async ({ payload }) => {
		// GIVEN
		const fetchMock = fetchReturning(jsonResponse(payload));
		const { loadOpenings: testSubject } = await freshDatasetModule();

		// WHEN
		const load = testSubject(fetchMock);

		// THEN
		await expect(load).rejects.toThrow(INVALID_DATASET_MESSAGE);
	});
});

describe("filterOpenings", () => {
	const ITALIAN = makeOpening({ id: "c50-italian-game", eco: "C50", name: "Italian Game" });
	const SICILIAN = makeOpening({
		id: "b20-sicilian-defense",
		eco: "B20",
		name: "Sicilian Defense"
	});
	const RUY_LOPEZ = makeOpening({ id: "c60-ruy-lopez", eco: "C60", name: "Ruy Lopez" });
	const ORTHODOX = makeOpening({
		id: "d60-orthodox-defense",
		eco: "D60",
		name: "Orthodox Defense"
	});
	const OPENINGS: readonly Opening[] = [ITALIAN, SICILIAN, RUY_LOPEZ, ORTHODOX];

	const FILTER_CASES: readonly {
		name: string;
		query: string;
		volume: EcoVolume | "all";
		expected: readonly string[];
	}[] = [
		{
			name: "every opening for an empty query across all volumes",
			query: "",
			volume: "all",
			expected: [ITALIAN.id, SICILIAN.id, RUY_LOPEZ.id, ORTHODOX.id]
		},
		{
			name: "name matches case-insensitively and trimmed",
			query: "  ITALIAN ",
			volume: "all",
			expected: [ITALIAN.id]
		},
		{ name: "an eco fragment", query: "c6", volume: "all", expected: [RUY_LOPEZ.id] },
		{
			name: "every opening of one volume",
			query: "",
			volume: "C",
			expected: [ITALIAN.id, RUY_LOPEZ.id]
		},
		{ name: "one volume with a name query", query: "lopez", volume: "C", expected: [RUY_LOPEZ.id] },
		{ name: "one volume with a matching query", query: "", volume: "B", expected: [SICILIAN.id] },
		{ name: "a volume without entries", query: "", volume: "E", expected: [] },
		{ name: "a query that matches nothing", query: "zzz", volume: "all", expected: [] },
		{ name: "a query outside the chosen volume", query: "italian", volume: "D", expected: [] }
	];

	it.each(FILTER_CASES)("returns $name", ({ query, volume, expected }) => {
		// GIVEN
		const testSubject = filterOpenings;

		// WHEN
		const result = testSubject(OPENINGS, query, volume);

		// THEN
		expect(result.map((opening) => opening.id)).toEqual(expected);
	});
});

describe("findOpening", () => {
	it("returns the opening with the matching id", () => {
		// GIVEN
		const testSubject = findOpening;

		// WHEN
		const result = testSubject([VALID_OPENING], VALID_OPENING.id);

		// THEN
		expect(result).toBe(VALID_OPENING);
	});

	it("returns undefined when no opening carries the id", () => {
		// GIVEN
		const testSubject = findOpening;

		// WHEN
		const result = testSubject([VALID_OPENING], MISSING_ID);

		// THEN
		expect(result).toBeUndefined();
	});

	it("returns undefined for an empty list", () => {
		// GIVEN
		const testSubject = findOpening;

		// WHEN
		const result = testSubject([], VALID_OPENING.id);

		// THEN
		expect(result).toBeUndefined();
	});
});

describe("transpositions", () => {
	const SHARED_EPD = "rnbqkbnr/pppp1ppp/8/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR b KQkq -";
	const OTHER_EPD = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";
	const REFERENCE = makeOpening({
		id: "c50-italian-game",
		eco: "C50",
		name: "Mentioned First",
		epd: SHARED_EPD
	});
	const GIUOCO = makeOpening({
		id: "c50-giuoco",
		eco: "C50",
		name: "Giuoco Piano",
		epd: SHARED_EPD
	});
	const RUY_LOPEZ = makeOpening({
		id: "c60-ruy-lopez",
		eco: "C60",
		name: "Ruy Lopez",
		epd: SHARED_EPD
	});
	const UNRELATED = makeOpening({
		id: "d60-orthodox-defense",
		eco: "D60",
		name: "Unrelated",
		epd: OTHER_EPD
	});
	const LIBRARY: readonly Opening[] = [REFERENCE, RUY_LOPEZ, UNRELATED, GIUOCO];

	it("returns the same-position openings sorted by name and excludes the opening itself", () => {
		// GIVEN
		const testSubject = transpositions;

		// WHEN
		const result = testSubject(LIBRARY, REFERENCE);

		// THEN
		expect(result.map((opening) => opening.id)).toEqual([GIUOCO.id, RUY_LOPEZ.id]);
	});

	it("returns an empty list when no other opening reaches the same position", () => {
		// GIVEN
		const testSubject = transpositions;

		// WHEN
		const result = testSubject([REFERENCE, UNRELATED], REFERENCE);

		// THEN
		expect(result).toEqual([]);
	});

	it("returns an empty list for an empty library", () => {
		// GIVEN
		const testSubject = transpositions;

		// WHEN
		const result = testSubject([], REFERENCE);

		// THEN
		expect(result).toEqual([]);
	});
});

describe("indexOpeningsByEpd", () => {
	const SHARED_EPD = "shared-epd";
	const OTHER_EPD = "other-epd";
	const FIRST = makeOpening({ id: "first", name: "First line", epd: SHARED_EPD });
	const SECOND = makeOpening({ id: "second", name: "Second line", epd: SHARED_EPD });
	const OTHER = makeOpening({ id: "other", name: "Other line", epd: OTHER_EPD });

	it("groups openings by epd in input order", () => {
		// GIVEN a library with two openings sharing one epd and one other
		const testSubject = indexOpeningsByEpd;

		// WHEN the library is indexed
		const result = testSubject([FIRST, OTHER, SECOND]);

		// THEN each epd maps to its openings in the original order
		expect(result.get(SHARED_EPD)).toEqual([FIRST, SECOND]);
		expect(result.get(OTHER_EPD)).toEqual([OTHER]);
		expect(result.size).toBe(2);
	});

	it("returns an empty index for an empty library", () => {
		// GIVEN no openings
		const testSubject = indexOpeningsByEpd;

		// WHEN the empty library is indexed
		const result = testSubject([]);

		// THEN the index has no entries
		expect(result.size).toBe(0);
	});
});

describe("openingsByEpd", () => {
	const SHARED_EPD = "shared-epd";
	const MISSING_EPD = "missing-epd";
	const REFERENCE = makeOpening({ id: "reference", name: "Reference line", epd: SHARED_EPD });
	const ZETA = makeOpening({ id: "zeta", name: "Zeta line", epd: SHARED_EPD });
	const ALPHA = makeOpening({ id: "alpha", name: "Alpha line", epd: SHARED_EPD });
	const INDEX = indexOpeningsByEpd([REFERENCE, ZETA, ALPHA]);

	it("returns every opening at an epd sorted by name", () => {
		// GIVEN an index with three openings sharing one epd
		const testSubject = openingsByEpd;

		// WHEN the shared epd is looked up without an exclusion
		const result = testSubject(INDEX, SHARED_EPD);

		// THEN every matching opening comes back sorted by name
		expect(result.map((opening) => opening.id)).toEqual([ALPHA.id, REFERENCE.id, ZETA.id]);
	});

	it("excludes the given opening id and sorts the rest", () => {
		// GIVEN an index with three openings sharing one epd
		const testSubject = openingsByEpd;

		// WHEN the shared epd is looked up excluding the reference opening
		const result = testSubject(INDEX, SHARED_EPD, REFERENCE.id);

		// THEN the excluded opening is omitted and the rest stay sorted
		expect(result.map((opening) => opening.id)).toEqual([ALPHA.id, ZETA.id]);
	});

	it("returns an empty list when the epd is not indexed", () => {
		// GIVEN an index that lacks the requested epd
		const testSubject = openingsByEpd;

		// WHEN the missing epd is looked up
		const result = testSubject(INDEX, MISSING_EPD);

		// THEN no openings are returned
		expect(result).toEqual([]);
	});
});

describe("lineTranspositions", () => {
	const SHARED_EPD = "shared-epd";
	const OTHER_EPD = "other-epd";
	const MISSING_EPD = "missing-epd";
	const REFERENCE = makeOpening({ id: "reference", name: "Reference line", epd: SHARED_EPD });
	const ALPHA = makeOpening({ id: "alpha", name: "Alpha line", epd: SHARED_EPD });
	const OTHER = makeOpening({ id: "other", name: "Other line", epd: OTHER_EPD });
	const INDEX = indexOpeningsByEpd([REFERENCE, ALPHA, OTHER]);
	const STEPS: readonly EpdStep[] = [
		{ epdAfter: SHARED_EPD },
		{ epdAfter: OTHER_EPD },
		{ epdAfter: MISSING_EPD }
	];

	it("returns an empty list for an opening line without steps", () => {
		// GIVEN a line with no plies
		const testSubject = lineTranspositions;

		// WHEN the empty step list is mapped
		const result = testSubject([], INDEX, REFERENCE.id);

		// THEN no per-step matches are returned
		expect(result).toEqual([]);
	});

	it("maps every step to its sorted matches excluding the opening itself", () => {
		// GIVEN steps reaching a shared epd, another epd and an unknown epd
		const testSubject = lineTranspositions;

		// WHEN each step is matched against the index
		const result = testSubject(STEPS, INDEX, REFERENCE.id);

		// THEN each step gets its sorted other openings or an empty list
		expect(result.map((matches) => matches.map((opening) => opening.id))).toEqual([
			[ALPHA.id],
			[OTHER.id],
			[]
		]);
	});
});
