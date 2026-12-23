import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess, type Move } from "chess.js";
import { positionEpd } from "../src/lib/openings/context";
import { parsePgnMoves } from "../src/lib/openings/dataset";
import type { Opening, OpeningsDataset } from "../src/lib/openings/types";

const COMMIT = "48a8c0e733facfdc9a3723fe882e51ec28014074";
const SOURCE_REPO = "https://github.com/lichess-org/chess-openings";
const RAW_BASE = `https://raw.githubusercontent.com/lichess-org/chess-openings/${COMMIT}`;
const VOLUME_FILES = ["a", "b", "c", "d", "e"] as const;
const TSV_HEADER = "eco\tname\tpgn";
const TSV_FIELDS = 3;
const LICENSE = "CC0-1.0";
const LICENSE_URL = "https://creativecommons.org/publicdomain/zero/1.0/";
const DATASET_VERSION = 1;
// Fixed so re-running the build yields byte-identical credits and dataset.
const GENERATED_DATE = "2026-12-23";
const OUTPUT_DIR = fileURLToPath(new URL("../public/openings/", import.meta.url));

interface OpeningRow {
	eco: string;
	name: string;
	pgn: string;
}

const DIACRITICS = /[\u0300-\u036f]/g;
const APOSTROPHES = /['\u2019]/g;
const NON_ALPHANUMERIC = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-+|-+$/g;

function slugify(value: string): string {
	return value
		.normalize("NFD")
		.replace(DIACRITICS, "")
		.toLowerCase()
		.replace(APOSTROPHES, "")
		.replace(NON_ALPHANUMERIC, "-")
		.replace(EDGE_DASHES, "");
}

function createIdAllocator(): (eco: string, name: string) => string {
	const used = new Set<string>();
	return (eco, name) => {
		const base = `${eco.toLowerCase()}-${slugify(name)}`;
		let id = base;
		for (let suffix = 2; used.has(id); suffix += 1) {
			id = `${base}-${suffix}`;
		}
		used.add(id);
		return id;
	};
}

function parseTsv(text: string, volume: string): OpeningRow[] {
	const lines = text.trimEnd().split("\n");
	const header = lines.shift();
	if (header !== TSV_HEADER) throw new Error(`Unexpected header in ${volume}.tsv: ${header}`);
	return lines.map((line, index) => {
		const fields = line.split("\t");
		if (fields.length !== TSV_FIELDS) {
			throw new Error(`Malformed row ${index + 2} in ${volume}.tsv: "${line}"`);
		}
		const [eco = "", name = "", pgn = ""] = fields;
		if (eco === "" || name === "" || pgn === "") {
			throw new Error(`Empty field in row ${index + 2} of ${volume}.tsv`);
		}
		return { eco, name, pgn };
	});
}

async function fetchTsv(volume: string): Promise<string> {
	const url = `${RAW_BASE}/${volume}.tsv`;
	const response = await fetch(url);
	if (!response.ok) throw new Error(`Failed to fetch ${url}: HTTP ${response.status}`);
	return response.text();
}

function playStrict(chess: Chess, san: string, pgn: string): Move {
	try {
		return chess.move(san, { strict: true });
	} catch (error) {
		throw new Error(`Illegal move "${san}" in line "${pgn}"`, { cause: error });
	}
}

function replayLine(pgn: string): { uci: string; epd: string } {
	const chess = new Chess();
	const uci: string[] = [];
	for (const san of parsePgnMoves(pgn)) {
		const move = playStrict(chess, san, pgn);
		uci.push(`${move.from}${move.to}${move.promotion ?? ""}`);
	}
	return { uci: uci.join(" "), epd: positionEpd(chess.fen()) };
}

async function buildDataset(): Promise<{ dataset: OpeningsDataset; counts: Map<string, number> }> {
	const nextId = createIdAllocator();
	const openings: Opening[] = [];
	const counts = new Map<string, number>();
	for (const volume of VOLUME_FILES) {
		const rows = parseTsv(await fetchTsv(volume), volume);
		for (const row of rows) {
			const { uci, epd } = replayLine(row.pgn);
			openings.push({ id: nextId(row.eco, row.name), ...row, uci, epd });
		}
		counts.set(volume, rows.length);
	}
	const dataset: OpeningsDataset = {
		version: DATASET_VERSION,
		source: SOURCE_REPO,
		license: LICENSE,
		openings
	};
	return { dataset, counts };
}

function serializeDataset(dataset: OpeningsDataset): string {
	const entries = dataset.openings.map((opening) => `\t${JSON.stringify(opening)}`).join(",\n");
	return [
		"{",
		`\t"version": ${dataset.version},`,
		`\t"source": ${JSON.stringify(dataset.source)},`,
		`\t"license": ${JSON.stringify(dataset.license)},`,
		`\t"openings": [`,
		entries,
		"\t]",
		"}",
		""
	].join("\n");
}

function renderCredits(counts: ReadonlyMap<string, number>, total: number): string {
	const perVolume = [...counts.entries()].map(([volume, count]) => `- \`${volume}.tsv\`: ${count}`);
	return [
		"# Openings dataset credits",
		"",
		"- Dataset: lichess-org/chess-openings",
		`- Source: ${SOURCE_REPO}`,
		`- Pinned commit: \`${COMMIT}\``,
		`- License: CC0 1.0 Universal (public domain dedication) — ${LICENSE_URL}, see \`COPYING.txt\` in the source repository`,
		"- Moves: the `uci` and `epd` fields were computed at build time by replaying each line with chess.js",
		`- Generated: ${GENERATED_DATE} by \`scripts/build-openings.ts\``,
		`- Openings: ${total}`,
		"",
		"## Rows per source file",
		"",
		...perVolume,
		""
	].join("\n");
}

function epdStats(openings: readonly Opening[]): { epds: number; duplicatedEpds: number } {
	const seen = new Set<string>();
	const duplicated = new Set<string>();
	for (const opening of openings) {
		if (seen.has(opening.epd)) duplicated.add(opening.epd);
		seen.add(opening.epd);
	}
	return { epds: seen.size, duplicatedEpds: duplicated.size };
}

async function main(): Promise<void> {
	const { dataset, counts } = await buildDataset();
	const json = serializeDataset(dataset);
	mkdirSync(OUTPUT_DIR, { recursive: true });
	writeFileSync(join(OUTPUT_DIR, "openings.json"), json);
	writeFileSync(join(OUTPUT_DIR, "CREDITS.md"), renderCredits(counts, dataset.openings.length));

	const stats = epdStats(dataset.openings);
	const perVolume = [...counts.entries()].map(([volume, count]) => `${volume}=${count}`);
	console.log(
		`openings: ${dataset.openings.length} (${perVolume.join(" ")}) · unique epd: ${stats.epds} · shared epd: ${stats.duplicatedEpds} · ${json.length} bytes`
	);
}

await main();
