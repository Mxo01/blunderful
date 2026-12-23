import { describe, expect, it } from "vite-plus/test";
import datasetJson from "../../../public/openings/openings.json";
import { buildOpeningSteps, firstMoveFen, positionEpd } from "./context";
import { ecoVolume, parsePgnMoves } from "./dataset";
import type { Opening, OpeningsDataset } from "./types";

const EXPECTED_VERSION = 1;
const EXPECTED_SOURCE = "https://github.com/lichess-org/chess-openings";
const EXPECTED_LICENSE = "CC0-1.0";
const EXPECTED_COUNT = 3865;
const MINIMUM_COUNT = 3000;
const ECO_PATTERN = /^[A-E]\d{2}$/;
const REQUIRED_FIELDS = ["id", "eco", "name", "pgn", "uci", "epd"] as const;

const STANDARD_START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ITALIAN_ID = "c50-italian-game";
const ITALIAN_NAME = "Italian Game";
const ITALIAN_ECO = "C50";
const ITALIAN_PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4";
const ITALIAN_EPD = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -";
const ITALIAN_FIRST_MOVE_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const GIUOCO_PIANISSIMO_NAME = "Italian Game: Giuoco Pianissimo";
const EXPECTED_VOLUME_COUNT = 5;

const dataset: OpeningsDataset = datasetJson;

const isNonEmptyString = (value: unknown): value is string =>
	typeof value === "string" && value.trim().length > 0;

const isCompleteOpening = (opening: Opening): boolean =>
	REQUIRED_FIELDS.every((field) => isNonEmptyString(opening[field])) &&
	ECO_PATTERN.test(opening.eco) &&
	ecoVolume(opening.eco) !== null;

const replayFailure = (opening: Opening): string | null => {
	try {
		const steps = buildOpeningSteps(opening);
		const expectedSteps = parsePgnMoves(opening.pgn).length;
		if (steps.length !== expectedSteps) {
			return `${opening.id}: ${steps.length} steps for ${expectedSteps} moves`;
		}
		const finalFen = steps.at(-1)?.fenAfter ?? "";
		const finalEpd = positionEpd(finalFen);
		if (finalEpd !== opening.epd) {
			return `${opening.id}: epd ${opening.epd} instead of ${finalEpd}`;
		}
		return null;
	} catch (error) {
		return `${opening.id}: ${error instanceof Error ? error.message : String(error)}`;
	}
};

const previewFailure = (opening: Opening): string | null => {
	try {
		const fen = firstMoveFen(opening);
		if (!isNonEmptyString(fen)) return `${opening.id}: empty first-move fen`;
		if (fen === STANDARD_START_FEN) return `${opening.id}: first-move fen did not move a piece`;
		return null;
	} catch (error) {
		return `${opening.id}: ${error instanceof Error ? error.message : String(error)}`;
	}
};

interface OpeningChecks {
	replay: string | null;
	preview: string | null;
}

// The whole dataset is replayed once and shared: both heavy tests walk the same results.
const CHECKS: readonly OpeningChecks[] = dataset.openings.map((opening) => ({
	replay: replayFailure(opening),
	preview: previewFailure(opening)
}));

const failuresFrom = (select: (checks: OpeningChecks) => string | null): string[] =>
	CHECKS.flatMap((checks) => {
		const failure = select(checks);
		return failure === null ? [] : [failure];
	});

// Slow CI runners need well over the global default for a full 3865-line replay.
const REPLAY_TIMEOUT_MS = 60_000;

describe("openings dataset content", () => {
	it("carries the expected metadata and opening count", () => {
		// GIVEN
		const testSubject = dataset;

		// WHEN
		const metadata = {
			version: testSubject.version,
			source: testSubject.source,
			license: testSubject.license,
			count: testSubject.openings.length
		};

		// THEN
		expect(metadata.version).toBe(EXPECTED_VERSION);
		expect(metadata.source).toBe(EXPECTED_SOURCE);
		expect(metadata.license).toBe(EXPECTED_LICENSE);
		expect(metadata.count).toBeGreaterThan(MINIMUM_COUNT);
		expect(metadata.count).toBe(EXPECTED_COUNT);
	});

	it("gives every opening complete fields, a valid eco and a unique id", () => {
		// GIVEN
		const openings = dataset.openings;

		// WHEN
		const incomplete = openings.filter((opening) => !isCompleteOpening(opening));
		const uniqueIds = new Set(openings.map((opening) => opening.id));

		// THEN
		expect(incomplete).toEqual([]);
		expect(uniqueIds.size).toBe(openings.length);
	});

	it("covers every ECO volume", () => {
		// GIVEN
		const openings = dataset.openings;

		// WHEN
		const volumes = new Set(openings.map((opening) => ecoVolume(opening.eco)));

		// THEN
		expect(volumes.size).toBe(EXPECTED_VOLUME_COUNT);
		expect(volumes.has(null)).toBe(false);
	});

	it(
		"replays every opening line legally with one step per move and ends on its epd",
		() => {
			// WHEN
			const failures = failuresFrom((checks) => checks.replay);

			// THEN
			expect(failures).toEqual([]);
		},
		REPLAY_TIMEOUT_MS
	);

	it(
		"builds a first-move preview position for every opening",
		() => {
			// WHEN
			const failures = failuresFrom((checks) => checks.preview);

			// THEN
			expect(failures).toEqual([]);
		},
		REPLAY_TIMEOUT_MS
	);

	it("contains the known Italian Game entry with its moved-pawn preview", () => {
		// GIVEN
		const openings = dataset.openings;

		// WHEN
		const italian = openings.find((opening) => opening.id === ITALIAN_ID);
		const preview = italian === undefined ? null : firstMoveFen(italian);

		// THEN
		expect(italian).toEqual({
			id: ITALIAN_ID,
			eco: ITALIAN_ECO,
			name: ITALIAN_NAME,
			pgn: ITALIAN_PGN,
			uci: "e2e4 e7e5 g1f3 b8c6 f1c4",
			epd: ITALIAN_EPD
		});
		expect(preview).toBe(ITALIAN_FIRST_MOVE_FEN);
	});

	it("contains the Giuoco Pianissimo variation", () => {
		// GIVEN
		const openings = dataset.openings;

		// WHEN
		const names = new Set(openings.map((opening) => opening.name));

		// THEN
		expect(names.has(GIUOCO_PIANISSIMO_NAME)).toBe(true);
	});
});
