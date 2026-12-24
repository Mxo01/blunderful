import type { EcoVolume, Opening, OpeningsDataset } from "./types";

export const OPENINGS_URL = "/openings/openings.json";

export const ECO_VOLUMES: readonly EcoVolume[] = ["A", "B", "C", "D", "E"];

export const ECO_VOLUME_LABELS: Readonly<Record<EcoVolume, string>> = {
	A: "Flank openings",
	B: "Semi-open games",
	C: "Open games",
	D: "Closed games",
	E: "Indian defences"
};

const MOVE_NUMBER_PREFIX = /^\d+\.+/;
const RESULT_TOKEN = /^(1-0|0-1|1\/2-1\/2|\*)$/;
const OPENING_FIELDS = ["id", "eco", "name", "pgn", "uci", "epd"] as const;
const INVALID_DATASET = "Invalid openings dataset";

export function ecoVolume(eco: string): EcoVolume | null {
	const letter = eco.trim().charAt(0).toUpperCase();
	return ECO_VOLUMES.find((volume) => volume === letter) ?? null;
}

export function parsePgnMoves(pgn: string): string[] {
	const moves: string[] = [];
	for (const token of pgn.trim().split(/\s+/)) {
		const san = token.replace(MOVE_NUMBER_PREFIX, "");
		if (san === "" || RESULT_TOKEN.test(san)) continue;
		moves.push(san);
	}
	return moves;
}

function isOpening(value: unknown): value is Opening {
	if (typeof value !== "object" || value === null) return false;
	const candidate = value as Record<string, unknown>;
	return OPENING_FIELDS.every((field) => typeof candidate[field] === "string");
}

function parseDataset(value: unknown): OpeningsDataset {
	if (typeof value !== "object" || value === null) throw new Error(INVALID_DATASET);
	const { version, source, license, openings } = value as Record<string, unknown>;
	if (typeof version !== "number" || typeof source !== "string" || typeof license !== "string") {
		throw new Error(INVALID_DATASET);
	}
	if (!Array.isArray(openings)) throw new Error(INVALID_DATASET);
	const parsed: Opening[] = [];
	for (const item of openings) {
		if (!isOpening(item)) throw new Error(INVALID_DATASET);
		parsed.push(item);
	}
	return { version, source, license, openings: parsed };
}

async function fetchOpenings(fetchImpl: typeof fetch): Promise<OpeningsDataset> {
	const response = await fetchImpl(OPENINGS_URL);
	if (!response.ok) throw new Error(`Failed to load openings: HTTP ${response.status}`);
	const data: unknown = await response.json();
	return parseDataset(data);
}

let cachedDataset: Promise<OpeningsDataset> | null = null;

export function loadOpenings(fetchImpl: typeof fetch = fetch): Promise<OpeningsDataset> {
	if (!cachedDataset) {
		cachedDataset = fetchOpenings(fetchImpl).catch((error: unknown) => {
			// A failed load must not poison the cache; the next caller retries.
			cachedDataset = null;
			throw error;
		});
	}
	return cachedDataset;
}

export function filterOpenings(
	openings: readonly Opening[],
	query: string,
	volume: EcoVolume | "all"
): Opening[] {
	const needle = query.trim().toLowerCase();
	return openings.filter((opening) => {
		if (volume !== "all" && ecoVolume(opening.eco) !== volume) return false;
		if (needle === "") return true;
		return (
			opening.name.toLowerCase().includes(needle) || opening.eco.toLowerCase().includes(needle)
		);
	});
}

export function findOpening(openings: readonly Opening[], id: string): Opening | undefined {
	return openings.find((opening) => opening.id === id);
}

export type EpdIndex = ReadonlyMap<string, readonly Opening[]>;

export interface EpdStep {
	epdAfter: string;
}

export function indexOpeningsByEpd(openings: readonly Opening[]): EpdIndex {
	const index = new Map<string, Opening[]>();
	for (const opening of openings) {
		const bucket = index.get(opening.epd);
		if (bucket) bucket.push(opening);
		else index.set(opening.epd, [opening]);
	}
	return index;
}

export function openingsByEpd(index: EpdIndex, epd: string, excludeId?: string): Opening[] {
	const matches = index.get(epd);
	if (matches === undefined) return [];
	return matches
		.filter((candidate) => candidate.id !== excludeId)
		.sort((a, b) => a.name.localeCompare(b.name));
}

export function lineTranspositions(
	steps: readonly EpdStep[],
	index: EpdIndex,
	excludeId: string
): Opening[][] {
	return steps.map((step) => openingsByEpd(index, step.epdAfter, excludeId));
}

export function transpositions(openings: readonly Opening[], opening: Opening): Opening[] {
	return openingsByEpd(indexOpeningsByEpd(openings), opening.epd, opening.id);
}
