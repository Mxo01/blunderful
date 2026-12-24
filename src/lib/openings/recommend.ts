import type { Game } from "@/lib/chesscom/types";
import type { Opening } from "./types";

export const MIN_TOTAL_GAMES = 20;
export const MIN_OPENING_GAMES = 3;
export const MAX_SUGGESTIONS = 3;

const DRAW_POINTS = 0.5;
const PERCENT_SCALE = 100;
const EVEN_SCORE_PERCENT = PERCENT_SCALE / 2;
const APOSTROPHES = /['\u2018\u2019`]/g;
const COMBINING_MARKS = /[\u0300-\u036f]/g;
const WORD_SEPARATOR = /[^\p{L}\p{N}]+/u;
const SPELLING_REPLACEMENTS: Readonly<Record<string, string>> = {
	defence: "defense",
	defences: "defenses"
};

export interface OpeningSuggestion {
	opening: Opening;
	games: number;
	/** Percentage points, 0–100: a win counts 100, a draw 50. */
	score: number;
	/** games × points dropped below an even score; higher means a bigger drilling need. */
	need: number;
}

export type OpeningRecommendation =
	| { status: "too-few-games"; totalGames: number }
	| { status: "no-match"; totalGames: number }
	| { status: "none-weak"; totalGames: number }
	| { status: "suggestions"; totalGames: number; suggestions: OpeningSuggestion[] };

interface IndexedOpening {
	opening: Opening;
	tokens: readonly string[];
}

interface OpeningStats {
	opening: Opening;
	games: number;
	wins: number;
	draws: number;
}

function normalizeToken(raw: string): string {
	const token = raw.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();
	return SPELLING_REPLACEMENTS[token] ?? token;
}

function tokenizeOpeningName(name: string): string[] {
	return name
		.replace(APOSTROPHES, "")
		.split(WORD_SEPARATOR)
		.filter((token) => token !== "")
		.map(normalizeToken);
}

/** Length of the shared prefix when one token list is a prefix of the other, else 0. */
function commonPrefixLength(a: readonly string[], b: readonly string[]): number {
	const shorter = Math.min(a.length, b.length);
	if (shorter === 0) return 0;
	for (let index = 0; index < shorter; index += 1) {
		if (a[index] !== b[index]) return 0;
	}
	return shorter;
}

function indexOpenings(openings: readonly Opening[]): IndexedOpening[] {
	return openings.map((opening) => ({ opening, tokens: tokenizeOpeningName(opening.name) }));
}

function isBetterMatch(
	matched: number,
	extra: number,
	id: string,
	best: { opening: Opening; matched: number; extra: number }
): boolean {
	if (matched !== best.matched) return matched > best.matched;
	if (extra !== best.extra) return extra < best.extra;
	return id.localeCompare(best.opening.id) < 0;
}

function matchInIndex(
	gameTokens: readonly string[],
	indexed: readonly IndexedOpening[]
): Opening | null {
	if (gameTokens.length === 0) return null;

	let best: { opening: Opening; matched: number; extra: number } | null = null;
	for (const candidate of indexed) {
		const matched = commonPrefixLength(gameTokens, candidate.tokens);
		if (matched === 0) continue;
		// Closest name in the same prefix family: fewest extra tokens beyond the shared prefix.
		const extra = Math.max(gameTokens.length, candidate.tokens.length) - matched;
		if (best === null || isBetterMatch(matched, extra, candidate.opening.id, best)) {
			best = { opening: candidate.opening, matched, extra };
		}
	}
	return best?.opening ?? null;
}

/**
 * Matches the opening name chess.com reports for a game (an ECOUrl slug) to a
 * dataset opening. Token prefixes only: an unmatched name is never guessed.
 */
export function matchOpening(
	gameOpening: string | null,
	openings: readonly Opening[]
): Opening | null {
	if (gameOpening === null) return null;
	return matchInIndex(tokenizeOpeningName(gameOpening), indexOpenings(openings));
}

function compareSuggestions(a: OpeningSuggestion, b: OpeningSuggestion): number {
	if (b.need !== a.need) return b.need - a.need;
	if (b.games !== a.games) return b.games - a.games;
	return a.opening.id.localeCompare(b.opening.id);
}

function addGame(stats: Map<string, OpeningStats>, opening: Opening, outcome: Game["outcome"]) {
	const entry = stats.get(opening.id) ?? { opening, games: 0, wins: 0, draws: 0 };
	entry.games += 1;
	if (outcome === "win") entry.wins += 1;
	else if (outcome === "draw") entry.draws += 1;
	stats.set(opening.id, entry);
}

function toSuggestion(entry: OpeningStats): OpeningSuggestion | null {
	if (entry.games < MIN_OPENING_GAMES) return null;
	const score = ((entry.wins + entry.draws * DRAW_POINTS) / entry.games) * PERCENT_SCALE;
	if (score >= EVEN_SCORE_PERCENT) return null;
	return {
		opening: entry.opening,
		games: entry.games,
		score,
		need: entry.games * (EVEN_SCORE_PERCENT - score)
	};
}

/**
 * Pure ranking over the already-synced games: the openings where the player
 * loses the most points relative to an even score, with enough sample to trust.
 */
export function recommendOpenings(
	games: readonly Game[],
	openings: readonly Opening[]
): OpeningRecommendation {
	const totalGames = games.length;
	if (totalGames < MIN_TOTAL_GAMES) return { status: "too-few-games", totalGames };

	const indexed = indexOpenings(openings);
	const cache = new Map<string, Opening | null>();
	const stats = new Map<string, OpeningStats>();
	let matchedGames = 0;

	for (const game of games) {
		if (game.opening === null) continue;
		let opening = cache.get(game.opening);
		if (opening === undefined) {
			opening = matchInIndex(tokenizeOpeningName(game.opening), indexed);
			cache.set(game.opening, opening);
		}
		if (opening === null) continue;
		matchedGames += 1;
		addGame(stats, opening, game.outcome);
	}

	if (matchedGames === 0) return { status: "no-match", totalGames };

	const suggestions: OpeningSuggestion[] = [];
	for (const entry of stats.values()) {
		const suggestion = toSuggestion(entry);
		if (suggestion) suggestions.push(suggestion);
	}

	if (suggestions.length === 0) return { status: "none-weak", totalGames };

	suggestions.sort(compareSuggestions);
	return {
		status: "suggestions",
		totalGames,
		suggestions: suggestions.slice(0, MAX_SUGGESTIONS)
	};
}
