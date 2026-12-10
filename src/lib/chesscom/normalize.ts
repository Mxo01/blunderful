import type { Color, Game, Outcome, RawGame, TimeClass } from "./types";
import { RESULT_CODES } from "./types";

const CLOCK_PATTERN = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g;
const HEADER_PATTERN = /\[(\w+)\s+"([^"]*)"\]/g;
const DRAW_RESULTS = new Set<string>(RESULT_CODES.draw);

interface ParsedPgn {
	headers: Record<string, string>;
	moves: string[];
	clocks: number[];
}

function stripVariations(text: string) {
	let result = text;
	// Innermost first: PGN variations can nest, and one pass leaves the outer ones behind.
	for (let i = 0; i < 5 && result.includes("("); i += 1) {
		const next = result.replace(/\([^()]*\)/g, " ");
		if (next === result) break;
		result = next;
	}
	return result;
}

export function parsePgn(pgn: string): ParsedPgn {
	const headers: Record<string, string> = {};
	for (const match of pgn.matchAll(HEADER_PATTERN)) {
		// Both groups are mandatory in the pattern, so they are always present.
		headers[match[1]!] = match[2]!;
	}

	const clocks: number[] = [];
	for (const match of pgn.matchAll(CLOCK_PATTERN)) {
		const [, hours, minutes, seconds] = match;
		clocks.push(Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds));
	}

	const bodyStart = pgn.indexOf("\n\n");
	const body = stripVariations(bodyStart >= 0 ? pgn.slice(bodyStart + 2) : pgn)
		.replace(/\{[^}]*\}/g, " ")
		.replace(/\$\d+/g, " ")
		.replace(/\d+\.(\.\.)?/g, " ");

	const moves = body
		.split(/\s+/)
		.filter(Boolean)
		.filter((token) => !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token));

	return { headers, moves, clocks };
}

function toTimeClass(value: string): TimeClass {
	return value === "bullet" || value === "blitz" || value === "rapid" || value === "daily"
		? value
		: "rapid";
}

function toOutcome(result: string): Outcome {
	if (DRAW_RESULTS.has(result)) return "draw";
	return result === "win" ? "win" : "loss";
}

function openingFromSlug(url: string | undefined): string | null {
	if (!url) return null;
	const slug = url.split("/").filter(Boolean).pop();
	if (!slug) return null;
	return slug.split("-").join(" ");
}

function baseSeconds(timeControl: string): number {
	const base = Number(timeControl.split("+")[0]);
	return Number.isFinite(base) ? base : 0;
}

/** Seconds spent per own move, from the `%clk` comments chess.com writes into the PGN. */
function averageSecondsPerMove(clocks: number[], color: Color, timeControl: string) {
	const mine = clocks.filter((_, index) => (color === "white" ? index % 2 === 0 : index % 2 === 1));
	if (mine.length === 0) return null;

	const first = mine[0]!;
	if (first <= 0) return null;

	const spent = [baseSeconds(timeControl) - first];
	for (let i = 1; i < mine.length; i += 1) {
		spent.push(mine[i - 1]! - mine[i]!);
	}

	const usable = spent.filter((value) => value >= 0);
	if (usable.length === 0) return null;
	return usable.reduce((sum, value) => sum + value, 0) / usable.length;
}

export function toGame(raw: RawGame, username: string): Game {
	const isWhite = raw.white.username.toLowerCase() === username.toLowerCase();
	const color: Color = isWhite ? "white" : "black";
	const me = isWhite ? raw.white : raw.black;
	const them = isWhite ? raw.black : raw.white;
	const outcome = toOutcome(me.result);
	const { headers, moves, clocks } = parsePgn(raw.pgn);
	const accuracies = raw.accuracies;
	const myAccuracy = accuracies
		? Math.round((isWhite ? accuracies.white : accuracies.black) * 10) / 10
		: null;
	const opponentAccuracy = accuracies
		? Math.round((isWhite ? accuracies.black : accuracies.white) * 10) / 10
		: null;
	const termination = headers["Termination"] ?? null;
	const flagged =
		outcome === "loss" && (me.result === "timeout" || /time/i.test(termination ?? ""));
	const mine = clocks.filter((_, index) => (isWhite ? index % 2 === 0 : index % 2 === 1));

	return {
		id: raw.uuid,
		url: raw.url,
		playedAt: raw.end_time * 1000,
		timeClass: toTimeClass(raw.time_class),
		timeControl: raw.time_control,
		rated: raw.rated,
		color,
		outcome,
		myRating: me.rating,
		opponent: them.username,
		opponentRating: them.rating,
		myAccuracy,
		opponentAccuracy,
		opening: openingFromSlug(headers["ECOUrl"] ?? headers["ECO"]),
		eco: headers["ECO"] ?? null,
		plyCount: moves.length,
		moves,
		customStart: headers["SetUp"] === "1",
		termination,
		flagged,
		secondsPerMove: averageSecondsPerMove(clocks, color, raw.time_control),
		finalClock: mine.length > 0 ? mine[mine.length - 1]! : null
	};
}

export function toGames(raw: RawGame[], username: string) {
	return raw.map((game) => toGame(game, username)).sort((a, b) => b.playedAt - a.playedAt);
}
